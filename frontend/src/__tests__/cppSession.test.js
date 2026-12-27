// @vitest-environment node
// Uses the real C++ compiler that learners get, loaded in Node.
import { beforeAll, describe, expect, it } from 'vitest'
import { compileProgram, MAX_OUTPUT, notHere, readMessages, runProgram } from '../lib/cpp/build'
import { judge, prepareChecks, uses } from '../lib/cpp/check'

let runClang
beforeAll(async () => {
    const clang = await import('@yowasp/clang')
    runClang = (args, files, options) => clang.runClang(args, files, { ...options, fetchProgress: () => {} })
}, 60_000)

const main = (body, top = '') => `#include <iostream>\n#include <string>\n#include <vector>\n${top}\nint main() {\n${body}\n}\n`
async function run(code, options) {
    const built = await compileProgram(runClang, { 'program.cpp': code })
    if (built.errors.length) return built
    return { ...await runProgram(built.module, options), warnings: built.warnings }
}
const check = async (code, checks) => judge(await prepareChecks(runClang, code, checks), code, checks)

describe('building and running C++', () => {
    it('shows what the program prints, and echoes typed answers', async () => {
        const code = main('int n; std::cout << "How many? "; std::cin >> n; std::cout << n * 2 << "\\n";')
        expect(await run(code)).toMatchObject({ result: 'asking', output: 'How many? ' })
        expect(await run(code, { answers: ['21'] })).toMatchObject({ result: 'done', output: 'How many? 21\n42\n' })
    }, 30_000)

    it('lets a program read to the end of what was typed', async () => {
        const code = main('int n, sum = 0; while (std::cin >> n) sum += n; std::cout << sum << "\\n";')
        expect(await run(code, { answers: ['1', '2'] })).toMatchObject({ result: 'asking' })
        expect(await run(code, { answers: ['1', '2'], ended: true, echo: false })).toMatchObject({ result: 'done', output: '3\n' })
    }, 30_000)

    it('explains a mistake with its line and a plain sentence', async () => {
        const { errors } = await run('#include <iostream>\nint main() {\n    std::cout << "hi"\n    return 0;\n}\n')
        expect(errors[0]).toMatchObject({ line: 3, help: 'A line is missing its semicolon.' })
        expect((await run('#include <iostream>\nint main() { cout << 1; }')).errors[0].help).toBe('Write std:: in front, as in std::cout.')
        expect((await run('int add(int a, int b);\nint main() { return add(1, 2); }')).errors[0].say).toMatch(/add.*never written/)
    }, 30_000)

    it('stops at the end of a vector, at division by zero and at too much output', async () => {
        expect((await run(main('std::vector<int> v{1, 2}; std::size_t i = 2; std::cout << v[i];'))).result).toBe('error')
        expect((await run(main('int a = 1, b = 0; std::cin >> b; std::cout << a / b;'), { answers: ['0'] })).output).toMatch(/divided a whole number by zero/)
        const long = await run(main('while (true) std::cout << "again\\n";'))
        expect(long.result).toBe('too-much')
        expect(long.output).toHaveLength(MAX_OUTPUT)
    }, 30_000)

    it('keeps files in the program\'s own folder', async () => {
        const { files } = await run(main('std::ofstream out{"list.txt"}; out << "milk\\n";', '#include <fstream>'))
        expect(files).toEqual({ 'list.txt': 'milk\n' })
    }, 30_000)

    it('gives the same chance and time when it carries on after an answer', async () => {
        const code = main('std::random_device r; std::cout << r() << " " << std::time(nullptr) << "\\n";', '#include <random>\n#include <ctime>')
        const [one, two, other] = [await run(code, { seed: 5, now: 1.6e12 }), await run(code, { seed: 5, now: 1.6e12 }), await run(code, { seed: 6, now: 1.6e12 })]
        expect(one.output).toBe(two.output)
        expect(one.output).toMatch(/ 1600000000\n$/)
        expect(other.output).not.toBe(one.output)
    }, 30_000)

    it('knows what it cannot run, without being misled by comments and text', () => {
        expect(notHere('try { f(); } catch (...) {}')).toBe('no-exceptions')
        expect(notHere('// try this\nstd::cout << "catch the bus";')).toBeNull()
        expect(notHere('std::thread t{f};')).toBe('no-threads')
        expect(readMessages('').errors).toEqual([])
    })
})

describe('checking a C++ exercise', () => {
    const checks = [
        { say: 'area(3, 4)', expr: 'area(3, 4)', value: '12' },
        { say: 'area(0.5, 4)', expr: 'area(0.5, 4)', value: '2' },
        { say: 'prints for 2 and 5', inputs: ['2', '5'], prints: 'Area: 10' },
        { say: 'uses a function', uses: 'return' },
    ]
    const right = main('double a, b; std::cin >> a >> b; std::cout << "Area: " << area(a, b) << "\\n";', 'double area(double w, double h) { return w * h; }')

    it('passes code that does the task', async () => {
        expect((await check(right, checks)).map((one) => one.ok)).toEqual([true, true, true, true])
    }, 30_000)

    it('catches code that only works for the numbers in the example', async () => {
        const fixed = right.replace('return w * h;', 'return 12;')
        expect((await check(fixed, checks)).map((one) => one.ok)).toEqual([true, false, false, true])
        const whole = right.replace('double area(double w, double h)', 'int area(int w, int h)')
        expect((await check(whole, checks))[1]).toMatchObject({ ok: false, got: '0' })
    }, 30_000)

    it('says so when a function is missing, has the wrong shape or stops the program', async () => {
        const named = await check(right.replaceAll('area(', 'size('), checks)
        expect(named.slice(0, 3).map((one) => one.why)).toEqual(['no-match', 'no-match', undefined])
        const crash = right.replace('return w * h;', 'std::vector<double> v; return v[static_cast<int>(w)];')
        expect((await check(crash, checks))[0]).toMatchObject({ ok: false, why: 'error' })
        expect((await check('int main() {', checks))[0]).toMatchObject({ ok: false, why: 'build' })
    }, 40_000)

    it('can check a file, a list and what must not be used', async () => {
        const code = main('std::ifstream in{"in.txt"}; std::ofstream out{"out.txt"}; std::string s; while (std::getline(in, s)) out << s << "!\\n";', '#include <fstream>\nstd::vector<int> three() { return {1, 2, 3}; }')
        const results = await check(code, [
            { say: 'file', files: { 'in.txt': 'a\nb\n' }, file: 'out.txt', prints: 'a!\nb!' },
            { say: 'no file', file: 'other.txt', prints: '' },
            { say: 'list', expr: 'three()', value: '{1, 2, 3}' },
            { say: 'no goto', uses: 'goto', not: true },
        ])
        expect(results.map((one) => one.ok)).toEqual([true, false, true, true])
    }, 30_000)

    it('reads the code itself, not comments or text', () => {
        expect(uses('// for\nstd::cout << "for";', 'for')).toBe(false)
        expect(uses('for (int n : list) {}', 'range-for')).toBe(true)
        expect(uses('for (int i = 0; i < 3; ++i) {}', 'range-for')).toBe(false)
        expect(uses('void add(std::vector<int>& list) {}', 'reference')).toBe(true)
        expect(uses('unordered_map', 'map')).toBe(false)
    })
})

// Builds and runs one learner program in C++. Used by the workers, and by the tests in Node.
import { ConsoleStdout, Fd, File, PreopenDirectory, WASI, WASIProcExit, wasi } from '@bjorn3/browser_wasi_shim'

export const MAX_OUTPUT = 20_000
const FLAGS = [
    '-std=c++17', '-O0', '-fno-exceptions', '-fno-color-diagnostics', '-Wall', '-Wno-unused', '-Wno-sign-compare',
    // Reading past the end of a vector or string stops the program, instead of quietly using a wrong value.
    '-D_LIBCPP_HARDENING_MODE=_LIBCPP_HARDENING_MODE_EXTENSIVE',
    // The same for a plain array whose size is known.
    '-fsanitize=bounds', '-fsanitize-trap=bounds',
]

class NeedsAnswer extends Error {}
class TooMuchOutput extends Error {}

/** Comments and the words inside quotation marks are not part of what the code does. */
export function bareCode(code) {
    return code.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, (part) => (part[0] === '/' ? ' ' : part[0] + part[0]))
}

/** What this compiler cannot do, though a computer can. */
export function notHere(code) {
    const bare = bareCode(code)
    if (/\b(try|throw|catch)\b/.test(bare)) return 'no-exceptions'
    if (/\bstd::(j?thread|async|mutex)\b/.test(bare)) return 'no-threads'
    return null
}

const HELP = [
    [/^expected ';'/, 'A line is missing its semicolon.'],
    [/^use of undeclared identifier '(cout|cin|endl|string|vector|getline|cerr)'/, 'Write std:: in front, as in std::$1.'],
    [/^use of undeclared identifier '([^']+)'/, 'The compiler has not met $1 yet. Check the spelling, and that it is made above this line.'],
    [/^no member named '([^']+)' in namespace 'std'/, 'Check the spelling of $1, and that the right #include line is at the top.'],
    [/^expected '}'/, 'A closing curly bracket is missing.'],
    [/^extraneous closing brace/, 'There is one closing curly bracket too many.'],
    [/^'([^']+)' file not found/, 'There is no header called $1 here. Check the spelling.'],
    [/^non-void function does not return a value/, 'This function promises a value, so every path through it needs a return line.'],
    [/^cannot assign to variable '([^']+)' with const/, '$1 is const, so it cannot change.'],
    [/^no matching function for call to '([^']+)'/, 'Check how many values you give $1, and their types.'],
    [/^variable '([^']+)' is uninitialized/, 'Give $1 a first value before you use it.'],
    [/^using the result of an assignment as a condition/, 'One = stores a value. Use == to compare.'],
]

/** The compiler's messages, shortened to the first few and with a plain line under each. */
export function readMessages(text) {
    const found = []
    for (const part of text.split(/^(?=program\.cpp:\d+:\d+: )/m)) {
        const head = part.match(/^program\.cpp:(\d+):\d+: (fatal error|error|warning): (.*)/)
        if (!head) continue
        const [, line, kind, raw] = head
        const say = raw.replace(/ \[-W[^\]]*\]$/, '')
        const help = HELP.find(([pattern]) => pattern.test(say))
        const code = part.split('\n').slice(1, 3).map((one) => one.replace(/^\s*\d* \| ?/, '')).join('\n').trimEnd()
        found.push({ line: Number(line), error: kind !== 'warning', say, code, help: help ? say.match(help[0])[0].replace(help[0], help[1]) : '' })
    }
    const errors = found.filter((one) => one.error)
    if (!errors.length && /undefined symbol: main/.test(text)) errors.push({ line: 0, error: true, say: 'there is no main function', code: '', help: 'Every program needs int main().' })
    const missing = text.match(/undefined symbol: ([^\n]+)/)
    if (!errors.length && missing) errors.push({ line: 0, error: true, say: `${missing[1]} is used but never written`, code: '', help: 'The function is declared, but its body is missing.' })
    return { errors: errors.slice(0, 3), warnings: found.filter((one) => !one.error).slice(0, 2) }
}

export const showMessages = (list) => list.map(({ line, say, code, help }) => [
    `${line ? `Line ${line}: ` : ''}${say}`, ...(code ? [code] : []), ...(help ? [help] : []),
].join('\n')).join('\n\n')

/** @returns {{ module?: WebAssembly.Module, errors: object[], warnings: object[] }} */
export async function compileProgram(runClang, files, entry = 'program.cpp') {
    let text = ''
    const decoder = new TextDecoder()
    const hear = (bytes) => { if (bytes) text += decoder.decode(bytes, { stream: true }) }
    let built
    try {
        built = await runClang(['clang++', ...FLAGS, entry, '-o', 'program.wasm'], files, { stdout: hear, stderr: hear })
    } catch (error) {
        // The compiler leaves with a number when the program has a mistake in it.
        if (error?.code === undefined) throw error
    }
    const wasm = built?.['program.wasm']
    const messages = readMessages(text)
    if (wasm) return { ...messages, errors: [], module: await WebAssembly.compile(wasm) }
    if (!messages.errors.length) messages.errors.push({ line: 0, error: true, say: text.split('\n').find((one) => /error/.test(one)) || 'the program could not be built', code: '', help: '' })
    return messages
}

class Keyboard extends Fd {
    constructor({ answers, ended, onRead }) {
        super()
        Object.assign(this, { answers, ended, onRead, next: 0, waiting: new Uint8Array(0), asks: 0 })
    }

    fd_fdstat_get() {
        return { ret: 0, fdstat: new wasi.Fdstat(wasi.FILETYPE_CHARACTER_DEVICE, 0) }
    }

    fd_read(size) {
        if (!this.waiting.length) {
            if (this.next === this.answers.length) {
                if (!this.ended) throw new NeedsAnswer()
                this.asks += 1
                // A loop that keeps asking after the end would never finish.
                if (this.asks > 1000) throw new TooMuchOutput()
                return { ret: 0, data: new Uint8Array(0) }
            }
            const line = `${this.answers[this.next]}\n`
            this.next += 1
            this.onRead(line)
            this.waiting = new TextEncoder().encode(line)
        }
        const data = this.waiting.slice(0, size)
        this.waiting = this.waiting.slice(size)
        return { ret: 0, data }
    }
}

const TRAPS = [
    [/divide by zero|division by zero/i, 'The program stopped: it divided a whole number by zero.'],
    [/out of bounds/i, 'The program stopped: it used memory that does not belong to it. Check your pointers, and the ends of your loops.'],
    [/call stack|recursion/i, 'The program stopped: a function called itself too many times.'],
    [/./, 'The program stopped at an error while it was running. Check for a place past the end of an array, vector or string.'],
]

/**
 * @returns {{ result: 'done'|'asking'|'too-much'|'error', output: string, files: Record<string, string>, asks: number }}
 */
export async function runProgram(module, { answers = [], ended = false, echo = true, files = {}, seed = 1, now = null, onOutput = () => {} } = {}) {
    let output = ''
    const show = (text) => {
        const room = MAX_OUTPUT - output.length
        output += text.slice(0, room)
        onOutput(text.slice(0, room))
        if (text.length > room) throw new TooMuchOutput()
    }
    const screen = () => {
        const decoder = new TextDecoder()
        return new ConsoleStdout((bytes) => show(decoder.decode(bytes, { stream: true })))
    }
    const keyboard = new Keyboard({ answers, ended, onRead: (line) => { if (echo) show(line) } })
    const folder = new PreopenDirectory('.', new Map(Object.entries(files).map(([name, text]) => [name, new File(new TextEncoder().encode(text))])))
    const world = new WASI(['program'], [], [keyboard, screen(), screen(), folder], { debug: false })
    // Typing an answer runs the program again from the top, so chance and the time of day must come out the same.
    let state = seed >>> 0
    const memory = () => world.inst.exports.memory.buffer
    const { clock_time_get: realClock } = world.wasiImport
    world.wasiImport.random_get = (at, size) => {
        const bytes = new Uint8Array(memory(), at, size)
        for (let i = 0; i < size; i += 1) {
            state = (Math.imul(state, 1664525) + 1013904223) >>> 0
            bytes[i] = state >>> 24
        }
        return 0
    }
    world.wasiImport.clock_time_get = (clock, precision, at) => {
        if (clock !== wasi.CLOCKID_REALTIME || now === null) return realClock(clock, precision, at)
        new DataView(memory()).setBigUint64(at, BigInt(now) * 1_000_000n, true)
        return 0
    }
    let result = 'done'
    try {
        const instance = await WebAssembly.instantiate(module, { wasi_snapshot_preview1: world.wasiImport })
        world.start(instance)
    } catch (error) {
        if (error instanceof NeedsAnswer) result = 'asking'
        else if (error instanceof TooMuchOutput) result = 'too-much'
        else if (!(error instanceof WASIProcExit)) {
            result = 'error'
            const why = TRAPS.find(([pattern]) => pattern.test(String(error?.message || error)))[1]
            const line = `${output && !output.endsWith('\n') ? '\n' : ''}${why}\n`
            output += line
            onOutput(line)
        }
    }
    const left = {}
    for (const [name, one] of folder.dir.contents) if (one instanceof File) left[name] = new TextDecoder().decode(one.data)
    return { result, output, files: left, asks: keyboard.asks }
}

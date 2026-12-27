// Checks a learner's C++ program against the task: what it prints, what its functions give, and what it uses.
import { bareCode, compileProgram, runProgram, showMessages } from './build'

const linesOf = (text) => {
    const lines = text.split('\n').map((line) => line.trimEnd())
    while (lines.length && !lines[lines.length - 1]) lines.pop()
    return lines
}
const squash = (lines) => lines.join('').replace(/\s/g, '').toLowerCase()

const PARTS = {
    comment: (code) => /\/\/|\/\*/.test(code.replace(/"(?:\\.|[^"\\\n])*"/g, '""')),
    'range-for': (code, bare) => /\bfor\s*\([^;()]*[^:]:[^:]/.test(bare),
    reference: (code, bare) => /[\w>]\s*&\s*\w+\s*[,)]/.test(bare),
    include: (code, bare) => /#\s*include/.test(bare),
}

export function uses(code, part) {
    const bare = bareCode(code)
    if (PARTS[part]) return PARTS[part](code, bare)
    const literal = part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`${/^\w/.test(part) ? '\\b' : ''}${literal}${/\w$/.test(part) ? '\\b' : ''}`).test(bare)
}

const isNumber = (text) => /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(text)
function sameValue(got, want) {
    if (got === want) return true
    return isNumber(got) && isNumber(want) && Math.abs(got - want) <= 1e-6 * Math.max(1, Math.abs(want))
}

const MARK = '\u0001'

// Runs the learner's own functions from a second main, one call after another.
function caller(calls) {
    const steps = calls.map(({ expr, setup = '' }, index) => `    { ${setup} std::cout << "\\x01" "${index}" "\\x01"; check_::show(${expr}); std::cout << "\\x01" << std::flush; }`)
    return `#define main learner_main_
#include "program.cpp"
#undef main
#include <iomanip>
#include <iostream>
#include <string>
#include <vector>
namespace check_ {
    template <typename T> void show(const T& value) { std::cout << std::boolalpha << std::setprecision(10) << value; }
    template <typename T> void show(const std::vector<T>& list) {
        std::cout << "{";
        for (std::size_t i = 0; i < list.size(); ++i) { if (i) std::cout << ", "; show(list[i]); }
        std::cout << "}";
    }
}
int main() {
${steps.join('\n')}
}
`
}

/** Builds everything the checks need. The result can be sent to the worker that runs it. */
export async function prepareChecks(runClang, code, checks) {
    const built = await compileProgram(runClang, { 'program.cpp': code })
    if (built.errors.length) return { errors: built.errors }
    const calls = checks.map((check, index) => ({ ...check, index })).filter((check) => check.expr)
    const build = async (list) => ({
        indexes: list.map((call) => call.index),
        module: (await compileProgram(runClang, { 'program.cpp': code, 'check.cpp': caller(list) }, 'check.cpp')).module,
    })
    let groups = calls.length ? [await build(calls)] : []
    // One call does not fit the learner's functions: build them one by one to find out which.
    if (calls.length > 1 && !groups[0].module) groups = await Promise.all(calls.map((call) => build([call])))
    return { module: built.module, groups }
}

async function callFunctions(groups) {
    const answers = {}
    for (const { indexes, module } of groups) {
        if (!module) { answers[indexes[0]] = { ok: false, why: 'no-match' }; continue }
        const run = await runProgram(module, { ended: true, echo: false })
        const parts = run.output.split(MARK)
        for (let at = 1; at + 2 < parts.length; at += 3) answers[indexes[Number(parts[at])]] = parts[at + 1]
        for (const index of indexes) answers[index] ??= { ok: false, why: run.result === 'too-much' ? 'too-much' : 'error', got: linesOf(run.output).pop()?.split(MARK).pop() }
    }
    return answers
}

/** @returns one result for each check: { ok, why, got, missing, close }, as ExerciseResults.jsx shows them. */
export async function judge({ errors, module, groups }, code, checks) {
    const answers = errors ? {} : await callFunctions(groups)
    const results = []
    for (const [index, check] of checks.entries()) {
        if (check.uses) {
            results.push({ ok: check.uses.split('|').some((part) => uses(code, part)) !== !!check.not })
        } else if (errors) {
            results.push({ ok: false, why: 'build', got: showMessages(errors) })
        } else if (check.expr) {
            const got = answers[index]
            results.push(typeof got === 'string' ? { ok: sameValue(got, check.value), got: got.slice(0, 300) } : got)
        } else {
            results.push(judgeOutput(check, await runProgram(module, { answers: check.inputs || [], ended: true, echo: false, files: check.files || {} })))
        }
    }
    return results
}

function judgeOutput(check, run) {
    if (run.result === 'too-much') return { ok: false, why: run.asks > 1000 ? 'asks' : 'too-much' }
    if (run.result === 'error') return { ok: false, why: 'error', got: linesOf(run.output).pop() }
    const text = check.file ? run.files[check.file] : run.output
    if (text === undefined) return { ok: false, why: 'no-file', got: check.file }
    const got = linesOf(text)
    const shown = got.join('\n').slice(0, 600)
    if (check.prints === undefined) {
        const missing = check.shows.filter((piece) => !text.includes(piece))
        return { ok: !missing.length, got: shown, missing }
    }
    const want = linesOf(check.prints)
    const ok = got.join('\n') === want.join('\n')
    return { ok, got: shown, close: !ok && squash(got) === squash(want) }
}

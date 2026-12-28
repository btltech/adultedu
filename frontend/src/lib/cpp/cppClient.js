// Builds and runs C++ for the lesson page. The compiler starts the first time a learner runs a
// program and is kept for the visit; each program gets a worker of its own, which can be stopped.
import { notHere, showMessages } from './build'

export const TIME_LIMIT_MS = 10_000
// Before the program itself runs. The first is for silence, so a slow download that is still moving goes on.
export const START_LIMIT_MS = 90_000
export const BUILD_LIMIT_MS = 60_000

let compiler = null
let current = null
let nextId = 0
// The last program built, so typing an answer does not build it again.
let last = null

export const canRunCpp = () => typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined' && typeof DecompressionStream !== 'undefined'

function endCompiler() {
    compiler?.terminate()
    compiler = null
}

function finish(result) {
    const run = current
    if (!run) return
    current = null
    clearTimeout(run.timer)
    run.program?.terminate()
    run.resolve(result)
}

/** Ends the wait, and a compiler that is stuck, when nothing has happened for this long. */
function waitFor(limit, result) {
    const run = current
    clearTimeout(run.timer)
    run.timer = setTimeout(() => {
        if (current !== run) return
        if (!run.program) endCompiler()
        finish(result)
    }, limit)
}

function runBuilt(built) {
    const run = current
    clearTimeout(run.timer)
    if (!run.checks && built.errors.length) {
        run.onOutput(`${showMessages(built.errors)}\n`)
        finish('mistake')
        return
    }
    if (!run.checks && built.warnings.length) run.onNote(showMessages(built.warnings))
    run.program = new Worker(new URL('./program.worker.js', import.meta.url), { type: 'module' })
    run.program.onerror = () => { if (current === run) finish('failed') }
    run.program.onmessage = ({ data }) => {
        if (current !== run) return
        if (data.type === 'started') {
            run.onStart()
            waitFor(TIME_LIMIT_MS, 'too-long')
        } else if (data.type === 'output') run.onOutput(data.text)
        else if (data.type === 'finished') finish(data.result)
    }
    waitFor(BUILD_LIMIT_MS, 'slow-start')
    run.program.postMessage({ id: run.id, built, code: run.code, answers: run.answers, ended: run.ended, seed: run.seed, checks: run.checks })
}

function hearCompiler({ data }) {
    if (data.type === 'failed') {
        endCompiler()
        finish('failed')
    } else if (!current) return
    else if (data.type === 'progress') {
        waitFor(START_LIMIT_MS, 'slow-start')
        current.onProgress(data.percent)
    } else if (data.id !== current.id) return
    else if (data.type === 'started') {
        waitFor(BUILD_LIMIT_MS, 'slow-build')
        current.onBuild()
    }
    else if (data.type === 'built') {
        if (!current.checks) last = { code: current.code, built: data.built }
        try { runBuilt(data.built) } catch { finish('failed') }
    }
}

/** Ends the program that is running. If it is still being built, that ends the compiler, which may be stuck. */
export function stopCpp() {
    if (!current) return
    if (!current.program) endCompiler()
    finish('stopped')
}

/**
 * Builds and runs one program; a program that is still running is stopped first.
 * `seed` keeps chance the same when a program carries on after an answer.
 * With `checks`, resolves to a list of results, one for each check.
 * Otherwise resolves to 'done', 'asking', 'error', 'mistake' (it could not be built), 'too-much',
 * 'too-long', 'stopped', 'no-exceptions', 'no-threads', 'slow-start' or 'slow-build' (no word for too
 * long before the program ran) or 'failed' (the compiler did not start).
 */
export function runCpp({ code, answers = [], ended = false, seed = 0, checks = null, onProgress = () => {}, onBuild = () => {}, onStart = () => {}, onOutput = () => {}, onNote = () => {} }) {
    stopCpp()
    const cannot = notHere(code)
    if (cannot) return Promise.resolve(cannot)
    return new Promise((resolve) => {
        const id = ++nextId
        current = { id, resolve, code, answers, ended, seed, checks, onProgress, onBuild, onStart, onOutput, onNote }
        try {
            if (!checks && last?.code === code) { runBuilt(last.built); return }
            if (!compiler) {
                compiler = new Worker(new URL('./compiler.worker.js', import.meta.url), { type: 'module' })
                compiler.onmessage = hearCompiler
                compiler.onerror = () => hearCompiler({ data: { type: 'failed' } })
            }
            waitFor(START_LIMIT_MS, 'slow-start')
            compiler.postMessage({ id, code, checks })
        } catch {
            hearCompiler({ data: { type: 'failed' } })
        }
    })
}

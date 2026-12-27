// Builds and runs C++ for the lesson page. The compiler starts the first time a learner runs a
// program and is kept for the visit; each program gets a worker of its own, which can be stopped.
import { notHere, showMessages } from './build'

export const TIME_LIMIT_MS = 10_000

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

function runBuilt(built) {
    const run = current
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
            run.timer = setTimeout(() => finish('too-long'), TIME_LIMIT_MS)
        } else if (data.type === 'output') run.onOutput(data.text)
        else if (data.type === 'finished') finish(data.result)
    }
    run.program.postMessage({ id: run.id, built, code: run.code, answers: run.answers, ended: run.ended, seed: run.seed, checks: run.checks })
}

function hearCompiler({ data }) {
    if (data.type === 'failed') {
        endCompiler()
        finish('failed')
    } else if (data.type === 'progress') current?.onProgress(data.percent)
    else if (!current || data.id !== current.id) return
    else if (data.type === 'started') current.onBuild()
    else if (data.type === 'built') {
        if (!current.checks) last = { code: current.code, built: data.built }
        try { runBuilt(data.built) } catch { finish('failed') }
    }
}

/** Ends the program that is running, or stops waiting for one that is being built. */
export function stopCpp() {
    if (current) finish('stopped')
}

/**
 * Builds and runs one program; a program that is still running is stopped first.
 * `seed` keeps chance the same when a program carries on after an answer.
 * With `checks`, resolves to a list of results, one for each check.
 * Otherwise resolves to 'done', 'asking', 'error', 'mistake' (it could not be built), 'too-much',
 * 'too-long', 'stopped', 'no-exceptions', 'no-threads' or 'failed' (the compiler did not start).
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
            compiler.postMessage({ id, code, checks })
        } catch {
            hearCompiler({ data: { type: 'failed' } })
        }
    })
}

// Starts Python the first time a learner runs a program, and keeps it for the rest of the visit.

export const TIME_LIMIT_MS = 10_000

let worker = null
let current = null
let nextId = 0

export const canRunPython = () => typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined'

function endWorker() {
    worker?.terminate()
    worker = null
}

function finish(result) {
    const run = current
    if (!run) return
    current = null
    clearTimeout(run.timer)
    run.resolve(result)
}

function handleMessage({ data }) {
    if (data.type === 'failed') {
        endWorker()
        finish('failed')
        return
    }
    if (!current || data.id !== current.id) return
    if (data.type === 'started') {
        current.onStart()
        current.timer = setTimeout(() => { endWorker(); finish('too-long') }, TIME_LIMIT_MS)
    } else if (data.type === 'output') {
        current.onOutput(data.text)
    } else if (data.type === 'finished') {
        finish(data.result)
    }
}

/** Ends the program that is running. Python has to start again before the next one. */
export function stopPython() {
    if (!current) return
    endWorker()
    finish('stopped')
}

/**
 * Runs one program; a program that is still running is stopped first.
 * With `checks`, resolves to a list of results, one for each check.
 * Resolves to a result from session.js, or 'too-long', 'stopped' or 'failed' (Python did not start).
 */
export function runPython({ code, answers = [], seed = 0, checks = null, onStart = () => {}, onOutput = () => {} }) {
    stopPython()
    return new Promise((resolve) => {
        const id = ++nextId
        current = { id, resolve, onStart, onOutput, timer: undefined }
        try {
            if (!worker) {
                worker = new Worker(new URL('./python.worker.js', import.meta.url), { type: 'module' })
                worker.onmessage = handleMessage
                worker.onerror = () => handleMessage({ data: { type: 'failed' } })
            }
            worker.postMessage({ id, code, answers, seed, ...(checks && { checks }) })
        } catch {
            handleMessage({ data: { type: 'failed' } })
        }
    })
}

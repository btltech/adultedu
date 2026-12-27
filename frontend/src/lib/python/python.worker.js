// Runs learners' Python programs off the main thread, so a program that never ends
// cannot freeze the page: pythonClient.js ends this worker instead.
import { version } from 'pyodide/package.json'
import { createSession } from './session'

// What a learner's program must not reach: with these, code pasted from elsewhere
// could use the site as the person who is signed in.
const BLOCKED = [
    'fetch', 'XMLHttpRequest', 'WebSocket', 'WebSocketStream', 'WebTransport', 'EventSource', 'importScripts',
    'BroadcastChannel', 'Worker', 'indexedDB', 'caches', 'navigator', 'Request',
]

function closeTheDoors() {
    for (const name of BLOCKED) {
        for (let owner = self; owner; owner = Object.getPrototypeOf(owner)) {
            if (Object.hasOwn(owner, name)) delete owner[name]
        }
        Object.defineProperty(self, name, { value: undefined, writable: false, configurable: false })
    }
}

async function start() {
    const base = `/python/${version}/`
    const { loadPyodide } = await import(/* @vite-ignore */ `${base}pyodide.mjs`)
    // Python's "js" module gets an empty world instead of the browser's.
    const pyodide = await loadPyodide({ indexURL: base, jsglobals: { Object, setTimeout, clearTimeout } })
    const run = createSession(pyodide)
    closeTheDoors()
    return run
}

const session = start()
session.catch((error) => self.postMessage({ type: 'failed', message: String(error?.message || error) }))

self.onmessage = async ({ data }) => {
    const run = await session.catch(() => null)
    if (!run) return
    const { id, code, answers, seed, checks } = data
    self.postMessage({ type: 'started', id })
    try {
        if (checks) {
            self.postMessage({ type: 'finished', id, result: run.check(code, checks) })
            return
        }
        const result = run(code, answers, seed, (text) => self.postMessage({ type: 'output', id, text }))
        self.postMessage({ type: 'finished', id, result })
    } catch (error) {
        // Python itself broke, not the learner's program: the page starts a new one.
        self.postMessage({ type: 'failed', message: String(error?.message || error) })
    }
}

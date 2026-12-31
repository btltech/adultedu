// Turns a learner's recording into words, away from the page so that it stays quick to use.
// The recording comes from the page and goes nowhere else. Only the program's own files are fetched.
import { FOLDER, MODEL, PROGRAMS, SPEECH_FINDER, STORE } from './listenerFiles'
import { startEngine } from './listenerEngine'

const RATE = 16_000
const tell = (message, moved = []) => self.postMessage(message, moved)

async function openStore() {
    try {
        for (const name of await caches.keys()) {
            if (name.startsWith('listener-') && name !== STORE) await caches.delete(name)
        }
        return await caches.open(STORE)
    } catch {
        return null // Some private windows have nowhere to keep files. It still works, once.
    }
}

async function getFile({ name, size }, store, onBytes) {
    const address = FOLDER + name
    const kept = await store?.match(address).catch(() => null)
    if (kept) {
        const bytes = new Uint8Array(await kept.arrayBuffer())
        if (bytes.length === size) return bytes
    }
    const response = await fetch(address)
    if (!response.ok || !response.body) throw new Error(`${name}: ${response.status}`)
    const bytes = new Uint8Array(size)
    const reader = response.body.getReader()
    let have = 0
    for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        if (have + value.length > size) throw new Error(`${name}: too long`)
        bytes.set(value, have)
        have += value.length
        onBytes(value.length)
    }
    if (have !== size) throw new Error(`${name}: cut short`)
    await store?.put(address, new Response(bytes, { headers: { 'Content-Type': 'application/octet-stream' } })).catch(() => undefined)
    return bytes
}

const unpack = async (bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())

async function getProgram(store, onBytes) {
    const [quick, plain] = PROGRAMS
    const bytes = await getFile(quick, store, onBytes)
    return WebAssembly.validate(bytes) ? bytes : getFile(plain, store, onBytes)
}

async function listen(sound) {
    const store = await openStore()
    const total = MODEL.size + SPEECH_FINDER.size + PROGRAMS[0].size
    let have = 0
    const onBytes = (count) => {
        have += count
        tell({ stage: 'downloading', done: Math.min(1, have / total) })
    }
    const [program, finder, model] = await Promise.all([
        getProgram(store, onBytes),
        getFile(SPEECH_FINDER, store, onBytes).then(unpack),
        getFile(MODEL, store, onBytes).then(unpack),
    ])
    tell({ stage: 'listening', done: 0 })
    const hear = startEngine(program, model, finder)
    return hear(sound, (samples) => tell({ stage: 'listening', done: samples / sound.length }), RATE * 5)
}

self.onmessage = async ({ data }) => {
    try {
        tell({ stage: 'finished', text: await listen(data.sound) })
    } catch (error) {
        tell({ stage: 'failed', message: String(error?.message || error) })
    }
}

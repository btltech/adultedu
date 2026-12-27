// Builds learners' C++ programs off the main thread. It is kept for the whole visit, because the
// compiler takes a moment to start. The program itself runs in program.worker.js, which can be stopped.
// By its path, because the package does not offer this file by name.
import { version } from '../../../node_modules/@yowasp/clang/package.json'
import { compileProgram } from './build'
import { prepareChecks } from './check'

const base = `/cpp/${version}/`
const PACKED = { 'llvm.core.wasm': 'application/wasm', 'llvm-resources.tar': 'application/x-tar' }
const realFetch = self.fetch.bind(self)
const SIZE = 25_100_000
let received = 0

// The big files are stored compressed, so open them on the way in and say how far the download has got.
async function openPacked(input, init) {
    const name = String(input?.url || input).split('/').pop()
    const type = PACKED[name]
    const response = await realFetch(type ? `${base}${name}.pack` : input, init)
    if (!type) return response
    if (!response.ok || (response.headers.get('content-type') || '').includes('text/html')) throw new Error(`${name} did not arrive`)
    const counted = response.body.pipeThrough(new TransformStream({
        transform(chunk, controller) {
            received += chunk.length
            self.postMessage({ type: 'progress', percent: Math.min(99, Math.round(100 * received / SIZE)) })
            controller.enqueue(chunk)
        },
    }))
    return new Response(counted.pipeThrough(new DecompressionStream('gzip')), { headers: { 'content-type': type } })
}

async function start() {
    self.fetch = openPacked
    const { runClang } = await import(/* @vite-ignore */ `${base}bundle.js`)
    const run = (args, files, options) => runClang(args, files, { ...options, fetchProgress: () => {} })
    // A first small build brings everything in.
    await run(['clang++', '--version'], {}, { stdout: null, stderr: null }).catch((error) => { if (error?.code === undefined) throw error })
    return run
}

const compiler = start()
compiler.catch((error) => self.postMessage({ type: 'failed', message: String(error?.message || error) }))

self.onmessage = async ({ data: { id, code, checks } }) => {
    const run = await compiler.catch(() => null)
    if (!run) return
    self.postMessage({ type: 'started', id })
    try {
        const built = checks ? await prepareChecks(run, code, checks) : await compileProgram(run, { 'program.cpp': code })
        self.postMessage({ type: 'built', id, built })
    } catch (error) {
        // The compiler itself broke, not the learner's program: the page starts a new one.
        self.postMessage({ type: 'failed', message: String(error?.message || error) })
    }
}

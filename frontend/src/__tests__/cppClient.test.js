import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

class FakeWorker {
    static all = []
    constructor(url) { FakeWorker.all.push(this); this.url = String(url); this.sent = []; this.ended = false }
    postMessage(message) { this.sent.push(message) }
    terminate() { this.ended = true }
    emit(data) { this.onmessage({ data }) }
}
const compilers = () => FakeWorker.all.filter((worker) => worker.url.includes('compiler.worker'))
const programs = () => FakeWorker.all.filter((worker) => worker.url.includes('program.worker'))
const BUILT = { module: {}, errors: [], warnings: [] }

let client
beforeEach(async () => {
    vi.useFakeTimers()
    vi.resetModules()
    FakeWorker.all = []
    vi.stubGlobal('Worker', FakeWorker)
    client = await import('../lib/cpp/cppClient')
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

const build = (built = BUILT) => compilers()[0].emit({ type: 'built', id: compilers()[0].sent.at(-1).id, built })

describe('cppClient', () => {
    it('keeps the compiler, gives each program its own worker, and does not build twice for an answer', async () => {
        const seen = []
        const first = client.runCpp({ code: 'one', seed: 3, onProgress: (percent) => seen.push(percent), onOutput: (text) => seen.push(text) })
        compilers()[0].emit({ type: 'progress', percent: 40 })
        build()
        const { id } = programs()[0].sent[0]
        programs()[0].emit({ type: 'started', id })
        programs()[0].emit({ type: 'output', id, text: 'Number? ' })
        programs()[0].emit({ type: 'finished', id, result: 'asking' })
        expect(await first).toBe('asking')
        expect(seen).toEqual([40, 'Number? '])

        client.runCpp({ code: 'one', seed: 3, answers: ['7'] })
        expect(compilers()).toHaveLength(1)
        expect(compilers()[0].sent).toHaveLength(1)
        expect(programs()[1].sent[0]).toMatchObject({ answers: ['7'], seed: 3 })
    })

    it('ends an endless program but not a slow download, and keeps the compiler', async () => {
        const run = client.runCpp({ code: 'loop' })
        vi.advanceTimersByTime(60_000)
        build()
        programs()[0].emit({ type: 'started', id: programs()[0].sent[0].id })
        vi.advanceTimersByTime(client.TIME_LIMIT_MS)
        expect(await run).toBe('too-long')
        expect(programs()[0].ended).toBe(true)
        expect(compilers()[0].ended).toBe(false)
    })

    it('shows a mistake without starting a program', async () => {
        const printed = []
        const run = client.runCpp({ code: 'bad', onOutput: (text) => printed.push(text) })
        build({ errors: [{ line: 3, say: 'expected ;', help: 'A line is missing its semicolon.' }], warnings: [] })
        expect(await run).toBe('mistake')
        expect(printed.join('')).toMatch(/line 3/i)
        expect(programs()).toHaveLength(0)
    })

    it('stops one program when another starts, and does not build what it cannot run', async () => {
        const first = client.runCpp({ code: 'a' })
        const second = client.runCpp({ code: 'try { f(); } catch (...) {}' })
        expect(await first).toBe('stopped')
        expect(await second).toBe('no-exceptions')
        expect(compilers()[0].sent).toHaveLength(1)
    })

    it('ends a compiler that has gone quiet, but not one that is still downloading', async () => {
        const run = client.runCpp({ code: 'a' })
        for (let percent = 10; percent < 100; percent += 10) {
            vi.advanceTimersByTime(client.START_LIMIT_MS - 1)
            compilers()[0].emit({ type: 'progress', percent })
        }
        expect(compilers()[0].ended).toBe(false)
        vi.advanceTimersByTime(client.START_LIMIT_MS)
        expect(await run).toBe('slow-start')
        expect(compilers()[0].ended).toBe(true)
        client.runCpp({ code: 'a' })
        expect(compilers()).toHaveLength(2)
    })

    it('ends a compiler that is stuck on a program', async () => {
        const run = client.runCpp({ code: 'a' })
        compilers()[0].emit({ type: 'started', id: compilers()[0].sent[0].id })
        vi.advanceTimersByTime(client.BUILD_LIMIT_MS)
        expect(await run).toBe('slow-build')
        expect(compilers()[0].ended).toBe(true)
    })

    it('ends the compiler when a learner presses Stop before the program runs, and not after', async () => {
        const building = client.runCpp({ code: 'a' })
        client.stopCpp()
        expect(await building).toBe('stopped')
        expect(compilers()[0].ended).toBe(true)

        const running = client.runCpp({ code: 'b' })
        compilers()[1].emit({ type: 'built', id: compilers()[1].sent[0].id, built: BUILT })
        client.stopCpp()
        expect(await running).toBe('stopped')
        expect(programs()[0].ended).toBe(true)
        expect(compilers()[1].ended).toBe(false)
    })

    it('gives up on a program that never starts', async () => {
        const run = client.runCpp({ code: 'a' })
        build()
        vi.advanceTimersByTime(client.BUILD_LIMIT_MS)
        expect(await run).toBe('slow-start')
        expect(compilers()[0].ended).toBe(false)
    })

    it('can try again after the compiler failed to download', async () => {
        const run = client.runCpp({ code: 'a' })
        compilers()[0].emit({ type: 'failed' })
        expect(await run).toBe('failed')
        client.runCpp({ code: 'a' })
        expect(compilers()).toHaveLength(2)
    })
})

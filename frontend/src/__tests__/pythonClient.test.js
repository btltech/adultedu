import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

class FakeWorker {
    static all = []
    constructor() { FakeWorker.all.push(this); this.sent = []; this.ended = false }
    postMessage(message) { this.sent.push(message) }
    terminate() { this.ended = true }
    emit(data) { this.onmessage({ data }) }
}

let client
beforeEach(async () => {
    vi.useFakeTimers()
    vi.resetModules()
    FakeWorker.all = []
    vi.stubGlobal('Worker', FakeWorker)
    client = await import('../lib/python/pythonClient')
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('pythonClient', () => {
    it('starts Python on the first run only, and passes on what is printed', async () => {
        expect(FakeWorker.all).toHaveLength(0)
        const printed = []
        const first = client.runPython({ code: 'print(1)', onOutput: (text) => printed.push(text) })
        const [worker] = FakeWorker.all
        const { id } = worker.sent[0]
        worker.emit({ type: 'started', id })
        worker.emit({ type: 'output', id, text: '1\n' })
        worker.emit({ type: 'finished', id, result: 'done' })
        expect(await first).toBe('done')
        expect(printed).toEqual(['1\n'])

        client.runPython({ code: 'print(2)' })
        expect(FakeWorker.all).toHaveLength(1)
    })

    it('ends a program that never finishes, counting from when it started and not from the download', async () => {
        const run = client.runPython({ code: 'while True: pass' })
        const [worker] = FakeWorker.all
        vi.advanceTimersByTime(60_000)
        expect(worker.ended).toBe(false)
        worker.emit({ type: 'started', id: worker.sent[0].id })
        vi.advanceTimersByTime(client.TIME_LIMIT_MS)
        expect(await run).toBe('too-long')
        expect(worker.ended).toBe(true)

        client.runPython({ code: 'print(1)' })
        expect(FakeWorker.all).toHaveLength(2)
    })

    it('stops one program when another is started', async () => {
        const first = client.runPython({ code: 'a' })
        const second = client.runPython({ code: 'b' })
        expect(await first).toBe('stopped')
        const worker = FakeWorker.all.at(-1)
        worker.emit({ type: 'finished', id: worker.sent[0].id, result: 'done' })
        expect(await second).toBe('done')
    })

    it('can try again after Python failed to download', async () => {
        const run = client.runPython({ code: 'a' })
        FakeWorker.all[0].emit({ type: 'failed' })
        expect(await run).toBe('failed')
        client.runPython({ code: 'a' })
        expect(FakeWorker.all).toHaveLength(2)
    })
})

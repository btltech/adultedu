// Runs one finished program. It has no way to reach the page or the internet: a program built by
// the compiler can only use what runProgram gives it. cppClient.js ends this worker if it never stops.
import { runProgram } from './build'
import { judge } from './check'

const FLUSH_MS = 60

self.onmessage = async ({ data: { id, built, code, answers, ended, seed, checks } }) => {
    self.postMessage({ type: 'started', id })
    try {
        if (checks) {
            self.postMessage({ type: 'finished', id, result: await judge(built, code, checks) })
            return
        }
        let waiting = ''
        let last = 0
        const flush = () => {
            if (waiting) self.postMessage({ type: 'output', id, text: waiting })
            waiting = ''
            last = Date.now()
        }
        const { result } = await runProgram(built.module, {
            answers,
            ended,
            seed,
            now: 1_600_000_000_000 + seed,
            onOutput: (text) => { waiting += text; if (Date.now() - last > FLUSH_MS) flush() },
        })
        flush()
        self.postMessage({ type: 'finished', id, result })
    } catch {
        self.postMessage({ type: 'finished', id, result: 'failed' })
    }
}

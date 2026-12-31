import { inBritishSpelling } from './britishSpelling'

const RATE = 16_000
// The worker reports every few seconds. A phone that runs out of memory can stop it without a word.
const QUIET_LIMIT_MS = 60_000

/** Can this device turn speech into words? Old browsers and phones with very little memory cannot. */
export function canShowWords() {
    if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined' || typeof DecompressionStream === 'undefined' || typeof OfflineAudioContext === 'undefined') return false
    return !(navigator.deviceMemory < 2)
}

/** The recording as the program needs it: one channel, 16,000 numbers a second. */
async function readSound(recording) {
    const audio = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await recording.arrayBuffer())
    return new Float32Array(audio.getChannelData(0))
}

/**
 * Turns a recording into words without it leaving the device.
 * onStage gets ({ stage: 'downloading' or 'listening', done: 0 to 1 }). Returns { words, cancel }.
 */
export function wordsFrom(recording, onStage = () => {}) {
    let worker = null
    let timer = null
    let cancelled = false

    function end() {
        cancelled = true
        clearTimeout(timer)
        worker?.terminate() // This also gives back the memory it used, about 110 MB.
        worker = null
    }

    const words = new Promise((resolve, reject) => {
        const fail = (reason) => { end(); reject(reason instanceof Error ? reason : new Error(reason)) }
        const wait = () => {
            clearTimeout(timer)
            timer = setTimeout(() => fail('no answer'), QUIET_LIMIT_MS)
        }
        readSound(recording).then((sound) => {
            if (cancelled) return
            worker = new Worker(new URL('./listener.worker.js', import.meta.url), { type: 'module' })
            worker.onerror = (event) => fail(event?.message || 'it stopped')
            worker.onmessage = ({ data }) => {
                if (cancelled) return
                if (data.stage === 'failed') fail(data.message)
                else if (data.stage === 'finished') { end(); resolve(inBritishSpelling(data.text)) }
                else { wait(); onStage(data) }
            }
            wait()
            worker.postMessage({ sound }, [sound.buffer])
        }).catch(fail)
    })
    return { words, cancel: end }
}

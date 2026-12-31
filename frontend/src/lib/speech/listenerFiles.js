// The files that turn speech into words on the learner's own device (see docs/show-what-i-said.md).
// The folder carries the TinyASR version, so browsers may keep the files for good.

export const VERSION = '388ffb2'
export const FOLDER = `/listener/${VERSION}/`
export const STORE = `listener-${VERSION}`

export const MODEL = { name: 'en-es-it-pt.tzf.gz', size: 32_201_841 }
export const SPEECH_FINDER = { name: 'silero_vad.onnx.gz', size: 1_936_861 }
// The first is quicker, and gives the same words. Not every browser can run it.
export const PROGRAMS = [{ name: 'tinyasr-relaxed.wasm', size: 881_201 }, { name: 'tinyasr.wasm', size: 885_977 }]

export const DOWNLOAD_SIZE = '35 MB'

/** Has this device already kept the biggest file? */
export async function alreadyDownloaded() {
    try {
        return !!(await (await caches.open(STORE)).match(FOLDER + MODEL.name))
    } catch {
        return false
    }
}

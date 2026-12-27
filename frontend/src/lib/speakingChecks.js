/** Works out how long someone spoke for, and their long pauses, from a recording that stays on the device. */

const STEP_SECONDS = 0.05
const LONG_PAUSE = 2

export function measureSpeech(samples, sampleRate) {
    const size = Math.max(1, Math.round(sampleRate * STEP_SECONDS))
    const loudness = []
    for (let from = 0; from + size <= samples.length; from += size) {
        let sum = 0
        for (let index = from; index < from + size; index += 1) sum += samples[index] ** 2
        loudness.push(Math.sqrt(sum / size))
    }
    const sorted = [...loudness].sort((a, b) => a - b)
    const quiet = sorted[Math.floor(sorted.length * 0.1)] || 0
    const loud = sorted[Math.floor(sorted.length * 0.95)] || 0
    if (loud < 0.008) return { heard: false, seconds: 0, longPauses: 0 }

    const limit = Math.max(quiet * 2.5, loud * 0.12)
    const speaking = loudness.map((value) => value > limit)
    const first = speaking.indexOf(true)
    const last = speaking.lastIndexOf(true)
    let longPauses = 0
    let silent = 0
    for (let index = first; index <= last; index += 1) {
        if (speaking[index]) {
            if (silent * STEP_SECONDS >= LONG_PAUSE) longPauses += 1
            silent = 0
        } else silent += 1
    }
    return { heard: true, seconds: Math.round((last - first + 1) * STEP_SECONDS), longPauses }
}

/** "About 45 to 60 seconds" or "2 to 3 minutes" -> seconds. */
export function readTimingGuide(guide) {
    const found = String(guide || '').match(/(\d+)(?:\s*(?:to|-|–)\s*(\d+))?\s*(second|minute)/i)
    if (!found || /\b(each|per|every)\b/i.test(guide)) return null
    const unit = /minute/i.test(found[3]) ? 60 : 1
    const low = Number(found[1]) * unit
    return found[2] ? { least: low, most: Number(found[2]) * unit } : { least: low * 0.8, most: low * 1.25 }
}

export const asTime = (seconds) => (seconds < 60 ? `${seconds} seconds` : `${Math.floor(seconds / 60)} min ${seconds % 60} sec`)

export function speechNotes({ heard, seconds, longPauses }, timingGuide) {
    if (!heard) return ['We could hardly hear anything. Move closer to the microphone and try again.']
    const notes = [`You spoke for ${asTime(seconds)}.`]
    const guide = readTimingGuide(timingGuide)
    if (guide && seconds < guide.least) notes.push(`The guide is ${timingGuide.charAt(0).toLowerCase()}${timingGuide.slice(1)}. Add an example or a reason.`)
    else if (guide && seconds > guide.most * 1.1) notes.push('That is longer than the guide. Decide which point matters most, and cut one that does not.')
    else if (guide) notes.push('That fits the time suggested.')
    if (longPauses > 2) notes.push(`There were ${longPauses} pauses of two seconds or more. Short notes with a few key words can help you keep going.`)
    else if (longPauses) notes.push(`There ${longPauses === 1 ? 'was one long pause' : 'were two long pauses'}. That is fine if you meant it.`)
    return notes
}

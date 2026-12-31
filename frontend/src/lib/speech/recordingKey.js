// Names a lesson's recording after the words in the lesson. When a lesson is edited its name
// changes, so an out-of-date recording is never played: the Listen button finds nothing and
// says listening is coming soon until the lesson is recorded again (see docs/natural-voice.md).

import { REMADE } from './remade.js'

// To replace every recording, for example after choosing another voice, give both a new number
// that has not been used, and empty the list in remade.js.
const RECORDING_SET = 1
const REMADE_SET = 2

const READ_ALOUD = new Set(['heading', 'subheading', 'paragraph', 'list', 'callout', 'figure', 'file'])

export function recordedText(lesson) {
    const blocks = (lesson?.contentBlocks || [])
        .filter((block) => READ_ALOUD.has(block?.type))
        .map((block) => [block.type, block.variant ?? '', block.content ?? '', block.items ?? [], block.alt ?? ''])
    return JSON.stringify([lesson?.title ?? '', lesson?.summary ?? '', blocks])
}

export async function recordingPath(lesson) {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(recordedText(lesson)))
    const key = [...new Uint8Array(hash)].slice(0, 12).map((byte) => byte.toString(16).padStart(2, '0')).join('')
    return `${REMADE.has(key) ? REMADE_SET : RECORDING_SET}/${lesson.id}/${key}.mp3`
}

// Names the recording of one line in a conversation after its voice and its words, so a changed
// line never plays the old sound. See docs/natural-voice.md.
export async function linePath({ voice, say }) {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([voice, say])))
    const key = [...new Uint8Array(hash)].slice(0, 12).map((byte) => byte.toString(16).padStart(2, '0')).join('')
    return `1/line-${voice}/${key}.mp3`
}

// Serves lesson recordings from AdultEdu's own storage (see docs/natural-voice.md).
// Safari only plays sound that can be fetched in parts, so Range requests must work.

const RECORDING = /^\d+\/[\w-]+\/[0-9a-f]{24}\.mp3$/

// Never stored, so a recording made later is found as soon as it is uploaded.
const missing = (status, message) => new Response(message, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } })

async function serve({ env, params, request }) {
    if (!env.LESSON_AUDIO) return missing(503, 'Recordings are not set up')
    const name = [params.path].flat().join('/')
    if (!RECORDING.test(name)) return missing(404, 'Not found')

    const head = request.method === 'HEAD'
    let object
    try {
        object = head
            ? await env.LESSON_AUDIO.head(name)
            : await env.LESSON_AUDIO.get(name, { range: request.headers, onlyIf: request.headers })
    } catch {
        return missing(416, 'That part of the recording does not exist')
    }
    if (!object) return missing(404, 'Not recorded yet')

    const headers = new Headers({
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Content-Type': 'audio/mpeg',
        ETag: object.httpEtag,
    })
    if (!head && !object.body) return new Response(null, { status: 304, headers })

    const part = !head && request.headers.has('Range') && object.range
    const start = part ? (object.range.offset ?? object.size - object.range.suffix) : 0
    const length = part ? (object.range.length ?? object.size - start) : object.size
    headers.set('Content-Length', String(length))
    if (part) headers.set('Content-Range', `bytes ${start}-${start + length - 1}/${object.size}`)
    return new Response(head ? null : object.body, { status: part ? 206 : 200, headers })
}

export const onRequestGet = serve
export const onRequestHead = serve

// Serves the "Show what I said" files from AdultEdu's own storage (see docs/show-what-i-said.md).
// They are too big for the website itself: Cloudflare Pages takes files of up to 25 MB.
import { MODEL, PROGRAMS, SPEECH_FINDER, VERSION } from '../../src/lib/speech/listenerFiles.js'

const FILES = new Set([MODEL, SPEECH_FINDER, ...PROGRAMS].map(({ name }) => `${VERSION}/${name}`))

const missing = (status, message) => new Response(message, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } })

export async function onRequestGet({ env, params }) {
    const name = [params.path].flat().join('/')
    if (!FILES.has(name)) return missing(404, 'Not found')
    if (!env.LESSON_AUDIO) return missing(503, 'Storage is not set up')
    const file = await env.LESSON_AUDIO.get(`listener/${name}`)
    if (!file) return missing(404, 'Not uploaded yet')
    return new Response(file.body, {
        headers: {
            'Cache-Control': 'public, max-age=31536000, immutable, no-transform',
            'Content-Length': String(file.size),
            'Content-Type': 'application/octet-stream',
            ETag: file.httpEtag,
        },
    })
}

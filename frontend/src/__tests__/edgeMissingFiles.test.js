import { describe, expect, it } from 'vitest'
import { onRequest } from '../../functions/[[path]].js'

const page = () => new Response('<!DOCTYPE html><title>AdultEdu</title>', { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=14400' } })
const ask = (path, answer) => onRequest({ request: new Request(`https://adult-edu.org${path}`), next: async () => answer })

describe('missing files at the edge', () => {
    it.each(['/assets/Signup-abc123.js', '/assets/index-abc123.css', '/icons/none.png', '/sw.js'])('answers 404 and is never stored: %s', async (path) => {
        const response = await ask(path, page())
        expect(response.status).toBe(404)
        expect(response.headers.get('cache-control')).toBe('no-store')
        expect(await response.text()).toBe('Not found')
    })

    it('leaves real files and HTML files alone', async () => {
        const script = new Response('export {}', { headers: { 'content-type': 'application/javascript' } })
        expect(await ask('/assets/index-abc123.js', script)).toBe(script)
        const html = page()
        expect(await ask('/check.html', html)).toBe(html)
    })

    it('lets browsers keep Python for good, but never a missing part of it', async () => {
        const file = () => new Response('wasm', { headers: { 'content-type': 'application/wasm', 'cache-control': 'public, max-age=0' } })
        expect((await ask('/python/1.2.3/pyodide.asm.wasm', file())).headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
        const missing = await ask('/python/1.2.3/pyodide.asm.wasm', page())
        expect([missing.status, missing.headers.get('cache-control')]).toEqual([404, 'no-store'])
    })
})

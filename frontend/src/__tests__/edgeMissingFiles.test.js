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
})

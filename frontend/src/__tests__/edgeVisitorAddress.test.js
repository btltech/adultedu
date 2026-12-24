import { afterEach, expect, it, vi } from 'vitest'
import { onRequest } from '../../functions/api/v1/[[path]].js'

afterEach(() => vi.unstubAllGlobals())

it('tells the server whose request it is, and never trusts a value the visitor sent', async () => {
    const fetched = vi.fn(async () => new Response('ok'))
    vi.stubGlobal('fetch', fetched)
    const send = (headers) => onRequest({
        request: new Request('https://adult-edu.org/api/v1/health', { headers }), env: { API_ORIGIN: 'https://api.example' },
    })
    await send({ 'cf-connecting-ip': '203.0.113.5', 'x-adultedu-client-ip': '1.1.1.1' })
    await send({ 'x-adultedu-client-ip': '1.1.1.1' })
    const sent = fetched.mock.calls.map(([request]) => request)
    expect(sent[0].url).toBe('https://api.example/api/v1/health')
    expect(sent.map((request) => request.headers.get('x-adultedu-client-ip'))).toEqual(['203.0.113.5', null])
})

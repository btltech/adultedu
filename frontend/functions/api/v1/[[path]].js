export async function onRequest({ request, env }) {
    const apiOrigin = env.API_ORIGIN
    if (!apiOrigin) {
        return new Response('Missing API_ORIGIN', { status: 500 })
    }

    const incomingUrl = new URL(request.url)
    const targetUrl = new URL(`${incomingUrl.pathname}${incomingUrl.search}`, apiOrigin)

    const forwarded = new Request(targetUrl, request)
    // The server sees only Cloudflare's address, which many visitors share. Tell
    // it whose request this is, and never pass on a value the visitor sent.
    forwarded.headers.delete('x-adultedu-client-ip')
    const visitor = request.headers.get('cf-connecting-ip')
    if (visitor) forwarded.headers.set('x-adultedu-client-ip', visitor)

    return fetch(forwarded)
}


// Part of the service worker. After an update, reloads any open page still running the old site.
// New pages answer with their script's address, or 'busy' in the middle of a test: those
// reload themselves afterwards. Old ones give no answer.
const askVersion = (client, newest) => new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = (event) => resolve(event.data)
    setTimeout(() => resolve(null), 3000)
    client.postMessage({ type: 'which-version', newest }, [port2])
})

async function refreshOldPages() {
    const page = await (await fetch('/', { cache: 'no-store' })).text()
    const newest = page.match(/assets\/index-[\w-]+\.js/)?.[0]
    if (!newest) return
    for (const client of await self.clients.matchAll({ type: 'window' })) {
        const version = await askVersion(client, newest)
        if (version !== 'busy' && !version?.endsWith(newest)) await client.navigate(client.url).catch(() => undefined)
    }
}

// Not waited for: a page cannot load while its service worker is still starting.
self.addEventListener('activate', () => { refreshOldPages().catch(() => undefined) })

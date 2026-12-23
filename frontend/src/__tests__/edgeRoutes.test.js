import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { isKnownSpaRoute } from '../../functions/[[path]].js'

// The edge function answers 404 for any path it does not list, so a page added
// to the app but not to that list opens while still being reported as missing.
describe('edge route list', () => {
    const source = readFileSync('src/App.jsx', 'utf8')
    const paths = [...source.matchAll(/<Route path="([^"*]+)"/g)]
        .map(([, path]) => (path.startsWith('/') ? path : `/admin/${path}`))
        .map((path) => path.replace(/:[a-zA-Z]+/g, 'example'))

    it('knows every page in the app', () => {
        expect(paths.length).toBeGreaterThan(30)
        expect(paths.filter((path) => !isKnownSpaRoute(path))).toEqual([])
    })

    it('still reports unknown pages as missing', () => {
        expect(isKnownSpaRoute('/no-such-page')).toBe(false)
    })
})

import { describe, expect, it } from 'vitest'
import { onRequestGet, onRequestHead } from '../../functions/audio/[[path]].js'
import { pronounce } from '../../scripts/voice/pronounce.mjs'
import { recordingPath } from '../lib/speech/recordingKey'
import { REMADE } from '../lib/speech/remade'

const lesson = { id: 'lesson-1', title: 'Using email', summary: 'Send one', contentBlocks: [{ type: 'paragraph', content: 'Open your inbox.' }, { type: 'code', content: 'x = 1' }] }

describe('recording names', () => {
    it('change when the words change, and only then', async () => {
        const path = await recordingPath(lesson)
        expect(path).toMatch(/^\d+\/lesson-1\/[0-9a-f]{24}\.mp3$/)
        expect(await recordingPath({ ...lesson, durationMinutes: 9, contentBlocks: [lesson.contentBlocks[0], { type: 'code', content: 'x = 2' }] })).toBe(path)
        expect(await recordingPath({ ...lesson, contentBlocks: [{ type: 'paragraph', content: 'Open your outbox.' }] })).not.toBe(path)
    })

    it('change when a lesson is recorded again with the same words', async () => {
        const [, id, file] = (await recordingPath(lesson)).split('/')
        const key = file.replace('.mp3', '')
        REMADE.add(key)
        expect(await recordingPath(lesson)).toBe(`2/${id}/${file}`)
        REMADE.delete(key)
        expect(await recordingPath(lesson)).toBe(`1/${id}/${file}`)
        expect([...REMADE].every((name) => /^[0-9a-f]{24}$/.test(name))).toBe(true)
    })
})

describe('letters for the recorded voice', () => {
    it('says the letter A as a letter and the word "a" as a word', () => {
        expect(pronounce('A W S is big. A cat sat.')).toBe('eigh-W-S is big. A cat sat.')
        expect(pronounce('Read A Christmas Carol with A I')).toBe('Read A Christmas Carol with AI')
        expect(pronounce('part A, P(A) and vitamin A')).toBe('part eigh, P(eigh) and vitamin eigh')
        expect(pronounce('A 6 kilogram bucket')).toBe('A 6 kilogram bucket')
    })

    it('says who owns something when the name is one letter', () => {
        expect(pronounce("driver G's route")).toBe("driver Gee's route")
        expect(pronounce("two C V's and the U K's rules")).toBe("two C-Vee's and the U-Kay's rules")
        expect(pronounce("it is the shop's own")).toBe("it is the shop's own")
        expect(pronounce("the T V's screen and grade B")).toBe("the T-Vee's screen and grade B")
    })
})

describe('serving recordings', () => {
    const name = '1/lesson-1/0123456789abcdef01234567.mp3'
    const bytes = new Uint8Array(100).map((_, i) => i)
    const stored = { size: 100, httpEtag: '"e"' }
    const bucket = {
        head: async (key) => (key === name ? stored : null),
        get: async (key, { range, onlyIf }) => {
            if (key !== name) return null
            if (onlyIf.get('if-none-match') === '"e"') return stored
            const match = /bytes=(\d*)-(\d*)/.exec(range.get('range') || '')
            if (!match) return { ...stored, body: bytes, range: { offset: 0, length: 100 } }
            if (!match[1]) return { ...stored, body: bytes.slice(-match[2]), range: { suffix: Number(match[2]) } }
            const offset = Number(match[1])
            if (offset >= 100) throw new Error('range')
            const length = (match[2] ? Number(match[2]) : 99) - offset + 1
            return { ...stored, body: bytes.slice(offset, offset + length), range: { offset, length } }
        },
    }
    const ask = (path, headers = {}, env = { LESSON_AUDIO: bucket }) => onRequestGet({ env, params: { path: path.split('/') }, request: new Request('https://adult-edu.org/audio/x', { headers }) })

    it('sends a whole recording, or the part a phone asks for', async () => {
        const whole = await ask(name)
        expect([whole.status, whole.headers.get('content-type'), whole.headers.get('content-length')]).toEqual([200, 'audio/mpeg', '100'])
        const first = await ask(name, { Range: 'bytes=0-1' })
        expect([first.status, first.headers.get('content-range'), (await first.arrayBuffer()).byteLength]).toEqual([206, 'bytes 0-1/100', 2])
        expect((await ask(name, { Range: 'bytes=40-' })).headers.get('content-range')).toBe('bytes 40-99/100')
        expect((await ask(name, { Range: 'bytes=-10' })).headers.get('content-range')).toBe('bytes 90-99/100')
        expect((await ask(name, { Range: 'bytes=500-' })).status).toBe(416)
        expect((await ask(name, { 'If-None-Match': '"e"' })).status).toBe(304)
    })

    it('tells the page a recording exists without sending it', async () => {
        const head = await onRequestHead({ env: { LESSON_AUDIO: bucket }, params: { path: name.split('/') }, request: new Request('https://adult-edu.org/audio/x', { method: 'HEAD' }) })
        expect([head.status, head.headers.get('content-length')]).toEqual([200, '100'])
    })

    it('never stores a "not found", and gives out nothing but recordings', async () => {
        const none = await ask('1/lesson-2/0123456789abcdef01234567.mp3')
        expect([none.status, none.headers.get('cache-control')]).toEqual([404, 'no-store'])
        expect((await ask('models/secret.bin')).status).toBe(404)
        expect((await ask(name, {}, {})).status).toBe(503)
    })
})

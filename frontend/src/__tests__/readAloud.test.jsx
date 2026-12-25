import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ListenButton from '../components/ListenButton'
import { getReadAloudState, readAloud, stopReadAloud } from '../lib/speech/readAloud'

const spoken = []

class FakeUtterance {
    constructor(text) { this.text = text }
}

function installSpeechSynthesis({ endImmediately = true } = {}) {
    spoken.length = 0
    window.speechSynthesis = {
        speak: vi.fn((utterance) => {
            spoken.push(utterance.text)
            if (endImmediately) setTimeout(() => utterance.onend?.(), 0)
        }),
        cancel: vi.fn(),
        pause: vi.fn(),
        resume: vi.fn(),
        getVoices: () => [
            { name: 'Compact US', lang: 'en-US' },
            { name: 'Google UK English Female', lang: 'en-GB' },
        ],
    }
    window.SpeechSynthesisUtterance = FakeUtterance
}

const lesson = {
    id: 'lesson-1',
    title: 'Using email',
    summary: 'Send your first email',
    contentBlocks: [
        { type: 'paragraph', content: 'Open your inbox. Then click new.' },
        { type: 'code', content: 'ignored()' },
    ],
}

describe('read aloud (browser voice)', () => {
    beforeEach(() => {
        installSpeechSynthesis()
    })

    afterEach(() => {
        stopReadAloud()
        delete window.speechSynthesis
        delete window.SpeechSynthesisUtterance
    })

    it('reads each sentence with the browser voice when there is no recording', async () => {
        await readAloud(['One.', 'Two.'])
        expect(spoken).toEqual(['One.', 'Two.'])
        expect(getReadAloudState().status).toBe('idle')
    })

    it('stop cancels speech and resets state', async () => {
        installSpeechSynthesis({ endImmediately: false })
        const reading = readAloud(['One.', 'Two.'])
        await Promise.resolve()
        stopReadAloud()
        await reading
        expect(window.speechSynthesis.cancel).toHaveBeenCalled()
        expect(getReadAloudState().status).toBe('idle')
    })
})

describe('ListenButton', () => {
    beforeEach(() => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })))
        installSpeechSynthesis({ endImmediately: false })
    })

    afterEach(() => {
        stopReadAloud()
        delete window.speechSynthesis
        delete window.SpeechSynthesisUtterance
        vi.unstubAllGlobals()
    })

    it('starts reading the lesson, then offers pause and stop', async () => {
        render(<ListenButton lesson={lesson} />)
        fireEvent.click(screen.getByRole('button', { name: /listen to this lesson/i }))

        expect(await screen.findByRole('button', { name: /pause/i })).toBeTruthy()
        expect(screen.getByRole('button', { name: /stop/i })).toBeTruthy()
        expect(spoken[0]).toBe('Using email.')

        await act(async () => { fireEvent.click(screen.getByRole('button', { name: /stop/i })) })
        expect(screen.getByRole('button', { name: /listen to this lesson/i })).toBeTruthy()
    })

    it('renders nothing for a lesson with no readable text', () => {
        const { container } = render(<ListenButton lesson={{ id: 'x', contentBlocks: [{ type: 'code', content: 'x' }] }} />)
        expect(container.firstChild).toBeNull()
    })

    describe('with a recording', () => {
        let player
        class FakeAudio extends EventTarget {
            constructor(src) { super(); this.src = src; this.currentTime = 0; this.duration = 600; player = this }
            play() { if (FakeAudio.broken) { this.dispatchEvent(new Event('error')); return Promise.reject(new Error('no')) } queueMicrotask(() => this.dispatchEvent(new Event('playing'))); return Promise.resolve() }
            pause() { this.dispatchEvent(new Event('pause')) }
            removeAttribute() {}
            load() {}
        }

        beforeEach(() => {
            FakeAudio.broken = false
            vi.stubGlobal('Audio', FakeAudio)
            vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { headers: { 'content-type': 'audio/mpeg', 'content-length': '3000000' } })))
        })
        const press = async (name) => {
            const button = await screen.findByRole('button', { name })
            await act(async () => { fireEvent.click(button) })
        }

        it('plays it, shows its length, and can pause, move and stop', async () => {
            render(<ListenButton lesson={lesson} />)
            await press(/listen to this lesson \(10 min\)/i)
            expect(player.src).toMatch(/^\/audio\/\d+\/lesson-1\/[0-9a-f]{24}\.mp3$/)
            expect(spoken).toEqual([])
            fireEvent.change(screen.getByRole('slider', { name: /place in the recording/i }), { target: { value: '90' } })
            expect(player.currentTime).toBe(90)
            expect(screen.getByText(/1:30 \/ 10:00/)).toBeTruthy()
            await press(/pause/i)
            await press(/resume/i)
            await press(/stop/i)
            expect(await screen.findByRole('button', { name: /listen to this lesson/i })).toBeTruthy()
        })

        it('uses the browser voice if the recording will not start', async () => {
            FakeAudio.broken = true
            render(<ListenButton lesson={lesson} />)
            await press(/10 min/i)
            expect(spoken[0]).toBe('Using email.')
        })

        it('says so if the recording breaks off', async () => {
            render(<ListenButton lesson={lesson} />)
            await press(/10 min/i)
            await act(async () => { player.dispatchEvent(new Event('error')) })
            expect(screen.getByRole('status').textContent).toMatch(/recording stopped/i)
            expect(spoken).toEqual([])
        })
    })
})

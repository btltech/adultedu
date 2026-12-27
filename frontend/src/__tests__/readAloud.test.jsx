import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ListenButton from '../components/ListenButton'
import { playRecording, stopReadAloud } from '../lib/speech/readAloud'

const lesson = {
    id: 'lesson-1',
    title: 'Using email',
    summary: 'Send your first email',
    contentBlocks: [{ type: 'paragraph', content: 'Open your inbox. Then click new.' }],
}

describe('ListenButton', () => {
    let player
    const speak = vi.fn()
    class FakeAudio extends EventTarget {
        constructor(src) { super(); this.src = src; this.currentTime = 0; this.duration = 600; player = this }
        play() { if (FakeAudio.broken) { this.dispatchEvent(new Event('error')); return Promise.reject(new Error('no')) } queueMicrotask(() => this.dispatchEvent(new Event('playing'))); return Promise.resolve() }
        pause() { this.dispatchEvent(new Event('pause')) }
        removeAttribute() {}
        load() {}
    }
    const found = () => new Response(null, { headers: { 'content-type': 'audio/mpeg', 'content-length': '3000000' } })
    const press = async (name) => {
        const button = await screen.findByRole('button', { name })
        await act(async () => { fireEvent.click(button) })
    }

    beforeEach(() => {
        FakeAudio.broken = false
        player = null
        speak.mockClear()
        window.speechSynthesis = { speak, cancel: vi.fn(), getVoices: () => [{ name: 'Robot', lang: 'en-GB' }] }
        vi.stubGlobal('Audio', FakeAudio)
        vi.stubGlobal('fetch', vi.fn(async () => found()))
    })

    afterEach(() => {
        stopReadAloud()
        expect(speak).not.toHaveBeenCalled() // the browser's own voice is never used
        delete window.speechSynthesis
        vi.unstubAllGlobals()
    })

    it('plays the recording, shows its length, and can pause, move and stop', async () => {
        render(<ListenButton lesson={lesson} />)
        await press(/listen to this lesson \(10 min\)/i)
        expect(player.src).toMatch(/^\/audio\/\d+\/lesson-1\/[0-9a-f]{24}\.mp3$/)
        fireEvent.change(screen.getByRole('slider', { name: /place in the recording/i }), { target: { value: '90' } })
        expect(player.currentTime).toBe(90)
        expect(screen.getByText(/1:30 \/ 10:00/)).toBeTruthy()
        await press(/pause/i)
        await press(/resume/i)
        await press(/stop/i)
        expect(await screen.findByRole('button', { name: /listen to this lesson/i })).toBeTruthy()
    })

    describe('answers', () => {
        const play = async (answers) => {
            render(<ListenButton lesson={lesson} />)
            await screen.findByRole('button', { name: /listen to this lesson \(/i })
            await act(async () => playRecording({ src: '/audio/x.mp3', seconds: 400, answers }))
        }
        const reach = (time) => act(async () => { player.currentTime = time; player.dispatchEvent(new Event('timeupdate')) })

        it('jumps over answers that the page is hiding, then carries on', async () => {
            await play([[100, 160]])
            await reach(99)
            expect(player.currentTime).toBe(99)
            await reach(100.2)
            expect(player.currentTime).toBe(160)
            expect(screen.getByText(/we skipped the answers/i)).toBeVisible()
            expect(screen.getByRole('button', { name: /pause/i })).toBeVisible()
        })

        it('stops before hidden answers at the end, even if the learner moves the slider there', async () => {
            await play([[400]])
            await reach(10)
            expect(screen.getByText('0:10 / 6:40')).toBeVisible()
            await reach(450)
            expect(screen.getByText(/we skipped the answers/i)).toBeVisible()
            expect(screen.getByRole('button', { name: /listen to this lesson/i })).toBeVisible()
        })

        it('reads the answers once the learner has shown them', async () => {
            const shown = document.body.appendChild(document.createElement('details'))
            shown.dataset.answers = ''
            shown.open = true
            await play([[400]])
            await reach(450)
            expect(screen.getByText('7:30 / 10:00')).toBeVisible()
            shown.remove()
        })
    })

    it('cannot be pressed until the recording has been found', async () => {
        let answer
        vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => { answer = resolve })))
        render(<ListenButton lesson={lesson} />)
        expect(screen.getByRole('button', { name: /listen/i }).disabled).toBe(true)
        await vi.waitFor(() => expect(answer).toBeTruthy())
        await act(async () => { answer(found()) })
        expect((await screen.findByRole('button', { name: /10 min/i })).disabled).toBe(false)
    })

    it('says listening is coming soon when a lesson has no recording', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })))
        render(<ListenButton lesson={lesson} />)
        expect(await screen.findByText(/listening is coming soon/i)).toBeTruthy()
        expect(screen.queryByRole('button')).toBeNull()
    })

    it('does not say "coming soon" when there is no connection', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))
        render(<ListenButton lesson={lesson} />)
        expect(await screen.findByText(/check your connection/i)).toBeTruthy()
    })

    it('says so if the recording will not start, or breaks off', async () => {
        FakeAudio.broken = true
        render(<ListenButton lesson={lesson} />)
        await press(/10 min/i)
        expect(screen.getByRole('status').textContent).toMatch(/would not play/i)
        FakeAudio.broken = false
        await press(/10 min/i)
        await act(async () => { player.dispatchEvent(new Event('error')) })
        expect(screen.getByRole('status').textContent).toMatch(/recording stopped/i)
    })
})

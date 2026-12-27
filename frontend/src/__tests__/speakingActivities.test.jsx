import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import LessonBlock from '../components/lesson/LessonBlock'
import { withAnswerSections } from '../lib/answerSections'
import { linePath } from '../lib/speech/lineKey'
import { onRequest } from '../../functions/_middleware.js'
import { onRequestGet } from '../../functions/audio/[[path]].js'

const show = (block) => render(<MemoryRouter><LessonBlock block={block} index={3} /></MemoryRouter>)
const speaking = { type: 'speaking_activity', title: 'Your talk', prompt: 'Talk.', timingGuide: '3 to 4 minutes', checklist: ['Clear'] }

let recorders
const microphone = () => { const track = { stop: vi.fn() }; return { track, getTracks: () => [track] } }

class FakeRecorder {
    constructor() { this.state = 'inactive'; this.sound = true; recorders.push(this) }
    start() { this.state = 'recording' }
    stop() {
        this.state = 'inactive'
        if (this.sound) this.ondataavailable?.({ data: new Blob(['sound']) })
        this.onstop?.()
    }
}

beforeEach(() => {
    recorders = []
    vi.stubGlobal('MediaRecorder', FakeRecorder)
    URL.createObjectURL = vi.fn(() => 'blob:one')
    URL.revokeObjectURL = vi.fn()
})
const allow = (getUserMedia) => Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } })

describe('recording', () => {
    it('is allowed by the site’s own security settings, for this site only', async () => {
        const { headers } = await onRequest({ next: async () => new Response('page') })
        expect(headers.get('Permissions-Policy')).toContain('microphone=(self)')
        expect(headers.get('Content-Security-Policy')).toContain("media-src 'self' blob:;")
    })

    it('records, plays back and deletes, and lets the microphone go', async () => {
        const user = userEvent.setup()
        const stream = microphone()
        allow(vi.fn().mockResolvedValue(stream))
        show(speaking)
        await user.click(screen.getByRole('button', { name: 'Record practice' }))
        await user.click(await screen.findByRole('button', { name: 'Stop recording' }))
        expect(stream.track.stop).toHaveBeenCalled()
        expect(screen.getByLabelText('Your recording')).toHaveAttribute('src', 'blob:one')
        await user.click(screen.getByRole('button', { name: 'Delete' }))
        expect(screen.queryByLabelText('Your recording')).toBeNull()
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:one')
    })

    it('turns the microphone off if the learner leaves while the browser is asking', async () => {
        const user = userEvent.setup()
        const stream = microphone()
        let answer
        allow(() => new Promise((resolve) => { answer = resolve }))
        const page = show(speaking)
        await user.click(screen.getByRole('button', { name: 'Record practice' }))
        page.unmount()
        await act(async () => answer(stream))
        expect(stream.track.stop).toHaveBeenCalled()
        expect(recorders).toHaveLength(0)
    })

    it('asks for the microphone once, however often the button is pressed', async () => {
        const getUserMedia = vi.fn(() => new Promise(() => {}))
        allow(getUserMedia)
        show(speaking)
        const button = screen.getByRole('button', { name: 'Record practice' })
        act(() => { button.click(); button.click() })
        expect(getUserMedia).toHaveBeenCalledTimes(1)
        expect(await screen.findByRole('button', { name: /Waiting for your microphone/ })).toBeDisabled()
    })

    it('makes no recording when the learner leaves in the middle', async () => {
        const user = userEvent.setup()
        const stream = microphone()
        allow(vi.fn().mockResolvedValue(stream))
        const page = show(speaking)
        await user.click(screen.getByRole('button', { name: 'Record practice' }))
        await screen.findByRole('button', { name: 'Stop recording' })
        page.unmount()
        expect(stream.track.stop).toHaveBeenCalled()
        expect(URL.createObjectURL).not.toHaveBeenCalled()
    })

    it('says so when nothing was recorded or the microphone is blocked, and can try again', async () => {
        const user = userEvent.setup()
        allow(vi.fn().mockResolvedValueOnce(microphone()).mockRejectedValueOnce(Object.assign(new Error(), { name: 'NotAllowedError' })))
        show(speaking)
        await user.click(screen.getByRole('button', { name: 'Record practice' }))
        const stop = await screen.findByRole('button', { name: 'Stop recording' })
        recorders[0].sound = false
        await user.click(stop)
        expect(screen.getByText(/Nothing was recorded/)).toBeVisible()
        await user.click(screen.getByRole('button', { name: 'Record practice' }))
        expect(await screen.findByText(/blocking the microphone/)).toBeVisible()
        expect(screen.getByRole('button', { name: 'Record practice' })).toBeEnabled()
    })

    it('lets the learner choose the level that they are taking', async () => {
        const user = userEvent.setup()
        show({ ...speaking, timings: [{ name: 'Level 1', guide: '3 to 4 minutes' }, { name: 'Level 2', guide: '4 to 5 minutes' }], timingNote: 'Ask your centre.' })
        await user.click(screen.getByRole('radio', { name: 'Level 2: 4 to 5 minutes' }))
        expect(screen.getByRole('radio', { name: 'Level 2: 4 to 5 minutes' })).toBeChecked()
        expect(screen.getByText('Ask your centre.')).toBeVisible()
    })
})

describe('conversations', () => {
    const block = {
        type: 'conversation_activity', title: 'By the kettle', scene: 'You are making tea.', checklist: ['I asked something back.'], together: ['Try it with a friend.'],
        turns: [
            { lines: [{ who: 'Lily', voice: 'bf_lily', say: 'Hello there.' }], you: 'Say hello.', example: 'Hi, I am Sam.' },
            { lines: [{ who: 'Lily', voice: 'bf_lily', say: 'Bye, then.' }], you: 'Say goodbye.', example: 'See you soon.' },
        ],
    }

    it('keeps the words and the example hidden until asked, then moves on', async () => {
        const user = userEvent.setup()
        show(block)
        expect(screen.queryByText(/Hello there/)).toBeNull()
        expect(screen.queryByText(/I am Sam/)).toBeNull()
        await user.click(screen.getByRole('button', { name: 'Show the words' }))
        expect(screen.getByText(/Hello there/)).toBeVisible()
        await user.click(screen.getByRole('button', { name: 'Show one way to say it' }))
        expect(screen.getByText(/I am Sam/)).toBeVisible()
        await user.click(screen.getByRole('button', { name: 'Next' }))
        expect(screen.getByRole('heading', { name: 'Part 2 of 2' })).toHaveFocus()
        expect(screen.queryByText(/Bye, then/)).toBeNull()
        await user.click(screen.getByRole('button', { name: 'Finish' }))
        expect(screen.getByRole('checkbox', { name: 'I asked something back.' })).toBeVisible()
    })

    it('shows the words when the sound will not play', async () => {
        const user = userEvent.setup()
        vi.stubGlobal('Audio', class { play() { return Promise.reject(new Error('no sound')) } pause() {} })
        show(block)
        await user.click(screen.getByRole('button', { name: 'Hear Lily' }))
        await waitFor(() => expect(screen.getByText(/Hello there/)).toBeVisible())
        expect(screen.getByRole('button', { name: 'Hear Lily' })).toBeEnabled()
    })

    it('names a line after its voice and words, in a form that the site will serve', async () => {
        const path = await linePath({ voice: 'bf_lily', say: 'Hello there.' })
        expect(await linePath({ voice: 'bm_george', say: 'Hello there.' })).not.toBe(path)
        const head = vi.fn().mockResolvedValue(null)
        await onRequestGet({ env: { LESSON_AUDIO: { get: head } }, params: { path: path.split('/') }, request: new Request('https://x.test/') })
        expect(head).toHaveBeenCalledWith(path, expect.anything())
    })
})

describe('answers in lessons', () => {
    const h = (content, type = 'heading') => ({ type, content })
    const p = (content) => ({ type: 'paragraph', content })

    it('gathers the answers, and stops at the next part of the lesson', () => {
        const parts = withAnswerSections([h('Check yourself'), p('1. What?'), h('Worked answers'), h('Part A', 'subheading'), p('1. That.'), { type: 'writing_activity' }, p('More')])
        expect(parts.map((part) => part.index)).toEqual([0, 1, 2, 5, 6])
        expect(parts[2].answers.map((part) => part.index)).toEqual([3, 4])
    })

    it('ends answers under a subheading at the next subheading', () => {
        const parts = withAnswerSections([h('Answers', 'subheading'), p('1. That.'), h('Now you', 'subheading'), p('Try.')])
        expect(parts.map((part) => part.index)).toEqual([0, 2, 3])
    })

    it('leaves teaching about answers alone', () => {
        const blocks = [h('Answering a call'), p('Say hello.'), h('Two honest people, two different answers'), p('Why?'), h('Worked example: a model answer'), p('Look.'), h('Answers')]
        expect(withAnswerSections(blocks).some((part) => part.answers)).toBe(false)
    })
})

describe('where quotations come from', () => {
    it('lists each place with its quotations', () => {
        show({ type: 'quote_sources', items: [['Act 1, Scene 7', ['I have no spur']]], note: 'Editions differ.' })
        const list = screen.getByText('Where to find the quotations').closest('details')
        expect(within(list).getByText('Act 1, Scene 7')).toBeInTheDocument()
        expect(within(list).getByText('“I have no spur”')).toBeInTheDocument()
    })
})

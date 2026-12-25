import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ api: vi.fn() }))
vi.mock('../lib/api', () => ({ api: mocks.api, getUserMessage: (_error, fallback) => fallback }))
vi.mock('../lib/usage', () => ({ createPracticeCounter: () => vi.fn() }))
vi.mock('../components/QuestionReportButton', () => ({ default: () => null }))

import MockExam from '../pages/MockExam'
import MockExams from '../pages/MockExams'

const listed = {
    id: 'two-part', track: 'functional-skills-maths', subject: 'Functional Skills Maths', title: 'Level 1', kind: 'exam', halfLength: true,
    passNote: 'The pass mark changes.', realPaper: 'Real.', notTested: 'Working.', haveReady: 'A pen.', choose: null,
    sections: [{ title: 'Section 1: no calculator', minutes: 10, questions: 1, calculator: false }, { title: 'Section 2: calculator allowed', minutes: 20, questions: 2, calculator: true }],
}
const question = (n, extra) => ({ id: `q${n}`, prompt: `Prompt ${n}`, options: ['one', 'two', 'three', 'four'], topic: { id: `t${n}`, title: `Topic ${n}` }, texts: null, skill: null, ...extra })
const paper = {
    ...listed,
    sections: [{ ...listed.sections[0], texts: [], questions: [question(1)] }, { ...listed.sections[1], texts: [], questions: [question(2), question(3)] }],
}
const reading = {
    ...listed, id: 'reading', track: 'functional-skills-english', halfLength: false,
    sections: [{
        title: null, minutes: 60, calculator: null, texts: [{ n: 1, title: 'A letter', kind: 'Letter', body: '## Opening\nDear Sam\n\n- one point' }, { n: 2, title: 'A reply', kind: 'Email', body: 'Hello' }],
        questions: [question(1, { texts: [1], skill: 'main point' }), question(2, { texts: [1], skill: 'tone' }), question(3, { texts: [2], skill: 'tone' })],
    }],
}
const chooser = { ...listed, id: 'chooser', halfLength: false, choose: { label: 'Which topics?', min: 1, max: 2, options: ['a', 'b', 'c'].map((id) => ({ id, title: `Topic ${id}` })) } }

const open = (id) => render(<MemoryRouter initialEntries={[`/mock-exams/${id}`]}><Routes><Route path="/mock-exams/:id" element={<MockExam />} /></Routes></MemoryRouter>)
const press = (name) => fireEvent.click(screen.getByRole('button', { name }))
const calls = (part) => mocks.api.mock.calls.filter(([path]) => path.includes(part))

describe('Timed mock exams', () => {
    let markFails
    let storage
    beforeEach(() => {
        vi.clearAllMocks()
        const kept = new Map()
        storage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key), get length() { return kept.size } }
        vi.stubGlobal('localStorage', storage)
        window.scrollTo = vi.fn()
        markFails = false
        mocks.api.mockImplementation(async (path) => {
            if (path === '/public/mocks') return { mocks: [listed, { ...reading, sections: [{ title: null, minutes: 60, questions: 3, calculator: null }] }, chooser] }
            if (path.endsWith('/mark')) {
                if (markFails) throw new Error('offline')
                return { results: Object.fromEntries([1, 2, 3].map((n) => [`q${n}`, { isCorrect: n === 1, correctAnswer: 'one', explanation: `Because ${n}.` }])) }
            }
            return path.includes('/reading') ? reading : paper
        })
    })
    afterEach(() => {
        vi.restoreAllMocks()
        vi.unstubAllGlobals()
    })

    const start = async (id = 'two-part') => {
        const view = open(id)
        fireEvent.click(await screen.findByRole('button', { name: 'Start the mock' }))
        return view
    }

    it('says how long it is and what it leaves out before the clock starts', async () => {
        open('two-part')
        expect(await screen.findByText('Working.')).toBeInTheDocument()
        expect(screen.getByRole('radio', { name: /Full length/ })).toBeInTheDocument()
        fireEvent.change(screen.getByRole('combobox'), { target: { value: '50' } })
        fireEvent.click(screen.getByRole('radio', { name: /Full length/ }))
        expect(screen.getByText(/3 questions, 45 minutes/)).toBeInTheDocument()
        expect(screen.queryByRole('timer')).toBeNull()
    })

    it('stops the clock between sections, cannot go back, and marks both at the end', async () => {
        await start()
        await screen.findByText('Prompt 1')
        fireEvent.click(screen.getByRole('button', { name: /one/ }))
        press('Finish section')
        expect(screen.getByText('Section finished')).toBeInTheDocument()
        expect(screen.queryByRole('timer')).toBeNull()
        expect(calls('/mark')).toHaveLength(0)
        press('Start the next section')
        expect(screen.getByText('Prompt 2')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Previous question' })).toBeDisabled()
        press('Next question')
        press('Finish mock')
        expect(screen.getByText(/2 questions have no answer yet/)).toBeInTheDocument()
        press('Finish anyway')
        expect(await screen.findByText('1 out of 3 right')).toBeInTheDocument()
        expect(calls('/mark')[0][1].body.answers).toEqual([{ questionId: 'q1', answer: '0' }, { questionId: 'q2', answer: null }, { questionId: 'q3', answer: null }])
        expect(screen.getByText('The pass mark changes.')).toBeInTheDocument()
        expect(screen.getByText('Because 1.')).toBeInTheDocument()
        expect(storage.length).toBe(0)
    })

    it('shows no answer, and no topic that could be a hint, before the end', async () => {
        await start()
        await screen.findByText('Prompt 1')
        fireEvent.click(screen.getByRole('button', { name: /one/ }))
        expect(screen.queryByText(/Because/)).toBeNull()
        expect(screen.queryByText('Topic 1')).toBeNull()
    })

    it('keeps the answers and the running clock if the page closes', async () => {
        const view = await start()
        await screen.findByText('Prompt 1')
        fireEvent.click(screen.getByRole('button', { name: /two/ }))
        view.unmount()
        const now = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 2 * 60 * 1000)
        open('two-part')
        fireEvent.click(await screen.findByRole('button', { name: 'Carry on' }))
        expect(screen.getByRole('button', { name: /two/ })).toHaveAttribute('aria-pressed', 'true')
        expect(within(screen.getByRole('timer')).getByText('8 minutes left')).toBeInTheDocument()
        now.mockRestore()
    })

    it('ends the section when time runs out, and the mock after the last one', async () => {
        await start()
        await screen.findByText('Prompt 1')
        const real = Date.now()
        const now = vi.spyOn(Date, 'now').mockReturnValue(real + 11 * 60 * 1000)
        expect(await screen.findByText('Time is up for that section', {}, { timeout: 3000 })).toBeInTheDocument()
        press('Start the next section')
        now.mockReturnValue(real + 32 * 60 * 1000)
        expect(await screen.findByText(/Time ran out/, {}, { timeout: 3000 })).toBeInTheDocument()
        expect(calls('/mark')).toHaveLength(1)
        now.mockRestore()
    })

    it('keeps the answers when marking fails, so it can be tried again', async () => {
        markFails = true
        await start('reading')
        await screen.findByText('Dear Sam')
        press('Finish mock now')
        press('Finish anyway')
        await waitFor(() => expect(calls('/mark')).toHaveLength(1))
        expect(storage.length).toBe(1)
        markFails = false
        await waitFor(() => expect(screen.getByRole('button', { name: 'Finish mock now' })).toBeInTheDocument())
        press('Finish mock now')
        press('Finish anyway')
        expect(await screen.findByText('1 out of 3 right')).toBeInTheDocument()
    })

    it('opens a reading paper on its text, and again when the text changes', async () => {
        await start('reading')
        expect(await screen.findByRole('heading', { name: 'Opening' })).toBeInTheDocument()
        expect(screen.getByRole('listitem')).toHaveTextContent('one point')
        press('Go to the question')
        expect(screen.getByText('Prompt 1')).toBeInTheDocument()
        press('Next question')
        expect(screen.getByText('Prompt 2')).toBeInTheDocument()
        press('Next question')
        expect(screen.getByText('A reply')).toBeInTheDocument()
        expect(screen.queryByText('Prompt 3')).toBeNull()
    })

    it('asks what the learner is studying when the exam has a choice', async () => {
        open('chooser')
        expect(await screen.findByRole('button', { name: 'Start the mock' })).toBeDisabled()
        fireEvent.click(screen.getByRole('checkbox', { name: 'Topic a' }))
        fireEvent.click(screen.getByRole('checkbox', { name: 'Topic c' }))
        expect(screen.getByRole('checkbox', { name: 'Topic b' })).toBeDisabled()
        press('Start the mock')
        await waitFor(() => expect(calls('/public/mocks/chooser')[0][0]).toContain('choose=a%2Cc'))
    })

    it('lists the mocks, or only those for one course', async () => {
        const list = (path) => render(<MemoryRouter initialEntries={[path]}><MockExams /></MemoryRouter>)
        const view = list('/mock-exams')
        expect(await screen.findAllByRole('listitem')).not.toHaveLength(0)
        expect(screen.getAllByRole('link', { name: /Level 1/ })).toHaveLength(3)
        view.unmount()
        list('/mock-exams?course=functional-skills-english')
        expect(await screen.findByRole('link', { name: 'See every subject' })).toBeInTheDocument()
        expect(screen.getAllByRole('link', { name: /Level 1/ })).toHaveLength(1)
    })

    it('warns before a new mock replaces a different one under way', async () => {
        const view = await start()
        await screen.findByText('Prompt 1')
        view.unmount()
        open('chooser')
        expect(await screen.findByText(/You have another mock under way/)).toHaveTextContent('Functional Skills Maths: Level 1')
        expect(screen.getByRole('link', { name: 'Go back to it' })).toHaveAttribute('href', '/mock-exams/two-part')
        expect(screen.queryByRole('button', { name: 'Carry on' })).toBeNull()
    })

    it('ignores the number keys while the text covers the question', async () => {
        await start('reading')
        await screen.findByText('Dear Sam')
        fireEvent.keyDown(window, { key: '2' })
        press('Go to the question')
        expect(screen.getByRole('button', { name: /two/ })).toHaveAttribute('aria-pressed', 'false')
        fireEvent.keyDown(window, { key: '2' })
        expect(screen.getByRole('button', { name: /two/ })).toHaveAttribute('aria-pressed', 'true')
    })

    it('leaves a withdrawn question out of the score', async () => {
        const normal = mocks.api.getMockImplementation()
        mocks.api.mockImplementation(async (path, options) => {
            const response = await normal(path, options)
            if (path.endsWith('/mark')) delete response.results.q3
            return response
        })
        await start('reading')
        await screen.findByText('Dear Sam')
        press('Finish section now'.replace('section', 'mock'))
        press('Finish anyway')
        expect(await screen.findByText('1 out of 2 right')).toBeInTheDocument()
        expect(screen.getByText(/1 question was withdrawn/)).toBeInTheDocument()
        expect(screen.getByText('tone').parentElement).toHaveTextContent('0 of 1')
    })
})

import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ api: vi.fn(), attempts: [], save: vi.fn() }))
vi.mock('../lib/api', () => ({ api: mocks.api }))
vi.mock('../lib/usage', () => ({ createPracticeCounter: () => vi.fn() }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ isAuthenticated: false, loading: false }) }))
vi.mock('../components/QuestionReportButton', () => ({ default: () => null }))
vi.mock('../components/gamification/XPAnimation', () => ({ default: () => null }))
vi.mock('../lib/learnerProgress', () => ({
    localLearnerProgressStore: { getQuizAttempts: async () => mocks.attempts, saveQuizAttempt: mocks.save },
    syncLocalProgressToCloud: async () => {},
}))

import Practice from '../pages/Practice'

const question = { id: 'q1', type: 'mcq', prompt: 'How long is the fence?', options: ['50 m', '35 m', '60 m'], typed: { before: '', after: 'm' }, ukLevel: 'L2' }
const open = () => render(<MemoryRouter initialEntries={['/practice/t1']}><Routes><Route path="/practice/:topicId" element={<Practice />} /></Routes></MemoryRouter>)
const sent = () => mocks.api.mock.calls.filter(([path]) => path === '/practice/submit').map(([, { body }]) => body.answer)
let reply

describe('Typed answers in practice', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mocks.attempts = []
        reply = { isCorrect: true, correctAnswer: '50 m', explanation: 'Use Pythagoras.' }
        mocks.api.mockImplementation(async (path) => (path === '/practice/submit' ? reply
            : { topic: { title: 'Topic' }, track: { id: 'tr', slug: 'tr', title: 'Course' }, available: 1, setCount: 1, questions: [question] }))
    })

    it('starts with a box, not the choices, and checks what was typed', async () => {
        open()
        const box = await screen.findByLabelText('Type your answer')
        expect(screen.queryByRole('button', { name: /50 m/ })).toBeNull()
        fireEvent.change(box, { target: { value: ' 50 ' } })
        fireEvent.submit(box.closest('form'))
        expect(await screen.findByText('Use Pythagoras.')).toBeInTheDocument()
        expect(sent()).toEqual(['typed:50'])
        expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ answer: 'typed:50', isCorrect: true }))
    })

    it('shows a hint without counting the try, then lets the learner fix it', async () => {
        reply = { retry: true, isCorrect: false, message: 'Round your answer.' }
        open()
        const box = await screen.findByLabelText('Type your answer')
        fireEvent.change(box, { target: { value: '49.96' } })
        fireEvent.submit(box.closest('form'))
        expect(await screen.findByText(/Round your answer/)).toBeInTheDocument()
        expect(mocks.save).not.toHaveBeenCalled()
        expect(box).toBeEnabled()
        reply = { isCorrect: false, correctAnswer: '50 m', explanation: 'Use Pythagoras.' }
        fireEvent.change(box, { target: { value: '49' } })
        expect(screen.queryByText(/Round your answer/)).toBeNull()
        await waitFor(() => expect(screen.getByRole('button', { name: 'Check Answer' })).toBeEnabled())
        fireEvent.submit(box.closest('form'))
        expect(await screen.findByText('50 m')).toBeInTheDocument()
        expect(mocks.save).toHaveBeenCalledTimes(1)
    })

    it('offers the choices to anyone who is stuck', async () => {
        open()
        fireEvent.click(await screen.findByRole('button', { name: 'Stuck? Show the choices' }))
        fireEvent.click(screen.getByRole('button', { name: /50 m/ }))
        fireEvent.click(screen.getByRole('button', { name: /Check Answer/ }))
        await waitFor(() => expect(sent()).toEqual(['0']))
    })

    it('adds a minus sign and a fraction line from the extra keys', async () => {
        open()
        const box = await screen.findByLabelText('Type your answer')
        fireEvent.click(screen.getByRole('button', { name: 'Type a minus sign' }))
        fireEvent.change(box, { target: { value: `${box.value}3` } })
        box.setSelectionRange(2, 2)
        fireEvent.click(screen.getByRole('button', { name: 'Type a fraction line' }))
        expect(box).toHaveValue('−3/')
    })

    it.each([['typed:12', 'Your answer', '12'], ['1', null, null]])('brings back an earlier answer (%s)', async (answer, label, value) => {
        mocks.attempts = [{ id: 'a1', questionId: 'q1', answer, isCorrect: false, correctAnswer: '50 m', explanation: 'Old result' }]
        mocks.api.mockImplementation(async () => ({ topic: { title: 'Topic' }, track: { id: 'tr', slug: 'tr', title: 'Course' }, available: 2, setCount: 1, order: ['q1', 'q2'], questions: [question, { ...question, id: 'q2' }] }))
        open()
        fireEvent.click(await screen.findByRole('button', { name: 'Open question 1' }))
        if (label) expect(screen.getByLabelText(label)).toHaveValue(value)
        else expect(screen.getByRole('button', { name: /35 m/ })).toHaveAttribute('aria-pressed', 'true')
    })

    it('sends the working and shows the marks for each step', async () => {
        mocks.api.mockImplementation(async (path) => (path === '/practice/submit' ? reply
            : { topic: { title: 'Topic' }, track: { id: 'tr', slug: 'tr', title: 'Course' }, available: 1, setCount: 1, questions: [{ ...question, typed: { ...question.typed, marks: 3 } }] }))
        reply = {
            isCorrect: false, correctAnswer: '50 m', explanation: 'Use Pythagoras.',
            marks: { got: 1, outOf: 3, shown: true, steps: [{ show: '30² = 900', seen: true }, { show: '40² = 1600', seen: false }], slips: [{ sum: '40 × 40', is: 1600, not: 160 }] },
        }
        open()
        fireEvent.change(await screen.findByLabelText('Your working'), { target: { value: '30 x 30 = 900 ' } })
        const box = screen.getByLabelText('Type your answer')
        fireEvent.change(box, { target: { value: '49' } })
        fireEvent.submit(box.closest('form'))
        expect(await screen.findByText('1 out of 3 marks')).toBeInTheDocument()
        expect(screen.getByText(/40 × 40 is 1600, not 160/)).toBeInTheDocument()
        expect(screen.getByLabelText('Your working')).toBeDisabled()
        expect(mocks.api.mock.calls.find(([path]) => path === '/practice/submit')[1].body.working).toBe('30 x 30 = 900')
    })

    it('names each step of the method and offers keys for algebra', async () => {
        const typed = { before: '', after: '', algebra: true, method: true, marks: 3 }
        mocks.api.mockImplementation(async (path) => (path === '/practice/submit' ? reply
            : { topic: { title: 'Topic' }, track: { id: 'tr', slug: 'tr', title: 'Course' }, available: 1, setCount: 1, questions: [{ ...question, prompt: 'Find the gradient.', typed }] }))
        reply = {
            isCorrect: true, correctAnswer: '3x² − 4', explanation: 'Differentiate.',
            marks: { got: 2, outOf: 3, shown: true, method: true, slips: [], steps: [{ show: 'dy/dx = 3x²', why: 'Differentiate', mark: 'M', seen: true }, { show: '12 − 4', why: 'Put in x', mark: 'A', seen: false }] },
        }
        open()
        const working = await screen.findByLabelText('Your working')
        expect(screen.getByText(/1 for the answer and 2 for your method/)).toBeInTheDocument()
        fireEvent.change(working, { target: { value: '3x' } })
        working.setSelectionRange(2, 2)
        fireEvent.click(screen.getAllByRole('button', { name: 'Type a power sign' }).at(0))
        expect(working).toHaveValue('3x^')
        const box = screen.getByLabelText('Type your answer')
        fireEvent.change(box, { target: { value: '3x^2 - 4' } })
        fireEvent.submit(box.closest('form'))
        expect(await screen.findByText('2 out of 3 marks')).toBeInTheDocument()
        expect(screen.getByText('Differentiate (method)')).toBeInTheDocument()
        expect(screen.getByText('Put in x (accuracy)')).toBeInTheDocument()
        expect(screen.getByText(/Some of the method is not in your working/)).toBeInTheDocument()
    })

    it('has no box for working when a question has no marks for it', async () => {
        open()
        await screen.findByLabelText('Type your answer')
        expect(screen.queryByLabelText(/working/i)).toBeNull()
    })
})

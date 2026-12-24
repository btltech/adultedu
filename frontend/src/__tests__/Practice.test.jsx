import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ api: vi.fn(), attempts: [], auth: { isAuthenticated: false, loading: false } }))
vi.mock('../lib/api', () => ({ api: mocks.api }))
vi.mock('../lib/usage', () => ({ createPracticeCounter: () => vi.fn() }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => mocks.auth }))
vi.mock('../components/QuestionReportButton', () => ({ default: () => null }))
vi.mock('../components/gamification/XPAnimation', () => ({ default: () => null }))
vi.mock('../lib/learnerProgress', () => ({
    localLearnerProgressStore: { getQuizAttempts: async () => mocks.attempts, saveQuizAttempt: vi.fn() },
    syncLocalProgressToCloud: async () => {},
}))

import Practice from '../pages/Practice'

const SETS = 2
const setOf = (set) => ({
    topic: { title: 'Topic' }, track: { id: 'tr', slug: 'tr', title: 'Course' }, available: 20, setCount: SETS,
    questions: Array.from({ length: 10 }, (_, n) => ({ id: `s${set}q${n}`, type: 'mcq', prompt: `Set ${set} question ${n}`, options: ['Red', 'Blue'] })),
})
const attempt = (questionId, isCorrect = true) => ({ id: `a-${questionId}`, questionId, answer: '0', isCorrect, correctAnswer: isCorrect ? 0 : 1, explanation: 'Old result' })
const open = () => render(<MemoryRouter initialEntries={['/practice/t1']}><Routes><Route path="/practice/:topicId" element={<Practice />} /></Routes></MemoryRouter>)
const loads = () => mocks.api.mock.calls.map(([path]) => path).filter((path) => path.startsWith('/practice/t1'))

describe('Practice page', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mocks.attempts = []
        mocks.auth = { isAuthenticated: false, loading: false }
        mocks.api.mockImplementation(async (path) => (path === '/practice/submit'
            ? { isCorrect: true, correctAnswer: 0, explanation: 'New result' }
            : setOf(Number(new URLSearchParams(path.split('?')[1]).get('set') || 0))))
    })

    it('moves a guest on to questions they have not seen', async () => {
        mocks.attempts = setOf(0).questions.map(({ id }) => attempt(id))
        open()
        expect(await screen.findByText('Set 1 question 0')).toBeInTheDocument()
    })

    it('brings back an unfinished guest set, at the first open question', async () => {
        mocks.attempts = [attempt('s0q0')]
        open()
        expect(await screen.findByText('Set 0 question 1')).toBeInTheDocument()
    })

    it('starts again with a clean set once a guest has answered everything', async () => {
        mocks.attempts = [0, 1].flatMap((set) => setOf(set).questions.map(({ id }) => attempt(id)))
        open()
        expect(await screen.findByText('Set 0 question 0')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /Check Answer/ })).toBeInTheDocument()
    })

    it('lets a signed-in learner answer a missed question again', async () => {
        mocks.auth = { isAuthenticated: true, loading: false }
        mocks.attempts = [attempt('s0q0', false)]
        open()
        await screen.findByText('Set 0 question 0')
        fireEvent.click(screen.getByRole('button', { name: /Red/ }))
        fireEvent.click(screen.getByRole('button', { name: /Check Answer/ }))
        expect(await screen.findByText('New result')).toBeInTheDocument()
    })

    it('waits for the sign-in check before choosing questions', async () => {
        mocks.auth = { isAuthenticated: false, loading: true }
        open()
        expect(loads()).toEqual([])
    })

    it('offers the missed ones again, and the next set, when a set is finished', async () => {
        const [first, ...rest] = setOf(0).questions
        mocks.attempts = [attempt(first.id, false), ...rest.slice(0, 8).map(({ id }) => attempt(id))]
        open()
        await screen.findByText('Set 0 question 9')
        fireEvent.click(screen.getByRole('button', { name: /Red/ }))
        fireEvent.click(screen.getByRole('button', { name: /Check Answer/ }))
        fireEvent.click(await screen.findByRole('button', { name: /Retry 1 missed/ }))
        expect(await screen.findByText('Set 0 question 0')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /Red/ })).toHaveAttribute('aria-pressed', 'false')
        fireEvent.click(screen.getByRole('button', { name: /Red/ }))
        fireEvent.click(screen.getByRole('button', { name: /Check Answer/ }))
        fireEvent.click(await screen.findByRole('button', { name: /More questions/ }))
        await waitFor(() => expect(screen.getByText('Set 1 question 0')).toBeInTheDocument())
    })
})

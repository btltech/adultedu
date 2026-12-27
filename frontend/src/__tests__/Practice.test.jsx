import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ api: vi.fn(), attempts: [], auth: { isAuthenticated: false, loading: false }, slow: false }))
vi.mock('../lib/api', () => ({ api: mocks.api }))
vi.mock('../lib/usage', () => ({ createPracticeCounter: () => vi.fn() }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => mocks.auth }))
vi.mock('../components/QuestionReportButton', () => ({
    default: () => {
        // Stands in for a busy computer, where React pauses between drawing the
        // question and running its effects.
        const end = performance.now() + (mocks.slow ? 25 : 0)
        while (performance.now() < end);
        return null
    },
}))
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
        mocks.slow = false
        mocks.auth = { isAuthenticated: false, loading: false }
        mocks.api.mockImplementation(async (path) => (path === '/practice/submit'
            ? { isCorrect: true, correctAnswer: 0, explanation: 'New result' }
            : setOf(Number(new URLSearchParams(path.split('?')[1]).get('set') || 0))))
    })

    afterEach(() => { vi.restoreAllMocks() })

    it('offers one level at a time when a topic has two, and remembers the choice', async () => {
        const saved = new Map()
        vi.stubGlobal('localStorage', { getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value), removeItem: (key) => saved.delete(key) })
        const both = (path) => ({ ...setOf(0), topic: { title: 'Topic', levels: ['L1', 'L2'] }, level: new URLSearchParams(path.split('?')[1]).get('level') })
        mocks.api.mockImplementation(async (path) => both(path))
        const page = open()
        const two = await screen.findByRole('button', { name: 'Level 2' })
        expect(screen.getByRole('button', { name: 'All levels' })).toHaveAttribute('aria-pressed', 'true')
        fireEvent.click(two)
        await waitFor(() => expect(screen.getByRole('button', { name: 'Level 2' })).toHaveAttribute('aria-pressed', 'true'))
        expect(loads().at(-1)).toContain('&level=L2')
        page.unmount()
        open()
        await screen.findByRole('button', { name: 'Level 2' })
        expect(loads().at(-1)).toContain('&level=L2')
        fireEvent.click(screen.getByRole('button', { name: 'All levels' }))
        await waitFor(() => expect(loads().at(-1)).not.toContain('level='))
        expect(saved.size).toBe(0)
        vi.unstubAllGlobals()
    })

    it('takes two answers when a question asks for two', async () => {
        const two = { id: 'two', type: 'multi_select', pick: 2, prompt: 'Which TWO?', options: ['Red', 'Blue', 'Green', 'Pink'] }
        mocks.api.mockImplementation(async (path) => (path === '/practice/submit' ? { isCorrect: true, correctAnswer: ['Red', 'Green'], explanation: 'Those two.' } : { ...setOf(0), questions: [two] }))
        open()
        fireEvent.click(await screen.findByRole('button', { name: /Red/ }))
        const check = screen.getByRole('button', { name: /Check|Submit/ })
        expect(check).toBeDisabled()
        fireEvent.click(screen.getByRole('button', { name: /Green/ }))
        fireEvent.click(check)
        expect(await screen.findByText('Those two.')).toBeInTheDocument()
        expect(mocks.api.mock.calls.find(([path]) => path === '/practice/submit')[1].body).toMatchObject({ questionId: 'two', answer: '0,2' })
    })

    it('brings the prompt back into view when jumping, advancing or going back', async () => {
        open()
        const group = await screen.findByRole('group', { name: 'Question 1 of 10' })
        group.scrollIntoView = vi.fn()
        for (const [name, number] of [['Open question 6', 6], ['Next', 7], ['Previous', 6]]) {
            group.scrollIntoView.mockClear()
            fireEvent.click(screen.getByRole('button', { name }))
            await waitFor(() => expect(group.scrollIntoView).toHaveBeenCalledWith({ block: 'start' }))
            expect(group).toHaveFocus()
            expect(group).toHaveAccessibleName(`Question ${number} of 10`)
            expect(screen.getByRole('button', { name: `Open question ${number}` })).toHaveAttribute('aria-current', 'step')
        }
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

    it('keeps an answer chosen the moment the question appears', async () => {
        mocks.slow = true
        // The test browser remembers the last click from earlier tests, and
        // React then runs effects at once, which would hide the fault.
        vi.spyOn(window, 'event', 'get').mockReturnValue(undefined)
        const chosen = new Promise((resolve) => {
            const observer = new MutationObserver(() => {
                const red = screen.queryByRole('button', { name: /Red/ })
                if (!red) return
                observer.disconnect()
                red.click()
                resolve()
            })
            observer.observe(document.body, { childList: true, subtree: true })
        })
        open()
        await chosen
        // Let everything that follows the first drawing finish.
        await act(() => new Promise((resolve) => { setTimeout(resolve, 50) }))
        expect(screen.getByRole('button', { name: /Red/ })).toHaveAttribute('aria-pressed', 'true')
    })

    it('keeps a typed answer when the question has no options', async () => {
        const set = setOf(0)
        const questions = set.questions.map((question) => ({ ...question, type: 'short_answer', options: null }))
        mocks.api.mockResolvedValue({ ...set, questions })
        open()
        await screen.findByText('Set 0 question 0')
        fireEvent.change(screen.getByRole('textbox'), { target: { value: '42' } })
        expect(screen.getByRole('textbox')).toHaveValue('42')
    })

    it('shows the earlier answer to a question that is already done', async () => {
        mocks.attempts = [attempt('s0q0')]
        open()
        await screen.findByText('Set 0 question 1')
        fireEvent.click(screen.getByRole('button', { name: /Previous/ }))
        expect(await screen.findByText('Old result')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /Red/ })).toHaveAttribute('aria-pressed', 'true')
        fireEvent.click(screen.getByRole('button', { name: /Next/ }))
        expect(screen.getByRole('button', { name: /Red/ })).toHaveAttribute('aria-pressed', 'false')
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

    it('does not count answers to replaced questions when choosing a set', async () => {
        const order = [0, 1].flatMap((set) => setOf(set).questions.map(({ id }) => id))
        mocks.api.mockImplementation(async (path) => ({ ...setOf(Number(new URLSearchParams(path.split('?')[1]).get('set') || 0)), order }))
        mocks.attempts = [attempt('s0q0'), ...Array.from({ length: 12 }, (_, n) => attempt(`gone${n}`))]
        open()
        expect(await screen.findByText('Set 0 question 1')).toBeInTheDocument()
    })
})

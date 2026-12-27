import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ api: vi.fn() }))
vi.mock('../lib/api', () => ({ api: mocks.api, getUserMessage: (_error, fallback) => fallback }))
vi.mock('../lib/usage', () => ({ createPracticeCounter: () => vi.fn() }))
vi.mock('../components/QuestionReportButton', () => ({ default: () => null }))

import LifeInUkTest from '../pages/LifeInUkTest'

const questions = [1, 2].map((n) => ({
    id: `q${n}`, prompt: `Prompt ${n}`, options: ['A one', 'B two', 'C three', 'D four'], topic: { id: `t${n}`, title: `Topic ${n}` },
}))
const mark = (isCorrect) => ({ isCorrect, correctAnswer: 1, explanation: 'Because it is.' })
const open = () => render(<MemoryRouter><LifeInUkTest /></MemoryRouter>)
const press = (name) => fireEvent.click(screen.getByRole('button', { name }))
const start = async (mode) => {
    open()
    fireEvent.click(screen.getByRole('radio', { name: new RegExp(`^${mode}`) }))
    press('Start the test')
    await screen.findByText('Prompt 1')
}

describe('Life in the UK mock test', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        window.scrollTo = vi.fn()
        mocks.api.mockImplementation(async (path) => {
            if (path.endsWith('/mark')) return { results: { q1: mark(true), q2: mark(false) } }
            if (path.endsWith('/submit')) return mark(true)
            return { questions, passMark: 1 }
        })
    })
    afterEach(() => vi.restoreAllMocks())

    it('asks for nothing and starts no clock until Start is pressed', () => {
        open()
        expect(mocks.api).not.toHaveBeenCalled()
        expect(screen.queryByRole('timer')).toBeNull()
    })

    it('keeps exam answers changeable and shows nothing until the end', async () => {
        await start('Exam')
        fireEvent.click(screen.getByRole('button', { name: /A one/ }))
        fireEvent.click(screen.getByRole('button', { name: /B two/ }))
        expect(screen.queryByText('Because it is.')).toBeNull()
        press('Next question')
        await screen.findByText('Prompt 2')
        press('Finish test')
        expect(screen.getByText('1 question has no answer yet.')).toBeInTheDocument()
        press('Finish anyway')
        expect(await screen.findByText('1 out of 2 right. You need 1.')).toBeInTheDocument()
        const [path, options] = mocks.api.mock.calls.at(-1)
        expect(path).toMatch(/\/mark$/)
        expect(options.body.answers).toEqual([{ questionId: 'q1', answer: '1' }, { questionId: 'q2', answer: null }])
        expect(within(screen.getByRole('region', { name: 'Your result' })).getByText('Topic 2')).toBeInTheDocument()
    })

    it('needs both answers when a question has two', async () => {
        const two = { id: 'q3', type: 'multi_select', pick: 2, prompt: 'Prompt 1', options: ['A one', 'B two', 'C three', 'D four'], topic: { id: 't1', title: 'Topic 1' } }
        mocks.api.mockImplementation(async (path) => (path.endsWith('/submit')
            ? { isCorrect: false, correctAnswer: ['A one', 'C three'], explanation: 'Both of those.' }
            : { questions: [two], passMark: 1 }))
        await start('Practice')
        const option = (name) => screen.getByRole('button', { name: new RegExp(name) })
        fireEvent.click(option('A one'))
        expect(screen.getByText('Choose two answers. You have chosen 1.')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Check answer' })).toBeDisabled()
        fireEvent.click(option('B two'))
        fireEvent.click(option('C three'))
        expect(screen.getByText(/You already have two/)).toBeInTheDocument()
        expect(option('C three')).toHaveAttribute('aria-pressed', 'false')
        press('Check answer')
        expect(await screen.findByText('Both of those.')).toBeInTheDocument()
        expect(mocks.api.mock.calls.at(-1)[1].body).toEqual({ questionId: 'q3', answer: '0,1' })
        expect(within(option('A one')).getByText('You got this one')).toBeInTheDocument()
        expect(within(option('B two')).getByText('Your answer')).toBeInTheDocument()
        expect(within(option('C three')).getByText('Correct answer')).toBeInTheDocument()
    })

    it('counts one answer out of two as unfinished in the exam', async () => {
        const two = { ...questions[0], type: 'multi_select', pick: 2 }
        mocks.api.mockImplementation(async () => ({ questions: [two], passMark: 1 }))
        await start('Exam')
        fireEvent.keyDown(window, { key: '1' })
        press('Finish test')
        expect(screen.getByText('1 question has no answer yet.')).toBeInTheDocument()
        fireEvent.keyDown(window, { key: '4' })
        expect(screen.getByRole('button', { name: /D four/ })).toHaveAttribute('aria-pressed', 'true')
    })

    it('shows the answer straight away in practice mode, with no clock', async () => {
        await start('Practice')
        expect(screen.queryByRole('timer')).toBeNull()
        fireEvent.click(screen.getByRole('button', { name: /B two/ }))
        press('Check answer')
        expect(await screen.findByText('Because it is.')).toBeInTheDocument()
    })

    it('marks the test by itself when the time runs out', async () => {
        await start('Exam')
        const now = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 46 * 60 * 1000)
        await waitFor(() => expect(screen.getByText(/Time ran out/)).toBeInTheDocument(), { timeout: 3000 })
        expect(mocks.api.mock.calls.filter(([path]) => path.endsWith('/mark'))).toHaveLength(1)
        now.mockRestore()
    })

    it('does not submit a chosen answer when Enter is pressed on another control', async () => {
        await start('Practice')
        fireEvent.click(screen.getByRole('button', { name: /A one/ }))
        fireEvent.keyDown(screen.getByRole('button', { name: /C three/ }), { key: 'Enter' })
        await act(async () => {})
        expect(mocks.api.mock.calls.some(([path]) => path.endsWith('/submit'))).toBe(false)
        fireEvent.keyDown(screen.getByRole('button', { name: /A one/ }), { key: 'Enter' })
        await waitFor(() => expect(mocks.api.mock.calls.some(([path]) => path.endsWith('/submit'))).toBe(true))
    })
})

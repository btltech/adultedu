import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import LessonBlock from '../components/lesson/LessonBlock'
import DigitalSkills from '../pages/DigitalSkills'
import { SKILL_GROUPS } from '../lib/digitalSkills'
import { checkWriting, readWordGuide } from '../lib/writingChecks'
import { measureSpeech, readTimingGuide, speechNotes } from '../lib/speakingChecks'
import { runCpp } from '../lib/cpp/cppClient'
import { runPython } from '../lib/python/pythonClient'

vi.mock('../lib/python/pythonClient', () => ({ runPython: vi.fn(), stopPython: vi.fn(), canRunPython: () => true }))
vi.mock('../lib/cpp/cppClient', () => ({ runCpp: vi.fn(), stopCpp: vi.fn(), canRunCpp: () => true }))

const show = (block, lessonId) => render(<MemoryRouter><LessonBlock block={block} index={3} lessonId={lessonId} /></MemoryRouter>)

// This test browser has no storage of its own.
beforeEach(() => {
    vi.clearAllMocks()
    const kept = new Map()
    vi.stubGlobal('localStorage', { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)), removeItem: (key) => kept.delete(key) })
    Object.defineProperty(window, 'localStorage', { configurable: true, value: globalThis.localStorage })
})

describe('Python exercises', () => {
    const block = { type: 'code_exercise', title: 'Double it', prompt: 'Return twice the number.', starter: 'def double(n):\n    ...', solution: 'def double(n):\n    return n * 2', hints: ['Use *.'], checks: [{ say: 'double(2) gives 4', expr: 'double(2)', value: '4' }, { say: 'It works for 0', expr: 'double(0)', value: '0' }] }

    it('sends the learner’s code with the checks and explains the first problem', async () => {
        const user = userEvent.setup()
        runPython.mockResolvedValueOnce([{ ok: false, got: 'None' }, { ok: false, got: 'None' }]).mockResolvedValueOnce([{ ok: true }, { ok: true }])
        show(block)
        fireEvent.change(screen.getByLabelText('Your code'), { target: { value: 'def double(n): n * 2' } })
        await user.click(screen.getByRole('button', { name: 'Check my code' }))
        expect(runPython.mock.calls[0][0]).toMatchObject({ code: 'def double(n): n * 2', checks: block.checks })
        const results = await screen.findByRole('status', { name: 'Results of the check' })
        expect(results).toHaveTextContent('0 of 2 checks passed.')
        expect(within(results).getAllByText(/None usually means/)).toHaveLength(1)

        await user.click(screen.getByRole('button', { name: 'Check my code' }))
        await waitFor(() => expect(screen.getByRole('status', { name: 'Results of the check' })).toHaveTextContent('Well done.'))
        expect(screen.getByRole('button', { name: 'Compare with our answer' })).toBeVisible()
    })

    it('gives hints and an answer only when asked', async () => {
        const user = userEvent.setup()
        show(block)
        expect(screen.queryByText('Use *.')).toBeNull()
        await user.click(screen.getByRole('button', { name: 'Give me a hint' }))
        expect(screen.getByText('Use *.')).toBeVisible()
        await user.click(screen.getByRole('button', { name: 'Show an answer' }))
        expect(screen.getByText(/return n \* 2/)).toBeVisible()
    })

    it('checks C++ with the C++ compiler and explains what went wrong', async () => {
        const user = userEvent.setup()
        const checks = [{ say: 'area(3) gives 9', expr: 'area(3)', value: '9' }, { say: 'log.txt is right', file: 'log.txt', prints: 'a' }, { say: 'area(1) gives 1', expr: 'area(1)', value: '1' }]
        runCpp.mockResolvedValueOnce([{ ok: false, why: 'no-match' }, { ok: true }, { ok: true }]).mockResolvedValueOnce([{ ok: true }, { ok: false, why: 'no-file', got: 'log.txt' }, { ok: true }])
        show({ ...block, language: 'cpp', checks })
        await user.click(screen.getByRole('button', { name: 'Check my code' }))
        const results = await screen.findByRole('status', { name: 'Results of the check' })
        expect(results).toHaveTextContent('2 of 3 checks passed.')
        expect(results).toHaveTextContent('Check the function’s name')
        await user.click(screen.getByRole('button', { name: 'Check my code' }))
        await waitFor(() => expect(screen.getByRole('status', { name: 'Results of the check' })).toHaveTextContent('did not make a file called log.txt'))
        expect(runPython).not.toHaveBeenCalled()
    })
})

describe('digital tasks', () => {
    const block = { type: 'digital_task', title: 'Stay safe', skills: ['S5', 'nonsense'], practice: [
        { say: 'What now?', options: [{ label: 'Ring them', why: 'It is a scam.' }, { label: 'Delete it', why: 'It cannot hurt you.', ok: true }] },
        { say: 'Type a search', label: 'Search', why: 'Clear.', tests: [{ re: 'leeds', say: 'Add the place.' }, { re: 'please', say: 'Leave out please.', not: true }] },
    ], real: { steps: ['Do it for real'], proof: 'it is gone.' } }

    it('explains a wrong choice, then moves on after the right one', async () => {
        const user = userEvent.setup()
        show(block)
        await user.click(screen.getByRole('button', { name: 'Ring them' }))
        expect(screen.getByText(/It is a scam\./)).toBeVisible()
        expect(screen.queryByRole('button', { name: /Next step/ })).toBeNull()
        await user.click(screen.getByRole('button', { name: 'Delete it' }))
        await user.click(screen.getByRole('button', { name: /Next step/ }))

        const box = screen.getByLabelText('Search')
        await user.type(box, 'tip opening please{Enter}')
        expect(screen.getByText('Add the place.')).toBeVisible()
        await user.type(box, ' Leeds{Enter}')
        expect(screen.getByText('Leave out please.')).toBeVisible()
        await user.clear(box)
        await user.type(box, 'tip Leeds{Enter}')
        expect(screen.getByText(/Practice finished\./)).toBeVisible()
    })

    it('adds finished work to a dated record that the learner can print and clear', async () => {
        const user = userEvent.setup()
        const view = show({ ...block, practice: [block.practice[0]] }, 'lesson-9')
        expect(screen.queryByText('In your record of work')).toBeNull()
        await user.click(screen.getByRole('button', { name: 'Delete it' }))
        expect(screen.getByText(/^Practice finished on \d/)).toBeVisible()
        expect(screen.queryByLabelText(/What did you do/)).toBeNull()
        await user.click(screen.getByLabelText('Do it for real'))
        await user.type(screen.getByLabelText(/What did you do/), 'I deleted a text.')
        view.unmount()

        window.print = vi.fn()
        window.confirm = vi.fn(() => true)
        render(<MemoryRouter><DigitalSkills /></MemoryRouter>)
        const record = screen.getByRole('region', { name: 'My record of work' })
        expect(record).toHaveTextContent('Stay safe')
        expect(record).toHaveTextContent('Checked practice finished:')
        expect(record).toHaveTextContent('My note: I deleted a text.')
        expect(screen.getByText('Done on my own device')).toBeVisible()
        await user.click(screen.getByRole('button', { name: /Print or save/ }))
        expect(window.print).toHaveBeenCalled()
        await user.click(screen.getByRole('button', { name: 'Clear my record' }))
        expect(window.localStorage.getItem('adultedu:digital-work')).toBeNull()
        expect(screen.getByText(/Nothing here yet/)).toBeVisible()
    })

    it('takes the date away again when a step is unticked', async () => {
        const user = userEvent.setup()
        show({ ...block, practice: [] }, 'lesson-9')
        await user.click(screen.getByLabelText('Do it for real'))
        expect(screen.getByText(/^Done on your own device on/)).toBeVisible()
        await user.click(screen.getByLabelText('Do it for real'))
        expect(screen.queryByText(/^Done on your own device on/)).toBeNull()
        expect(window.localStorage.getItem('adultedu:digital-work')).toBeNull()
    })

    it('keeps a ticked skill for the checklist page, which can clear it', async () => {
        const user = userEvent.setup()
        const view = show(block)
        await user.click(screen.getByLabelText('Spot suspicious messages, links and files'))
        view.unmount()

        render(<MemoryRouter><DigitalSkills /></MemoryRouter>)
        expect(screen.getByText('You have ticked 1 of 59.')).toBeVisible()
        expect(screen.getByLabelText('Spot suspicious messages, links and files')).toBeChecked()
        await user.click(screen.getByRole('button', { name: 'Clear my ticks' }))
        expect(screen.getByText('You have ticked 0 of 59.')).toBeVisible()
        expect(window.localStorage.getItem('adultedu:digital-skills')).toBeNull()
    })

    it('has a lesson for every skill, and no skill twice', () => {
        const skills = SKILL_GROUPS.flatMap((group) => group.skills)
        expect(new Set(skills.map((skill) => skill.id)).size).toBe(59)
        expect(skills.every((skill) => skill.lesson && skill.text)).toBe(true)
    })
})

describe('writing', () => {
    const notes = (text, options) => checkWriting(text, options).filter((note) => !note.ok).map((note) => note.say).join(' | ')

    it('reads a length only when it is for the whole piece', () => {
        expect(readWordGuide('200 to 250 words')).toEqual({ least: 200, most: 250 })
        expect(readWordGuide('40 to 60 words for each message')).toBeNull()
        expect(readWordGuide('One page of notes')).toBeNull()
    })

    it('drops the spelling check and word count for a maths solution', () => {
        show({ type: 'writing_activity', title: 'Written exam practice', prompt: 'Find dy/dx.', wordGuide: '8 marks, about 10 minutes', maths: true, checklist: ['I showed every step'], model: { text: 'dy/dx = 2x' } }, 'lesson-3')
        expect(screen.getByLabelText('Your solution')).toBeInTheDocument()
        expect(screen.getByText('8 marks, about 10 minutes')).toBeInTheDocument()
        expect(screen.getByText('Check your own solution')).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Check my writing' })).toBeNull()
        expect(screen.queryByText(/0 words/)).toBeNull()
    })

    it('points out slips that are certain, and leaves good writing alone', () => {
        expect(notes('i went to the the shop. it was shut.')).toMatch(/capital letter.*“I” with a capital.*“the the”/)
        expect(notes('You should of told me , because it matters alot.')).toMatch(/space before a comma.*“should have”.*“a lot”/)
        expect(notes('Dear Mrs Osei,\n\nI met Dr. Khan at 9.15 a.m. on Monday. We agreed that he had had enough time.\n\nYours sincerely,\nDina Marsh', { prompt: 'Write an email to Mrs Osei.' })).toBe('')
        expect(notes('Dear Mr Bello,\n\nYour order is late.\n\nYours faithfully,\nAnia', { prompt: 'Write a letter to him.' })).toMatch(/Yours sincerely/)
        expect(notes('- milk\n- bread\nWe need both.')).toBe('')
    })

    it('keeps a draft only when the learner asks', async () => {
        const user = userEvent.setup()
        const block = { type: 'writing_activity', key: 'letter', title: 'Write', prompt: 'Write a note.', model: { text: 'One.\n\nTwo.', notes: ['Short.'] } }
        const first = show(block, 'lesson-1')
        await user.type(screen.getByLabelText('Your writing'), 'Hello')
        first.unmount()
        const second = show(block, 'lesson-1')
        expect(screen.getByLabelText('Your writing')).toHaveValue('')
        await user.type(screen.getByLabelText('Your writing'), 'Hello')
        await user.click(screen.getByLabelText(/Keep my draft/))
        await user.type(screen.getByLabelText('Your writing'), ' Sam')
        second.unmount()
        show(block, 'lesson-1')
        expect(screen.getByLabelText('Your writing')).toHaveValue('Hello Sam')
        await user.click(screen.getByLabelText(/Keep my draft/))
        expect(window.localStorage.getItem('adultedu:draft:lesson-1:letter')).toBeNull()
        await user.click(screen.getByRole('button', { name: 'Show an example answer' }))
        expect(screen.getByText('Two.')).toBeVisible()
    })

    it('does not check spelling in tasks about code', () => {
        show({ type: 'writing_activity', title: 'Plan', prompt: 'Write a program that adds.' }, 'lesson-2')
        expect(screen.queryByRole('button', { name: 'Check my writing' })).toBeNull()
    })
})

describe('speaking', () => {
    // Loud and silent stretches, in seconds, at a low sample rate.
    const sound = (...parts) => Float32Array.from(parts.flatMap(([seconds, level]) => Array.from({ length: seconds * 1000 }, (_, i) => level * Math.sin(i))))

    it('measures the time from first word to last, and long pauses', () => {
        expect(measureSpeech(sound([2, 0.001], [10, 0.2], [3, 0.001], [10, 0.2], [4, 0.001]), 1000)).toEqual({ heard: true, seconds: 23, longPauses: 1 })
        expect(measureSpeech(sound([5, 0.0005]), 1000).heard).toBe(false)
    })

    it('compares the time with the guide', () => {
        expect(readTimingGuide('60 to 90 seconds')).toEqual({ least: 60, most: 90 })
        expect(readTimingGuide('2 to 3 minutes')).toEqual({ least: 120, most: 180 })
        expect(readTimingGuide('About 45 seconds for each version')).toBeNull()
        expect(speechNotes({ heard: true, seconds: 20, longPauses: 0 }, '60 to 90 seconds').join(' ')).toMatch(/Add an example/)
        expect(speechNotes({ heard: true, seconds: 70, longPauses: 0 }, '60 to 90 seconds').join(' ')).toMatch(/fits the time/)
    })
})

import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import LessonBlock from '../components/lesson/LessonBlock'
import { markAnswer, readAnswer } from '../lib/writtenAnswers'

const points = {
    type: 'written_answer', title: 'A tyre on a hot road', marks: 3, prompt: 'Explain why the pressure rises.',
    points: [
        { say: 'The particles move faster.', find: [['particle*', 'molecule*'], ['faster', 'quicker']], hint: 'What do the particles do?' },
        { say: 'They hit the walls more often.', find: [['hit*', 'collid*'], ['more often', 'more frequent*']], hint: 'How often do they hit the tyre?' },
        { say: 'The pressure is force on each area.', find: [['force'], ['area']], hint: 'What is pressure?' },
    ],
    wrong: [{ find: [['particle*'], ['expand', 'get bigger']], say: 'The particles do not get bigger.', stops: [0] }],
    model: { text: 'The particles move faster.' },
}
const judge = {
    type: 'written_answer', title: 'Was it good?', kind: 'judge', marks: 8, prompt: 'How far do you agree?', details: ['1928'],
    points: [
        { say: 'It cured infections.', side: 'for', find: [['penicillin'], ['cure*']], hint: 'What did it do?' },
        { say: 'It was used in war.', side: 'for', find: [['war'], ['soldiers']], hint: 'Who used it?' },
        { say: 'The NHS was free.', side: 'against', find: [['nhs'], ['free']], hint: 'What else mattered?' },
    ],
    model: { text: 'Penicillin.' },
}
const got = (block, text) => readAnswer(block, text).points.map(({ ok }) => ok)
const level = (text) => markAnswer(judge, readAnswer(judge, text)).level

describe('marking a written answer', () => {
    it('finds ideas put in different words, with a slip in spelling', () => {
        expect(got(points, 'The molecules go quicker. They collided with the tyre more frequantly.')).toEqual([true, true, false])
        expect(got(points, 'The partcles move faster.')).toEqual([true, false, false])
    })
    it('gives nothing for the opposite, for a list of words or for the question copied out', () => {
        expect(got(points, 'The particles do not move faster.')).toEqual([false, false, false])
        expect(got(points, 'particles faster hit walls more often force area pressure tyre hot')).toEqual([false, false, false])
        const copied = { ...points, prompt: 'The particles move faster. Explain why.' }
        expect(got(copied, 'The particles move faster.')).toEqual([false, false, false])
    })
    it('warns about a mistake and holds back the idea it contradicts', () => {
        const result = readAnswer(points, 'The particles move faster. The particles expand.')
        expect(result.warnings).toEqual(['The particles do not get bigger.'])
        expect(result.points[0]).toMatchObject({ ok: false, stopped: true })
    })
    it('joins a sentence to the one before it', () => {
        expect(got(points, 'The particles have more energy. This makes them faster.')[0]).toBe(true)
        expect(got(points, 'The particles are small. Tyres roll faster downhill.')[0]).toBe(false)
    })
    it('moves up the levels for reasons, facts, both sides and a judgement', () => {
        expect(level('It was good.')).toBe(0)
        expect(level('Penicillin cured people.')).toBe(1)
        const two = 'Penicillin cured infections, so fewer people died. In the war it helped soldiers.'
        expect(level(two)).toBe(2)
        const three = `${two} From 1948 the NHS was free, which meant that poor people could see a doctor.`
        expect(level(three)).toBe(3)
        expect(level(`${three} Overall, I think the NHS mattered most because it helped everyone.`)).toBe(4)
    })
})

describe('the written answer activity', () => {
    beforeEach(() => {
        const kept = new Map()
        vi.stubGlobal('localStorage', { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) })
    })
    const show = (block) => render(<MemoryRouter><LessonBlock block={block} index={4} lessonId="lesson-1" /></MemoryRouter>)
    const write = (value) => fireEvent.change(screen.getByLabelText('Your answer'), { target: { value } })
    const check = () => fireEvent.click(screen.getByRole('button', { name: 'Check my answer' }))

    it('quotes the sentence, gives a hint for the rest and lets the learner claim a point', () => {
        show(points)
        write('The particles move faster now.')
        check()
        expect(screen.getByText('About 1 out of 3')).toBeInTheDocument()
        expect(screen.getByText('You wrote: “The particles move faster now.”')).toBeInTheDocument()
        expect(screen.getByText('How often do they hit the tyre?')).toBeInTheDocument()
        expect(screen.queryByText('They hit the walls more often.')).toBeNull()
        fireEvent.click(screen.getAllByLabelText('I have answered this in other words')[0])
        expect(screen.getByText('About 2 out of 3')).toBeInTheDocument()
        write('Changed.')
        expect(screen.queryByText(/out of 3$/)).toBeNull()
    })
    it('shows a level and what to add next', () => {
        show(judge)
        write('Penicillin cured many people.')
        check()
        expect(screen.getByText('About Level 1 of 4: 1 to 2 out of 8')).toBeInTheDocument()
        expect(screen.getByText('Add a second point.')).toBeInTheDocument()
        expect(screen.getByText('Points that disagree')).toBeInTheDocument()
    })
    it('keeps the answer only when asked', () => {
        const { unmount } = show(points)
        write('The particles move faster.')
        expect(localStorage.getItem('adultedu:draft:lesson-1:4')).toBeNull()
        fireEvent.click(screen.getByLabelText(/Keep my answer on this device/))
        unmount()
        show(points)
        expect(screen.getByLabelText('Your answer')).toHaveValue('The particles move faster.')
    })
})

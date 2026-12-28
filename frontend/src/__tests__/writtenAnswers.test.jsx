import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import LessonBlock from '../components/lesson/LessonBlock'

const points = {
    type: 'written_answer', title: 'Tired on a wet road', prompt: 'Explain how each of these changes the stopping distance.',
    points: [
        { say: 'Tiredness makes the thinking distance longer.', hint: 'What does tiredness do to the driver?' },
        { say: 'A wet road means less friction.', hint: 'What does water do between the tyres and the road?' },
        { say: 'So the braking distance is longer.', hint: 'Which distance does that change?' },
    ],
    watch: ['Water reduces the friction between the tyres and the road.'],
    model: { text: 'The driver reacts more slowly.' },
}
const judge = {
    type: 'written_answer', title: 'Was it good?', kind: 'judge', prompt: 'How far do you agree?', note: 'This is a short practice task, not a full exam question.',
    points: [
        { say: 'It cured infections.', side: 'for', hint: 'What did it do?' },
        { say: 'The NHS was free.', side: 'against', hint: 'What else mattered?' },
    ],
    model: { text: 'Penicillin.' },
}

describe('the written answer activity', () => {
    beforeEach(() => {
        const kept = new Map()
        vi.stubGlobal('localStorage', { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) })
    })
    const show = (block) => render(<MemoryRouter><LessonBlock block={block} index={4} lessonId="lesson-1" /></MemoryRouter>)
    const write = (value) => fireEvent.change(screen.getByLabelText('Your answer'), { target: { value } })
    const compare = () => fireEvent.click(screen.getByRole('button', { name: 'Compare with the points' }))

    // The site must not judge an explanation: the same words can be right, wrong or meaningless.
    it.each([
        ['a right answer in other words', 'They react late, so the car goes on for longer first. Rain makes the tyres slip, so it takes further to stop.'],
        ['the opposite of the right answer', 'A wet road gives greater friction, so the braking distance is longer. Tiredness makes the thinking distance shorter.'],
        ['a row of key words', 'tiredness thinking distance longer wet road less friction braking distance longer'],
    ])('gives no score, tick or praise for %s', (_, answer) => {
        show(points)
        write(answer)
        compare()
        const marking = within(screen.getByRole('region', { name: 'Mark your own answer' }))
        marking.getAllByRole('checkbox').forEach((box) => expect(box).not.toBeChecked())
        expect(marking.getByRole('status')).toHaveTextContent('You ticked 0 of 3 points.')
        expect(marking.queryByText(/\bmarks\b|\blevel\b|out of|well done|found|you wrote/i)).toBeNull()
        expect(marking.getByText(/This is your own check, not a mark/)).toBeInTheDocument()
    })
    it('counts only what the learner ticks, and starts again when the answer changes', () => {
        show(points)
        write('It takes longer to stop.')
        compare()
        fireEvent.click(screen.getByLabelText('So the braking distance is longer.'))
        fireEvent.click(screen.getByLabelText('A wet road means less friction.'))
        fireEvent.click(screen.getByLabelText('A wet road means less friction.'))
        expect(screen.getByRole('status')).toHaveTextContent('You ticked 1 of 3 points.')
        expect(screen.getByText(points.watch[0])).toBeInTheDocument()
        write('I changed my answer.')
        expect(screen.queryByRole('status')).toBeNull()
        compare()
        expect(screen.getByRole('status')).toHaveTextContent('You ticked 0 of 3 points.')
    })
    it('gives hints first and keeps the points back until the learner has written', () => {
        show(points)
        expect(screen.getByText('Which distance does that change?')).toBeInTheDocument()
        expect(screen.queryByText('So the braking distance is longer.')).toBeNull()
        expect(screen.getByRole('button', { name: 'Compare with the points' })).toBeDisabled()
    })
    it('shows both sides, says it is practice and does not count the advice as points', () => {
        show(judge)
        expect(screen.getByText(/not a full exam question\. You mark it yourself/)).toBeInTheDocument()
        write('Penicillin cured many people.')
        compare()
        expect(screen.getByText('Points that disagree')).toBeInTheDocument()
        fireEvent.click(screen.getByLabelText('I gave both sides.'))
        expect(screen.getByRole('status')).toHaveTextContent('You ticked 0 of 2 points.')
    })
    it('keeps the answer only when asked', () => {
        const { unmount } = show(points)
        write('The driver reacts slowly.')
        expect(localStorage.getItem('adultedu:draft:lesson-1:4')).toBeNull()
        fireEvent.click(screen.getByLabelText(/Keep my answer on this device/))
        unmount()
        show(points)
        expect(screen.getByLabelText('Your answer')).toHaveValue('The driver reacts slowly.')
    })
})

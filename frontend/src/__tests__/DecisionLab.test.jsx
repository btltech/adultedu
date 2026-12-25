import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import LessonBlock from '../components/lesson/LessonBlock'

const lab = {
    type: 'interactive', widget: 'decision-lab', title: 'The inbox', intro: 'Two messages.', choices: ['Looks safe', 'Suspicious'],
    cases: [
        { title: 'Parcel', text: ['Pay £1.45 today.'], details: [{ label: 'Link', text: 'https://fee.example/pay' }], answer: 1, why: 'It rushes you.' },
        { title: 'Library', text: ['Your book is ready.'], details: [], answer: 0, why: 'It asks for nothing.' },
    ],
}
const press = (name) => fireEvent.click(screen.getByRole('button', { name }))

describe('Decision lab', () => {
    it('shows the details only when asked, and never as a link', () => {
        render(<LessonBlock block={lab} index={0} />)
        expect(screen.queryByText('https://fee.example/pay')).toBeNull()
        press('Check the details')
        expect(screen.getByText('https://fee.example/pay')).toBeTruthy()
        expect(screen.queryByRole('link')).toBeNull()
    })

    it('explains each decision, counts the right ones and can start again', () => {
        render(<LessonBlock block={lab} index={0} />)
        press('Looks safe')
        expect(screen.getByText('Not quite. The better choice is: Suspicious.')).toBeTruthy()
        expect(screen.getByText('It rushes you.')).toBeTruthy()
        expect(screen.getByRole('button', { name: 'Suspicious' }).disabled).toBe(true)
        press('Next case')
        press('Looks safe')
        expect(screen.getByText('Right.')).toBeTruthy()
        expect(screen.getByText('You were right about 1 of 2.')).toBeTruthy()
        expect(screen.getByRole('button', { name: 'Case 1, look again' })).toBeTruthy()
        press('Start again')
        expect(screen.getByText('Pay £1.45 today.')).toBeTruthy()
        expect(screen.queryByText(/You were right about/)).toBeNull()
    })

    it('shows nothing when it has no cases', () => {
        const { container } = render(<LessonBlock block={{ ...lab, cases: undefined }} index={0} />)
        expect(container.textContent).toBe('')
    })
})

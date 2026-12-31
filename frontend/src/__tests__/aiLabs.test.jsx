import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import LessonBlock from '../components/lesson/LessonBlock'

const press = (name) => fireEvent.click(screen.getByRole('button', { name }))
const show = (block) => render(<LessonBlock block={{ type: 'interactive', ...block }} index={0} />)

describe('Automation lab', () => {
    const block = {
        widget: 'automation-lab', title: 'Unpaid invoices', goal: 'Remind people who have not paid.', done: 'Now watch it for a week.',
        parts: [
            { key: 'when', label: 'When this happens', options: [{ id: 'new', text: 'An invoice is sent', matches: [] }, { id: 'late', text: 'An invoice is 7 days late', matches: ['late', 'paid'] }] },
            { key: 'if', label: 'Only if', options: [{ id: 'any', text: 'Always' }, { id: 'unpaid', text: 'It is still unpaid', matches: ['late', 'new'] }] },
            { key: 'then', label: 'Do this', options: [{ id: 'send', text: 'Send it now', safe: false, why: 'Read the first few yourself.' }, { id: 'draft', text: 'Make a draft for me', safe: true }] },
        ],
        cases: [
            { id: 'late', title: 'Late and unpaid', run: true, why: 'This person needs a reminder.' },
            { id: 'paid', title: 'Late, then paid', run: false, why: 'This person has paid.' },
            { id: 'new', title: 'Sent today', run: false, why: 'There is still time to pay.' },
        ],
    }
    const pick = (part, option) => fireEvent.click(within(screen.getByRole('group', { name: part })).getByLabelText(option))

    it('needs every part, then shows which examples went wrong', () => {
        show(block)
        const test = screen.getByRole('button', { name: 'Test it on 3 examples' })
        expect(test.disabled).toBe(true)
        pick('When this happens', 'An invoice is 7 days late'); pick('Only if', 'Always'); pick('Do this', 'Make a draft for me')
        fireEvent.click(test)
        expect(screen.getByRole('status')).toHaveTextContent('2 of 3 examples did what they should.')
        expect(screen.getByText(/Your automation ran\. That is wrong\. This person has paid\./)).toBeTruthy()
    })

    it('does not pass a rule that is right but unsafe, and clears the result after a change', () => {
        show(block)
        pick('When this happens', 'An invoice is 7 days late'); pick('Only if', 'It is still unpaid'); pick('Do this', 'Send it now')
        press('Test it on 3 examples')
        expect(screen.getByRole('status')).toHaveTextContent('there is a safety problem to fix')
        expect(screen.getByText(/Read the first few yourself/)).toBeTruthy()
        expect(screen.queryByText('Now watch it for a week.')).toBeNull()
        pick('Do this', 'Make a draft for me')
        expect(screen.getByRole('status')).toBeEmptyDOMElement()
        press('Test it on 3 examples')
        expect(screen.getByRole('status')).toHaveTextContent('It works. All 3 examples')
        expect(screen.getByText('Now watch it for a week.')).toBeTruthy()
    })

    it('says that nothing happened when a rule misses a case it should have run for', () => {
        show(block)
        pick('When this happens', 'An invoice is sent'); pick('Only if', 'Always'); pick('Do this', 'Make a draft for me')
        press('Test it on 3 examples')
        expect(screen.getByText(/Your automation did nothing\. That is wrong\. This person needs a reminder\./)).toBeTruthy()
    })
})

describe('Settings lab', () => {
    const block = {
        widget: 'settings-lab', title: 'Set it up', request: 'Tell customers we are closed on Monday.', changesAnswer: ['tone'],
        groups: [
            { key: 'tone', label: 'Tone', options: [{ id: 'formal', label: 'Formal' }, { id: 'warm', label: 'Warm' }], hint: 'These are regular customers.' },
            { key: 'memory', label: 'Memory', start: 'on', options: [{ id: 'on', label: 'On', effect: 'It keeps details for later chats.' }, { id: 'off', label: 'Off', effect: 'It starts afresh.' }] },
        ],
        answers: { formal: 'The shop will be closed on Monday.', warm: 'We’re closed on Monday. See you on Tuesday!' },
        target: { tone: 'warm', memory: 'off' }, done: 'Look at them again next month.',
    }

    it('changes the answer and the explanation with the settings', () => {
        show(block)
        expect(screen.getAllByRole('status')[0]).toHaveTextContent('The shop will be closed on Monday.')
        expect(screen.getByText('It keeps details for later chats.')).toBeTruthy()
        fireEvent.click(screen.getByLabelText('Warm')); fireEvent.click(screen.getByLabelText('Off'))
        expect(screen.getByText(/See you on Tuesday!/)).toBeTruthy()
        expect(screen.getByText('It starts afresh.')).toBeTruthy()
        expect(screen.getByText(/not a live AI tool/)).toBeTruthy()
    })

    it('names what to look at again, then confirms', () => {
        show(block)
        press('Check my settings')
        expect(screen.getByText('Look again at: Tone, Memory.')).toBeTruthy()
        expect(screen.getByText('These are regular customers.')).toBeTruthy()
        fireEvent.click(screen.getByLabelText('Warm')); fireEvent.click(screen.getByLabelText('Off'))
        expect(screen.queryByText(/Look again at/)).toBeNull()
        press('Check my settings')
        expect(screen.getByText('These settings fit the job.')).toBeTruthy()
    })
})

describe('Fact check lab', () => {
    const block = {
        widget: 'fact-check-lab', title: 'Sales summary', done: 'That is careful work.',
        source: { title: 'Sales', columns: ['Month', 'Sales'], rows: [['May', '40'], ['June', '50']] },
        sentences: [
            { text: 'Sales rose from May to June.', why: '50 is more than 40.' },
            { text: 'Sales doubled.', problem: true, why: 'They rose by a quarter.' },
            { text: 'The sunny weather caused this.', problem: true, why: 'The table does not give a cause.' },
        ],
    }

    it('counts what was found, missed and wrongly marked, and explains each sentence', () => {
        show(block)
        expect(screen.getByRole('table')).toBeTruthy()
        expect(screen.queryByText(/They rose by a quarter/)).toBeNull()
        fireEvent.click(screen.getByLabelText('Sales rose from May to June.')); fireEvent.click(screen.getByLabelText('Sales doubled.'))
        press('Check my marking')
        expect(screen.getByRole('status')).toHaveTextContent('You found 1 of 2 problems and marked 1 that was fine.')
        expect(screen.getByText('✗ You missed this one.')).toBeTruthy()
        expect(screen.getByText('✗ This one is fine.')).toBeTruthy()
        press('Start again')
        fireEvent.click(screen.getByLabelText('Sales doubled.')); fireEvent.click(screen.getByLabelText('The sunny weather caused this.'))
        press('Check my marking')
        expect(screen.getByRole('status')).toHaveTextContent('You found 2 of 2 problems. That is careful work.')
    })
})

describe('AI labs with missing content', () => {
    it('show nothing', () => {
        for (const widget of ['automation-lab', 'settings-lab', 'fact-check-lab']) {
            const { container, unmount } = show({ widget })
            expect(container.innerHTML).toBe('')
            unmount()
        }
    })
})

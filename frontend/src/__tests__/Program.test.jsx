import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import LessonBlock from '../components/lesson/LessonBlock'
import { runCpp } from '../lib/cpp/cppClient'
import { runPython, stopPython } from '../lib/python/pythonClient'

vi.mock('../lib/python/pythonClient', () => ({ runPython: vi.fn(), stopPython: vi.fn(), canRunPython: () => true }))
vi.mock('../lib/cpp/cppClient', () => ({ runCpp: vi.fn(), stopCpp: vi.fn(), canRunCpp: () => true }))

const program = { type: 'code', run: true, content: 'name = input("Name: ")\nprint(name)' }
const answers = (output, result) => async ({ onStart, onOutput }) => { onStart(); onOutput(output); return result }

beforeEach(() => vi.clearAllMocks())

describe('programs in a lesson', () => {
    it('offers Run only on code that is marked as a program', () => {
        const { rerender } = render(<LessonBlock block={{ type: 'code', content: 'a table' }} />)
        expect(screen.queryByRole('button', { name: 'Run' })).toBeNull()
        rerender(<LessonBlock block={program} />)
        expect(screen.getByRole('button', { name: 'Run' })).toBeVisible()
    })

    it('shows the result, asks for answers and carries on with the same program', async () => {
        const user = userEvent.setup()
        runPython.mockImplementationOnce(answers('Name: ', 'asking')).mockImplementationOnce(answers('Name: Ada\nAda\n', 'done'))
        render(<LessonBlock block={program} />)
        await user.click(screen.getByRole('button', { name: 'Run' }))

        const box = await screen.findByLabelText('Type your answer')
        await waitFor(() => expect(box).toHaveFocus())
        await user.type(box, 'Ada{Enter}')

        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Finished.'))
        expect(screen.getByRole('region', { name: 'What your program printed' })).toHaveTextContent('Name: Ada Ada')
        const [first, second] = runPython.mock.calls.map(([call]) => call)
        expect(second.answers).toEqual(['Ada'])
        expect(second.seed).toBe(first.seed)
    })

    it('runs the learner\'s version, straightens curly quotes and can put the original back', async () => {
        const user = userEvent.setup()
        runPython.mockImplementation(answers('hi\n', 'done'))
        render(<LessonBlock block={program} />)
        await user.click(screen.getByRole('button', { name: 'Change it' }))
        fireEvent.change(screen.getByLabelText('Your version of the program'), { target: { value: 'print(“hi”)' } })
        await user.click(screen.getByRole('button', { name: 'Run' }))
        expect(runPython.mock.calls[0][0].code).toBe('print("hi")')

        await user.click(screen.getByRole('button', { name: 'Put it back' }))
        await user.click(screen.getByRole('button', { name: 'Run' }))
        expect(runPython.mock.calls[1][0].code).toBe(program.content)
    })

    it('keeps the indent on a new line, with a step more after a colon', async () => {
        const user = userEvent.setup()
        render(<LessonBlock block={{ ...program, content: 'x' }} />)
        await user.click(screen.getByRole('button', { name: 'Change it' }))
        const editor = screen.getByLabelText('Your version of the program')
        await user.clear(editor)
        await user.type(editor, 'if x:{Enter}print(1){Enter}print(2)')
        expect(editor).toHaveValue('if x:\n    print(1)\n    print(2)')
    })

    it('has a Stop button while running, and stops when the learner leaves', async () => {
        const user = userEvent.setup()
        runPython.mockImplementation(({ onStart }) => { onStart(); return new Promise(() => {}) })
        const { unmount } = render(<LessonBlock block={program} />)
        await user.click(screen.getByRole('button', { name: 'Run' }))
        await user.click(await screen.findByRole('button', { name: 'Stop' }))
        expect(stopPython).toHaveBeenCalledTimes(1)
        unmount()
        expect(stopPython).toHaveBeenCalledTimes(2)
    })

    it('builds C++, says what it is doing, and lets the learner end the input', async () => {
        const user = userEvent.setup()
        let build
        runCpp.mockImplementationOnce(({ onProgress, onBuild }) => new Promise((resolve) => { onProgress(30); build = () => { onBuild(); return resolve } }))
            .mockImplementationOnce(answers('6\n', 'done'))
        render(<LessonBlock block={{ type: 'code', run: true, language: 'cpp', content: 'int main() {' }} />)
        await user.click(screen.getByRole('button', { name: 'Run' }))
        expect(screen.getByRole('status')).toHaveTextContent('30%')
        const resolve = build()
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Building your program…'))
        resolve('asking')
        await user.click(await screen.findByRole('button', { name: 'No more to type' }))
        expect(runCpp.mock.calls[1][0]).toMatchObject({ answers: [], ended: true })
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Finished.'))
        expect(runPython).not.toHaveBeenCalled()
    })

    it('shows a C++ mistake and what the compiler noticed', async () => {
        const user = userEvent.setup()
        runCpp.mockResolvedValueOnce('mistake').mockImplementationOnce(async ({ onNote }) => { onNote('Line 2: a warning'); return 'done' })
        render(<LessonBlock block={{ type: 'code', run: true, language: 'cpp', content: 'int main() {' }} />)
        await user.click(screen.getByRole('button', { name: 'Run' }))
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('The program was not built.'))
        await user.click(screen.getByRole('button', { name: 'Run' }))
        expect(await screen.findByRole('region', { name: 'The compiler also noticed' })).toHaveTextContent('Line 2: a warning')
    })
})

import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
    get: vi.fn(), post: vi.fn(), put: vi.fn(), auth: {}, success: vi.fn(), error: vi.fn(),
}))

vi.mock('../lib/api', () => ({
    default: { get: mocks.get, post: mocks.post, put: mocks.put },
    apiGet: mocks.get,
    apiPost: mocks.post,
    apiPut: mocks.put,
    getUserMessage: (error) => error.userMessage || 'Something went wrong',
}))
vi.mock('../context/AuthContext', () => ({ useAuth: () => mocks.auth }))
vi.mock('react-hot-toast', () => ({ default: { success: mocks.success, error: mocks.error } }))

import ProtectedRoute from '../components/ProtectedRoute'
import TeacherReview from '../pages/TeacherReview'
import QuestionReports from '../pages/admin/QuestionReports'
import Users from '../pages/admin/Users'

const summary = {
    reviewerName: 'Asha Khan',
    checkedByMe: 4,
    courses: [{ id: 'c1', title: 'Maths', total: 10, waiting: 2, lessons: 3, lessonsWaiting: 2, topics: [{ id: 't1', title: 'Adding', total: 10, waiting: 2 }] }],
}
const question = {
    id: 'q1', version: 3, type: 'mcq', prompt: 'What is 2 + 2?\n\nChoose one.', explanation: 'It is four.', imageUrl: null,
    answerMode: 'options', options: ['3', '4'], correctIndex: 1, answerText: null, fixedAnswer: null,
    source: null, level: 'Level 1', topic: 'Adding', course: 'Maths', reportReasons: ['incorrect_answer'],
}
const second = { ...question, id: 'q2', prompt: 'What is 3 + 3?', options: ['6', '7'], correctIndex: 0, reportReasons: [] }

const open = (path = '/teacher-review?course=c1') => render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes><Route path="/teacher-review" element={<TeacherReview />} /></Routes>
    </MemoryRouter>
)

describe('teacher question checking', () => {
    beforeEach(() => {
        vi.resetAllMocks()
        mocks.get.mockImplementation(async (path) => (path === '/content-review/summary' ? summary : { question }))
        mocks.post.mockImplementation(async (path) => (path === '/content-review/next'
            ? { question, remaining: 2 }
            : { action: 'approved', next: { question: second, remaining: 1 } }))
    })

    it('goes from the course list to a question and approves it', async () => {
        const user = userEvent.setup()
        open('/teacher-review')
        await user.click(await screen.findByRole('button', { name: /maths.*2 of 10 questions to check/i }))

        expect(await screen.findByText(/what is 2 \+ 2/i)).toHaveClass('whitespace-pre-wrap')
        expect(screen.getByText('Marked correct').closest('li')).toHaveTextContent('4')
        expect(screen.getByText(/reported: the answer may be wrong/i)).toBeInTheDocument()

        await user.click(screen.getByRole('button', { name: 'Approve' }))
        expect(await screen.findByText('What is 3 + 3?')).toBeInTheDocument()
        expect(mocks.post).toHaveBeenLastCalledWith('/content-review/questions/q1', {
            version: 3, decision: 'approve', queue: { trackId: 'c1', topicId: '', skip: [] },
        })
        expect(screen.getByText('1 left to check here')).toBeInTheDocument()
    })

    it('sends a correction', async () => {
        const user = userEvent.setup()
        open()
        await user.click(await screen.findByRole('button', { name: 'Edit' }))
        await user.click(screen.getByRole('radio', { name: 'Answer A is correct' }))
        const answer = screen.getByRole('textbox', { name: 'Answer A' })
        await user.clear(answer)
        await user.type(answer, 'four')
        await user.click(screen.getByRole('button', { name: 'Save and approve' }))
        await screen.findByText('What is 3 + 3?')
        expect(mocks.post.mock.lastCall[1]).toMatchObject({
            decision: 'approve', version: 3,
            edits: { prompt: question.prompt, explanation: 'It is four.', options: ['four', '4'], correctIndex: 0 },
        })
    })

    it('keeps the teacher’s typing when a save is refused', async () => {
        const user = userEvent.setup()
        open()
        await user.click(await screen.findByRole('button', { name: 'Edit' }))
        const box = screen.getByLabelText('Explanation')
        await user.type(box, ' More.')
        mocks.post.mockRejectedValueOnce({ userMessage: 'Someone else has just changed this question.' })
        await user.click(screen.getByRole('button', { name: 'Save and approve' }))
        await waitFor(() => expect(mocks.error).toHaveBeenCalledWith('Someone else has just changed this question.', expect.anything()))
        expect(box).toHaveValue('It is four. More.')
    })

    it('skips, passes on with a note, and goes back', async () => {
        const user = userEvent.setup()
        open()
        await screen.findByText(/what is 2 \+ 2/i)
        mocks.post.mockResolvedValueOnce({ question: second, remaining: 2 })
        await user.click(screen.getByRole('button', { name: 'Skip' }))
        await screen.findByText('What is 3 + 3?')
        expect(mocks.post.mock.lastCall[1].skip).toEqual(['q1'])

        await user.click(screen.getByRole('button', { name: 'Back to the last question' }))
        await screen.findByText(/what is 2 \+ 2/i)

        await user.click(screen.getByRole('button', { name: 'Pass to the admin' }))
        await user.type(screen.getByLabelText('What is wrong?'), 'Picture missing')
        await user.click(screen.getByRole('button', { name: 'Send to the admin' }))
        await screen.findByText('What is 3 + 3?')
        expect(mocks.post.mock.lastCall[1]).toMatchObject({ decision: 'flag', note: 'Picture missing' })
    })

    it('asks for a name before showing any question', async () => {
        const user = userEvent.setup()
        mocks.get.mockResolvedValue({ ...summary, reviewerName: '' })
        mocks.put.mockResolvedValue({ reviewerName: 'Cara Diaz' })
        open()
        await user.type(await screen.findByLabelText('Your name'), 'Cara Diaz')
        expect(mocks.post).not.toHaveBeenCalled()
        await user.click(screen.getByRole('button', { name: 'Save name' }))
        expect(await screen.findByText(/what is 2 \+ 2/i)).toBeInTheDocument()
        expect(screen.getByText('Cara Diaz')).toBeInTheDocument()
    })

    it('opens one question from a report, then returns to the courses', async () => {
        const user = userEvent.setup()
        open('/teacher-review?question=q1')
        await screen.findByText(/what is 2 \+ 2/i)
        expect(mocks.get).toHaveBeenCalledWith('/content-review/questions/q1')
        await user.click(screen.getByRole('button', { name: 'Approve' }))
        expect(await screen.findByRole('heading', { name: /choose a course/i })).toBeInTheDocument()
    })

    it.each([['user', false], ['reviewer', true], ['admin', true]])('page access for %s is %s', (role, allowed) => {
        mocks.auth = { user: { role }, isAuthenticated: true, loading: false }
        render(
            <MemoryRouter initialEntries={['/check']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <Routes>
                    <Route path="/" element={<p>Home</p>} />
                    <Route path="/check" element={<ProtectedRoute roles={['reviewer', 'admin']}><p>Checking</p></ProtectedRoute>} />
                </Routes>
            </MemoryRouter>
        )
        expect(screen.getByText(allowed ? 'Checking' : 'Home')).toBeInTheDocument()
    })
})

describe('teacher lesson checking', () => {
    const lesson = {
        id: 'l1', version: 2, title: 'Adding up', summary: 'How to add.', topic: 'Adding', course: 'Maths', courseId: 'c1', level: 'Level 1', reviewedBy: null,
        blocks: [
            { type: 'heading', content: 'Start here' },
            { type: 'paragraph', content: 'Two and two make five.' },
            { type: 'list', items: ['One', 'Two'] },
            { type: 'paragraph', content: 'An extra part.' },
        ],
        editableFields: {
            heading: [{ name: 'content', kind: 'text', label: 'Heading' }],
            paragraph: [{ name: 'content', kind: 'text', label: 'Paragraph' }],
            list: [{ name: 'items', kind: 'lines', label: 'List, one point per line' }],
        },
    }
    const second = { ...lesson, id: 'l2', title: 'Taking away' }
    const listed = [
        { id: 'l1', title: 'Adding up', status: 'waiting', reviewedBy: null, topic: { id: 't1', title: 'Adding' } },
        { id: 'l3', title: 'Doubling', status: 'approved', reviewedBy: 'Ben Cole', topic: { id: 't1', title: 'Adding' } },
    ]

    beforeEach(() => {
        vi.resetAllMocks()
        mocks.get.mockImplementation(async (path) => {
            if (path === '/content-review/summary') return summary
            if (path.startsWith('/content-review/lessons?')) return { lessons: listed }
            return { lesson: path.endsWith('l2') ? second : lesson }
        })
    })

    it('goes from the lesson list to a lesson, approves it and opens the next', async () => {
        const user = userEvent.setup()
        mocks.post.mockResolvedValue({ action: 'approved', nextLessonId: 'l2' })
        open('/teacher-review')
        await user.click(await screen.findByRole('button', { name: 'Lessons' }))
        await user.click(screen.getByRole('button', { name: /maths.*2 of 3 lessons to check/i }))
        expect(await screen.findByRole('button', { name: /doubling.*approved by ben cole/i })).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: /adding up.*to check/i }))
        expect(await screen.findByText('Two and two make five.')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Approve lesson' }))
        expect(await screen.findByRole('heading', { name: 'Taking away' })).toBeInTheDocument()
        expect(mocks.post).toHaveBeenCalledWith('/content-review/lessons/l1', { version: 2, decision: 'approve' })
    })

    it('sends only what changed: edits, additions and removals', async () => {
        const user = userEvent.setup()
        mocks.post.mockResolvedValue({ action: 'saved', lesson: { ...lesson, version: 3 } })
        open('/teacher-review?kind=lessons&course=c1&lesson=l1')
        await user.click(await screen.findByRole('button', { name: 'Edit part 2' }))
        const box = screen.getByLabelText('Paragraph')
        await user.clear(box)
        await user.paste('Two and two make four.')
        await user.click(screen.getByRole('button', { name: 'Add a paragraph below' }))
        await user.click(screen.getByLabelText('Paragraph'))
        await user.paste('Try it yourself.')
        await user.click(screen.getByRole('button', { name: 'Done' }))
        await user.click(screen.getByRole('button', { name: 'Edit part 4' }))
        await user.type(screen.getByLabelText('List, one point per line'), '{enter}Three')
        await user.click(screen.getByRole('button', { name: 'Done' }))
        await user.click(screen.getByRole('button', { name: 'Edit part 5' }))
        await user.click(screen.getByRole('button', { name: 'Remove this part' }))
        expect(screen.getByText(/will be removed/i)).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Pass to the admin' })).toBeNull()

        await user.click(screen.getByRole('button', { name: 'Save and finish later' }))
        expect(mocks.post).toHaveBeenCalledWith('/content-review/lessons/l1', {
            version: 2,
            decision: 'save',
            edits: {
                blocks: [
                    { from: 0 },
                    { from: 1, fields: { content: 'Two and two make four.' } },
                    { from: null, fields: { content: 'Try it yourself.' } },
                    { from: 2, fields: { items: ['One', 'Two', 'Three'] } },
                ],
            },
        })
        expect(await screen.findByRole('button', { name: 'Approve lesson' })).toBeInTheDocument()
    })

    it('keeps the changes when saving fails, and can undo them', async () => {
        const user = userEvent.setup()
        mocks.post.mockRejectedValue({ userMessage: 'Someone else has just changed this lesson.' })
        open('/teacher-review?kind=lessons&course=c1&lesson=l1')
        await user.click(await screen.findByRole('button', { name: 'Edit the title and summary' }))
        await user.type(screen.getByLabelText('Lesson title'), ' again')
        await user.click(screen.getByRole('button', { name: 'Done' }))
        await user.click(screen.getByRole('button', { name: 'Save and approve' }))
        await waitFor(() => expect(mocks.error).toHaveBeenCalled())
        expect(screen.getByRole('heading', { name: 'Adding up again' })).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Undo my changes' }))
        expect(screen.getByRole('heading', { name: 'Adding up' })).toBeInTheDocument()
    })
})

describe('admin side of question checking', () => {
    beforeEach(() => vi.resetAllMocks())

    it('makes a teacher a reviewer after a second click', async () => {
        const user = userEvent.setup()
        mocks.get.mockResolvedValue({
            users: [
                { id: 'u1', email: 'teacher@example.com', displayName: 'Asha', role: 'user', createdAt: '2026-12-01' },
                { id: 'u2', email: 'admin@example.com', displayName: null, role: 'admin', createdAt: '2026-12-01' },
            ],
            pagination: { pages: 1 },
        })
        mocks.put.mockResolvedValue({})
        render(<Users />)
        await user.click(await screen.findByRole('button', { name: 'Make reviewer: teacher@example.com' }))
        expect(mocks.put).not.toHaveBeenCalled()
        await user.click(screen.getByRole('button', { name: 'Yes, allow' }))
        expect(mocks.put).toHaveBeenCalledWith('/admin/users/u1/role', { role: 'reviewer' })
        expect(await screen.findByRole('button', { name: 'Remove reviewer: teacher@example.com' })).toBeInTheDocument()
        expect(within(screen.getByText('admin@example.com').closest('tr')).queryByRole('button')).toBeNull()
    })

    it('sends the report status in the shape the server reads', async () => {
        const user = userEvent.setup()
        mocks.get.mockImplementation(async (path) => (path === '/admin/lesson-flags' ? {
            flags: [{ id: 'f1', note: 'Needs an example', reviewerName: 'Asha Khan', createdAt: '2026-12-01', lesson: { id: 'l1', title: 'Adding up', topic: { title: 'Adding', track: { title: 'Maths' } } } }],
        } : {
            reports: [{ id: 'r1', reason: 'other', createdAt: '2026-12-01', question: { id: 'q1', prompt: 'A question', isPublished: true } }],
            pagination: { pages: 1 },
        }))
        mocks.put.mockResolvedValue({})
        render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><QuestionReports /></MemoryRouter>)
        expect(await screen.findByRole('link', { name: 'Open question' })).toHaveAttribute('href', '/teacher-review?question=q1')
        await user.click(within(screen.getByRole('article')).getByRole('button', { name: 'Fixed' }))
        expect(mocks.put).toHaveBeenCalledWith('/admin/question-reports/r1', { status: 'fixed' })

        expect(screen.getByRole('link', { name: 'Open lesson' })).toHaveAttribute('href', '/teacher-review?lesson=l1')
        await user.click(screen.getByRole('button', { name: 'Dealt with' }))
        expect(mocks.put).toHaveBeenLastCalledWith('/admin/lesson-flags/f1', {})
        await waitFor(() => expect(screen.queryByText('Needs an example')).toBeNull())
    })
})

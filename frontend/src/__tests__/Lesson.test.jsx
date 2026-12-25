import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../lib/api'
import { localLearnerProgressStore, resetLearnerProgressForTests } from '../lib/learnerProgress'
import Lesson from '../pages/Lesson'

vi.mock('../lib/api', () => ({ api: vi.fn() }))
vi.mock('../lib/usage', () => ({ recordUse: vi.fn() }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ isAuthenticated: false }) }))
vi.mock('../components/ListenButton', () => ({ default: () => null }))

const openLesson = () => render(
    <MemoryRouter initialEntries={['/lesson/cells']}>
        <Routes><Route path="/lesson/:id" element={<Lesson />} /></Routes>
    </MemoryRouter>
)

describe('Guest lesson', () => {
    beforeEach(async () => {
        await resetLearnerProgressForTests()
        api.mockClear().mockResolvedValue({
            id: 'cells', title: 'Cells', estMinutes: 15,
            track: { id: 'biology', slug: 'gcse-biology', title: 'GCSE Biology', lessonCount: 2 },
            topic: {
                id: 'cell-biology', title: 'Cell Biology', ukLevel: 'L2',
                lessons: [{ id: 'cells' }, { id: 'microscopes' }], nextLesson: { id: 'microscopes' },
            },
            contentBlocks: [
                { type: 'heading', content: 'Inside a cell' },
                { type: 'paragraph', content: 'Animal cells have a cell membrane.' },
            ],
        })
    })

    it('places the only completion action and next steps after the teaching text', async () => {
        openLesson()
        const paragraph = await screen.findByText('Animal cells have a cell membrane.')
        const finish = screen.getByRole('region', { name: 'Finish this lesson' })
        expect(paragraph.compareDocumentPosition(finish) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
        expect(finish).toContainElement(screen.getByRole('button', { name: 'Mark lesson complete' }))
        expect(within(finish).getByRole('link', { name: 'Next lesson' })).toHaveAttribute('href', '/lesson/microscopes')
        expect(within(finish).getByRole('link', { name: 'Practice this topic' })).toHaveAttribute('href', '/practice/cell-biology')
    })

    it('restores completion and bookmark on reopening without an account', async () => {
        const firstVisit = openLesson()
        fireEvent.click(await screen.findByRole('button', { name: 'Bookmark' }))
        expect(await screen.findByRole('button', { name: 'Remove bookmark' })).toHaveAttribute('aria-pressed', 'true')
        fireEvent.click(screen.getByRole('button', { name: 'Mark lesson complete' }))
        expect(await screen.findByRole('status')).toHaveTextContent('saved on this device')
        expect((await localLearnerProgressStore.getLessonProgress('cells')).completed).toBe(true)
        firstVisit.unmount()
        openLesson()
        expect(await screen.findByRole('button', { name: 'Lesson completed' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Remove bookmark' })).toHaveAttribute('aria-pressed', 'true')
        expect(api.mock.calls).toEqual([['/lessons/cells'], ['/lessons/cells']])
    })
})

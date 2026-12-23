import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ api: vi.fn(), get: vi.fn(), auth: { user: null, loading: true } }))
vi.mock('../lib/api', () => ({ api: mocks.api, apiGet: mocks.get, getUserMessage: (error) => error.userMessage }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => mocks.auth }))

const sent = () => mocks.api.mock.calls.map(([path, options]) => [path, options.body])

describe('usage counting', () => {
    let usage
    let UsageCounter

    beforeEach(async () => {
        vi.resetAllMocks()
        vi.resetModules()
        mocks.api.mockResolvedValue(null)
        mocks.auth = { user: null, loading: true }
        usage = await import('../lib/usage')
        UsageCounter = (await import('../components/UsageCounter')).default
    })

    it('waits for the sign-in check, then counts a guest once', () => {
        const view = render(<UsageCounter />)
        usage.recordUse('lesson', 'maths')
        expect(sent()).toEqual([])
        mocks.auth = { user: null, loading: false }
        view.rerender(<UsageCounter />)
        expect(sent()).toEqual([['/usage', { event: 'lesson', track: 'maths' }], ['/usage', { event: 'visit' }]])
        mocks.auth = { user: { role: 'user' }, loading: false }
        view.rerender(<UsageCounter />)
        expect(sent()).toHaveLength(2)
    })

    it.each(['admin', 'reviewer', 'org_admin'])('never counts a %s', (role) => {
        const view = render(<UsageCounter />)
        usage.recordUse('lesson', 'maths')
        mocks.auth = { user: { role }, loading: false }
        view.rerender(<UsageCounter />)
        usage.recordUse('lesson', 'maths')
        expect(sent()).toEqual([])
    })

    it('does not count a refresh as a new visit', () => {
        const entries = vi.spyOn(performance, 'getEntriesByType')
        entries.mockReturnValue([{ type: 'navigate' }])
        expect(usage.isNewVisit()).toBe(true)
        entries.mockReturnValue([{ type: 'reload' }])
        expect(usage.isNewVisit()).toBe(false)
        entries.mockRestore()
    })

    it('counts one start and one finish for a set of questions', () => {
        usage.setCounting(true)
        const answered = usage.createPracticeCounter('maths')
        answered(false)
        answered(false)
        answered(true)
        answered(true)
        expect(sent().map(([, body]) => body.event)).toEqual(['practice_start', 'practice_finish'])
    })
})

describe('site use page', () => {
    const empty = { visit: 0, lesson: 0, practice_start: 0, practice_finish: 0, signup: 0 }
    const report = {
        countingSince: '2026-12-22',
        totals: { ...empty, visit: 1204, lesson: 3 },
        daily: [{ day: '2026-12-22', ...empty, visit: 1203 }, { day: '2026-12-23', ...empty, visit: 1, lesson: 3 }],
        courses: [{ id: 't1', title: 'GCSE Maths', lesson: 3, practice_start: 0, practice_finish: 0 }],
    }

    beforeEach(() => { vi.resetAllMocks() })

    it('shows totals, switches the chart and changes the period', async () => {
        const user = userEvent.setup()
        mocks.get.mockResolvedValue(report)
        const { default: SiteUse } = await import('../pages/admin/SiteUse')
        render(<SiteUse />)
        expect(await screen.findByText('1,204')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Wednesday 23 December: 1 visit' })).toBeInTheDocument()
        screen.getByRole('button', { name: 'Wednesday 23 December: 1 visit' }).focus()
        await user.keyboard('{ArrowLeft}')
        expect(screen.getByRole('button', { name: 'Tuesday 22 December: 1,203 visits' })).toHaveFocus()
        expect(screen.getByText('1,203 visits')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: /lessons opened/i, pressed: false }))
        expect(screen.getByRole('button', { name: 'Wednesday 23 December: 3 lessons opened' })).toBeInTheDocument()
        expect(screen.getByRole('rowheader', { name: 'GCSE Maths' })).toBeInTheDocument()
        await user.selectOptions(screen.getByLabelText('Period'), '7')
        await waitFor(() => expect(mocks.get).toHaveBeenLastCalledWith('/admin/site-use?days=7'))
    })

    it('says so when nothing has been counted, and when loading fails', async () => {
        const { default: SiteUse } = await import('../pages/admin/SiteUse')
        mocks.get.mockResolvedValue({ ...report, countingSince: null, totals: empty, courses: [] })
        const view = render(<SiteUse />)
        expect(await screen.findByText(/no visits, lessons or practice counted yet/i)).toBeInTheDocument()
        view.unmount()
        mocks.get.mockRejectedValue({ userMessage: 'Please try again shortly.' })
        render(<SiteUse />)
        expect(await screen.findByRole('alert')).toHaveTextContent('Please try again shortly.')
    })
})

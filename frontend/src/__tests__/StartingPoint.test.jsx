import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
    checkHealth: vi.fn(),
    getOnboardingRecommendation: vi.fn(),
    getOnboardingStatus: vi.fn(),
    completeOnboarding: vi.fn(),
}))

vi.mock('../lib/api', () => mocks)
vi.mock('../context/AuthContext', () => ({
    useAuth: () => ({ user: null, checkAuth: vi.fn() }),
}))
vi.mock('../components/diagnostic/DiagnosticModal', () => ({ default: () => null }))

import StartingPoint from '../pages/StartingPoint'

function LocationProbe() {
    const location = useLocation()
    return <div data-testid="location">{`${location.pathname}${location.hash}`}</div>
}

async function answer(user, { goal = /digital confidence/i } = {}) {
    if (goal) await user.click(screen.getByRole('button', { name: goal }))
    await user.click(screen.getByRole('button', { name: /^building/i }))
    await user.click(screen.getByRole('button', { name: /1 to 3 hours/i }))
}

describe('StartingPoint recommendation', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mocks.checkHealth.mockResolvedValue({ status: 'ok' })
        mocks.getOnboardingRecommendation.mockResolvedValue({
            message: 'AdultEdu recommends starting with Digital Confidence.',
            recommendedPathway: {
                id: 'track-1',
                slug: 'digital-confidence',
                title: 'Digital Confidence',
                description: 'A calm route into everyday digital tasks.',
                reasons: ['Matches your goal'],
                expectedStudyMinutes: 60,
                questionCount: 10,
            },
            alternativePathways: [],
        })
        window.HTMLElement.prototype.scrollIntoView = vi.fn()
    })

    it('reveals the recommendation when the learner requests it', async () => {
        const user = userEvent.setup()
        render(
            <MemoryRouter initialEntries={['/start']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <StartingPoint />
            </MemoryRouter>
        )

        await answer(user)
        await user.click(screen.getByRole('button', { name: /show me where to start/i }))

        expect(await screen.findByRole('heading', { name: /recommends starting with digital confidence/i })).toBeInTheDocument()
        expect(window.HTMLElement.prototype.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
    })

    it('lets a guest open the recommended pathway without registering', async () => {
        const user = userEvent.setup()
        render(
            <MemoryRouter initialEntries={['/start']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <Routes>
                    <Route path="/start" element={<StartingPoint />} />
                    <Route path="/track/:slug" element={<LocationProbe />} />
                </Routes>
            </MemoryRouter>
        )

        await answer(user)
        await user.click(screen.getByRole('button', { name: /show me where to start/i }))
        await user.click(await screen.findByRole('button', { name: /start this course/i }))

        expect(screen.getByTestId('location')).toHaveTextContent('/track/digital-confidence#topic-outline')
    })

    it('asks for a subject only when preparing for a qualification, and sends it', async () => {
        const user = userEvent.setup()
        render(
            <MemoryRouter initialEntries={['/start']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <StartingPoint />
            </MemoryRouter>
        )
        expect(screen.queryByRole('region', { name: /which subject/i })).not.toBeInTheDocument()

        await answer(user, { goal: /qualification preparation/i })
        await user.click(screen.getByRole('button', { name: /show me where to start/i }))
        expect(screen.getByRole('alert')).toHaveTextContent(/choose a subject/i)
        expect(mocks.getOnboardingRecommendation).not.toHaveBeenCalled()

        await user.click(screen.getByRole('button', { name: 'Biology' }))
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: /show me where to start/i }))
        await screen.findByRole('heading', { name: /recommends starting/i })
        expect(mocks.getOnboardingRecommendation).toHaveBeenCalledWith(expect.objectContaining({ primaryGoal: 'qualification-prep', subject: 'biology' }))
    })

    it('starts with nothing chosen, and says which question still needs an answer', async () => {
        const user = userEvent.setup()
        render(
            <MemoryRouter initialEntries={['/start']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <StartingPoint />
            </MemoryRouter>
        )
        expect(screen.queryAllByRole('button', { pressed: true })).toHaveLength(0)

        const go = screen.getByRole('button', { name: /show me where to start/i })
        await user.click(go)
        expect(screen.getByRole('alert')).toHaveTextContent('Choose an answer to question 1.')
        await user.click(screen.getByRole('button', { name: /life in the uk/i }))
        await user.click(go)
        expect(screen.getByRole('alert')).toHaveTextContent('Choose an answer to question 2.')
        expect(mocks.getOnboardingRecommendation).not.toHaveBeenCalled()
    })
})

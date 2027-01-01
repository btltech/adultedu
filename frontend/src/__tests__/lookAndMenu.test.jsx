import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: null, isAuthenticated: false }) }))
vi.mock('../components/Header', () => ({ default: () => null }))
vi.mock('../components/Footer', () => ({ default: () => null }))
vi.mock('../components/EmailVerificationBanner', () => ({ default: () => null }))
vi.mock('../components/LearnerStorageStatus', () => ({ default: () => null }))

import DisplayPreferences from '../components/DisplayPreferences'
import MainLayout from '../layouts/MainLayout'
import { courseIcons } from '../lib/courseIcons'
import { themeVariables } from '../../palette.js'

const open = (path) => render(<RouterProvider router={createMemoryRouter([{ path: '*', element: <MainLayout /> }], { initialEntries: [path] })} />)
const luminance = (rgb) => rgb.split(' ').map((part) => part / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0)
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }

describe('the menu at the bottom of a phone', () => {
    beforeEach(() => { window.scrollTo = vi.fn() })
    const menu = () => screen.queryByRole('link', { name: 'Home' })
    it('is there on ordinary pages', () => { open('/tracks'); expect(menu()).toBeInTheDocument() })
    it('is out of the way in practice', () => { open('/practice/topic-1'); expect(menu()).not.toBeInTheDocument() })
})

describe('the light look', () => {
    it('is chosen in display settings and remembered', async () => {
        const user = userEvent.setup()
        render(<DisplayPreferences isOpen onClose={() => {}} />)
        await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'))
        await user.click(screen.getByRole('button', { name: 'Light' }))
        expect(document.documentElement.dataset.theme).toBe('light')
        expect(screen.getByRole('button', { name: 'Light' })).toHaveAttribute('aria-pressed', 'true')
    })

    it.each(Object.keys(themeVariables))('keeps every text shade readable in %s', (look) => {
        const colours = { ...themeVariables[':root'], ...themeVariables[look] }
        const words = ['dark', 'primary', 'accent', 'amber', 'red', 'emerald'].flatMap((name) => [200, 300, 400].map((shade) => `--${name}-${shade}`)).concat('--dark-50', '--dark-100', '--dark-500')
        for (const page of ['--dark-900', '--dark-950']) for (const word of words) expect(contrast(colours[word], colours[page]), `${word} on ${page}`).toBeGreaterThan(4.5)
    })
})

it('gives each course its own picture', () => {
    expect(new Set(Object.values(courseIcons)).size).toBe(Object.keys(courseIcons).length)
})

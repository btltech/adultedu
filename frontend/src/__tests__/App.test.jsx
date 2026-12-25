import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import App from '../App'

// Mock the AuthContext
vi.mock('../context/AuthContext', () => ({
    AuthProvider: ({ children }) => <div>{children}</div>,
    useAuth: () => ({ user: null, loading: false })
}))

// Mock API to prevent calls
vi.mock('../lib/api', () => ({
    api: vi.fn().mockResolvedValue(null),
    checkHealth: vi.fn().mockResolvedValue({ status: 'ok' }),
    getTracks: vi.fn().mockResolvedValue([]),
}))

describe('App', () => {
    it('renders home hero copy', async () => {
        render(<App />)
        expect(await screen.findByRole('heading', { name: /free gcse, functional skills and life in the uk practice/i })).toBeInTheDocument()
    })
})

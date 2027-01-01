import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ExampleBox from '../components/lesson/ExampleBox'
import { hangOf, isTable } from '../lib/exampleLines'

describe('example boxes on a phone', () => {
    it('keeps a table in columns and lets everything else wrap', () => {
        expect(isTable('Fraction   Decimal   Percentage\n  1/2       0.5        50%')).toBe(true)
        expect(isTable('4 = 000001 | 00 | yes\n6 = 000001 | 10 | no')).toBe(true)
        expect(isTable('Rate:            £113.60 ÷ 8 = £14.20 per hour\nPay for 30 h:    30 × £14.20')).toBe(false)
        expect(isTable('if (a || b) {\n  return a || b\n}')).toBe(false)
    })

    it('sets a wrapped line in under its own text', () => {
        expect(hangOf('Link:   dr/dt = dV/dt')).toBe(8)
        expect(hangOf('    return total')).toBe(6)
        expect(hangOf('A very long label here      value')).toBe(2)
    })

    it('says that a wide table scrolls', () => {
        render(<ExampleBox content={'Name of the plant   Height in cm   Leaves\nSunflower   120   14'} />)
        expect(screen.getByText(/swipe the table sideways/i)).toBeInTheDocument()
    })
})

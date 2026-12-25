import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import LessonBlock from '../components/lesson/LessonBlock'

describe('verse and quoted paragraphs in a lesson', () => {
    it('shows each line of verse on its own, set in where the poem is, and lets long lines wrap', () => {
        const { container } = render(<LessonBlock block={{ type: 'code', wrap: true, content: 'A first line of verse,\n  a second line set in\n\nA new verse' }} />)
        const lines = [...container.querySelectorAll('p')]
        expect(lines.map((line) => line.textContent)).toEqual(['A first line of verse,', 'a second line set in', 'A new verse'])
        expect(lines[1].style.paddingLeft).toBe('2.5em')
        expect(lines[0].style.textIndent).toBe('-1.5em')
        expect(container.querySelector('pre')).toBeNull()
    })

    it('shows a paragraph without setting any of it in', () => {
        render(<LessonBlock block={{ type: 'code', wrap: true, content: 'One quoted paragraph.' }} />)
        expect(screen.getByText('One quoted paragraph.').style.paddingLeft).toBe('0em')
    })

    it('keeps tables and sums exactly as typed', () => {
        const { container } = render(<LessonBlock block={{ type: 'code', content: 'Year   Total\n2024   12' }} />)
        expect(container.querySelector('pre').textContent).toBe('Year   Total\n2024   12')
    })
})

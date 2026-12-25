import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import LessonBlock from '../components/lesson/LessonBlock'
import { lessonToSentences } from '../lib/speech/speakable'

const block = { type: 'file', file: '/practice-files/off2-shop-sales.xlsx', content: 'A week of sales for a small shop.' }

describe('a practice file in a lesson', () => {
    it('says what the file is and lets the learner download it', () => {
        render(<LessonBlock block={block} />)
        expect(screen.getByText('A week of sales for a small shop.')).toBeInTheDocument()
        const link = screen.getByRole('link', { name: 'Download off2-shop-sales.xlsx' })
        expect(link).toHaveAttribute('href', '/practice-files/off2-shop-sales.xlsx')
        expect(link).toHaveAttribute('download', 'off2-shop-sales.xlsx')
    })

    it.each(['https://example.com/a.xlsx', '/practice-files/../a.xlsx', '/practice-files/a.exe', undefined])('offers no download for %s', (file) => {
        render(<LessonBlock block={{ ...block, file }} />)
        expect(screen.queryByRole('link')).toBeNull()
        expect(screen.getByText('A week of sales for a small shop.')).toBeInTheDocument()
    })

    it('is read aloud with the rest of the lesson', () => {
        expect(lessonToSentences({ contentBlocks: [block] })).toEqual(['Practice file: A week of sales for a small shop.'])
    })
})

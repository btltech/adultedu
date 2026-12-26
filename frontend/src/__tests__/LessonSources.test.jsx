import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import LessonBlock from '../components/lesson/LessonBlock'
import { recordedText } from '../lib/speech/recordingKey'
import { lessonToSentences } from '../lib/speech/speakable'

const sources = {
    type: 'sources',
    checked: 'December 2026',
    note: 'Amounts can change.',
    items: [{ title: 'GOV.UK: Income Tax rates', url: 'https://www.gov.uk/income-tax-rates' }],
}

describe('lesson sources', () => {
    it('shows when the facts were checked and links to the official page', () => {
        render(<LessonBlock block={sources} index={0} />)
        expect(screen.getByText(/Main facts last checked: December 2026/)).toBeInTheDocument()
        expect(screen.getByRole('link', { name: /Income Tax rates/ })).toHaveAttribute('href', 'https://www.gov.uk/income-tax-rates')
    })

    it('is not read aloud, so the recording still matches the lesson', () => {
        const lesson = { title: 'Tax', summary: '', contentBlocks: [{ type: 'paragraph', content: 'Tax pays for services.' }] }
        const withSources = { ...lesson, contentBlocks: [...lesson.contentBlocks, sources] }
        expect(recordedText(withSources)).toBe(recordedText(lesson))
        expect(lessonToSentences(withSources)).toEqual(lessonToSentences(lesson))
    })
})

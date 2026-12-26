import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import LessonBlock from '../components/lesson/LessonBlock'
import QuestionPicture from '../components/QuestionPicture'
import { lessonToSentences } from '../lib/speech/speakable'

const figure = { type: 'figure', src: '/figures/gm4-triangle.svg', alt: 'A triangle with angles 50° and 60°.', caption: 'Not drawn accurately' }

describe('pictures', () => {
    it('shows a lesson diagram with its description and caption', () => {
        render(<LessonBlock block={figure} index={0} />)
        expect(screen.getByRole('img', { name: figure.alt })).toHaveAttribute('src', figure.src)
        expect(screen.getByText('Not drawn accurately')).toBeInTheDocument()
    })

    it('can be enlarged, and made to fit again', () => {
        render(<LessonBlock block={figure} index={0} />)
        fireEvent.click(screen.getByRole('button', { name: 'Enlarge picture' }))
        expect(screen.getByRole('img', { name: figure.alt }).className).toContain('max-w-none')
        fireEvent.click(screen.getByRole('button', { name: 'Fit picture to screen' }))
        expect(screen.getByRole('img', { name: figure.alt }).className).not.toContain('max-w-none')
    })

    it('enlarges the part that was tapped', () => {
        render(<LessonBlock block={figure} index={0} />)
        const picture = screen.getByRole('img', { name: figure.alt })
        const frame = picture.parentElement
        Object.defineProperty(frame, 'scrollWidth', { value: 700 })
        Object.defineProperty(frame, 'clientWidth', { value: 350 })
        picture.getBoundingClientRect = () => ({ left: 0, width: 350 })
        fireEvent.click(picture, { clientX: 210 })
        expect(picture.className).toContain('max-w-none')
        expect(frame.scrollLeft).toBe(245)
        fireEvent.click(picture)
        expect(picture.className).not.toContain('max-w-none')
    })

    it('reads a diagram’s description aloud', () => {
        expect(lessonToSentences({ title: 'Angles', contentBlocks: [figure] })).toContain('Picture: A triangle with angles 50 degrees and 60 degrees.')
    })

    it('describes a question’s picture, and shows nothing when there is none', () => {
        const { container, rerender } = render(<QuestionPicture question={{ prompt: 'How many?' }} />)
        expect(container).toBeEmptyDOMElement()
        rerender(<QuestionPicture question={{ prompt: 'How many?', imageUrl: '/figures/a.svg', imageAlt: 'Bars: Mon 4, Tue 7.' }} />)
        expect(screen.getByRole('img', { name: 'Bars: Mon 4, Tue 7.' })).toHaveAttribute('src', '/figures/a.svg')
        rerender(<QuestionPicture question={{ prompt: 'How many?', imageUrl: '/figures/a.svg' }} />)
        expect(screen.getByRole('img', { name: 'Picture for: How many?' })).toBeInTheDocument()
    })
})

import { describe, expect, it } from 'vitest'
import { AI_ROUTE, getPathwayGuidance, isAiCourse } from '../lib/pathwayGuidance'

describe('The AI course route', () => {
    const courses = AI_ROUTE.map(({ slug }) => slug).filter(isAiCourse)

    it('keeps all five AI courses, and puts coding before the courses that need it', () => {
        expect(courses).toEqual(['ai-for-everyone', 'ai-at-work', 'intro-to-ai', 'machine-learning-python', 'building-with-ai'])
        const order = AI_ROUTE.map(({ slug }) => slug)
        expect(order.indexOf('python-foundations')).toBeLessThan(order.indexOf('machine-learning-python'))
        expect(isAiCourse('python-foundations')).toBe(false)
        expect(isAiCourse('gcse-maths')).toBe(false)
    })

    it('says who each course is for and never sends a learner back to the same course', () => {
        for (const slug of courses) {
            const guidance = getPathwayGuidance({ slug, category: 'tech' })
            expect(guidance.nextSteps.every((step) => step.slug && step.slug !== slug)).toBe(true)
            expect(guidance.audience).not.toBe(getPathwayGuidance({ slug: 'other', category: 'tech' }).audience)
        }
    })
})

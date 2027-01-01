import { describe, expect, it } from 'vitest'
import { describeActivity, friendlyDay, groupActivity } from '../lib/activityWords'

describe('recent activity in words', () => {
    it('names the lesson, also for records made before the name was kept', () => {
        expect(describeActivity({ type: 'lesson_started', metadata: { title: 'Fractions' } })).toBe('Opened Fractions')
        expect(describeActivity({ type: 'lesson_completed', metadata: { lessonId: 'a' } }, { lessons: [{ lessonId: 'a', lessonTitle: 'Cells' }] })).toBe('Finished Cells')
        expect(describeActivity({ type: 'practice_answered', metadata: { topicId: 't' } }, { attempts: [{ topicId: 't', topicTitle: 'Ratio' }] })).toBe('Practised Ratio')
    })

    it('never borrows a name from an unrelated record', () => {
        expect(describeActivity({ type: 'lesson_started' }, { lessons: [{ lessonTitle: 'Cells' }] })).toBe('Opened a lesson')
        expect(describeActivity({ type: 'something_new', metadata: {} })).toBe('Studied')
    })

    it('puts a run of the same thing on one line', () => {
        const row = (text, day = 'Today') => ({ text, day })
        expect(groupActivity([row('a'), row('a'), row('b'), row('a')]).map(({ text, count }) => [text, count])).toEqual([['a', 2], ['b', 1], ['a', 1]])
        expect(groupActivity([row('a'), row('a', 'Yesterday')])).toHaveLength(2)
    })

    it('gives days people use', () => {
        const now = new Date(2027, 0, 1, 9)
        expect(friendlyDay(new Date(2027, 0, 1, 1), now)).toBe('Today')
        expect(friendlyDay(new Date(2026, 11, 31, 23), now)).toBe('Yesterday')
        expect(friendlyDay(new Date(2026, 11, 3), now)).toBe('3 December 2026')
        expect(friendlyDay('not a date', now)).toBe('')
    })
})

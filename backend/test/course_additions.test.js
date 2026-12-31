import { expect } from 'chai'
import { fingerprint, fixedId, placed, planCourse, withActivities, withPlainWords } from '../src/lib/courseAdditions.js'

const levels = [{ code: 'L2', id: 'level-2' }]
const closing = { type: 'writing_activity', title: 'Last task' }
const activity = { type: 'interactive', widget: 'decision-lab', title: 'New' }
const course = () => ({
    topics: [
        { id: 't1', title: 'First', ukLevelId: 'level-2', lessons: [{ id: 'a', title: 'A', version: 3, contentBlocks: JSON.stringify([{ type: 'paragraph', content: 'Hello' }, closing]) }, { id: 'b', title: 'B', version: 1, contentBlocks: '[]' }] },
        { id: 't2', title: 'Second', ukLevelId: 'level-2', lessons: [] },
    ],
})
const question = { prompt: 'Why?', options: ['1', '2', '3', '4'], correct: 2, explanation: 'Because.', difficulty: 2, objective: 'Say why' }
const spec = {
    track: 'ai-at-work',
    newTopics: [{ key: 'auto', title: 'Automating', description: 'Rules', level: 'L2', after: 'First' }],
    newLessons: [
        { key: 'one', topic: 'Automating', after: null, title: 'One', summary: 'S', estMinutes: 20, blocks: [closing], questions: [question] },
        { key: 'two', topic: 'First', after: 'A', title: 'Two', summary: 'S', estMinutes: 20, blocks: [closing], questions: [] },
    ],
    inserts: [{ lessonId: 'a', lessonTitle: 'A', block: activity }],
}

describe('Adding lessons and activities to a course', () => {
    it('puts an activity before the closing task and keeps the learner’s draft where it was', () => {
        const once = withActivities([{ type: 'paragraph', content: 'Hello' }, closing], [activity], 'x')
        expect(once.map(({ title, content }) => title || content)).to.deep.equal(['Hello', 'New', 'Last task'])
        expect(once[2].key).to.equal('1')
        expect(withActivities(once, [activity], 'x')).to.deep.equal(once)
        expect(withActivities([{ type: 'paragraph', content: 'No task' }], [activity], 'x')).to.equal(null)
    })

    it('places items after a named one, in the same order each time', () => {
        const added = [{ id: 'n1', title: 'N1', after: 'A' }, { id: 'n2', title: 'N2', after: 'N1' }, { id: 'n3', title: 'N3' }]
        const once = placed([{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }], added)
        expect(once.map(({ id }) => id)).to.deep.equal(['a', 'n1', 'n2', 'b', 'n3'])
        expect(placed(once, added).map(({ id }) => id)).to.deep.equal(['a', 'n1', 'n2', 'b', 'n3'])
        expect(() => placed([], [{ id: 'n', title: 'N', after: 'Gone' }])).to.throw('not there')
    })

    it('plans topics, lessons, questions and changes without touching anything else', () => {
        const plan = planCourse(spec, course(), levels)
        expect(plan.problems).to.deep.equal([])
        expect(plan.topicOrder.map(({ id }) => id)).to.deep.equal(['t1', fixedId('ai-at-work', 'topic', 'auto'), 't2'])
        expect(plan.updates.map(({ id, version }) => [id, version])).to.deep.equal([['a', 3]])
        expect(plan.lessonOrder.filter(({ id }) => ['a', 'b'].includes(id)).map(({ sortOrder }) => sortOrder)).to.deep.equal([0, 2])
        expect(plan.lessons[0].questions[0]).to.include({ answer: '2', ukLevelId: 'level-2', isPublished: true, lessonId: plan.lessons[0].id })
    })

    it('stops when a lesson has moved, been renamed or is already there', () => {
        const wrong = { ...spec, inserts: [{ lessonId: 'a', lessonTitle: 'Old name', block: activity }], newLessons: [{ ...spec.newLessons[0], topic: 'Gone' }, { ...spec.newLessons[1], title: 'B' }] }
        const { problems } = planCourse(wrong, course(), levels)
        expect(problems.join(' ')).to.include('Old name').and.include('"Gone"').and.include('already has a lesson called "B"')
    })

    it('swaps in plainer words, keeps the activities, and stops if the lesson was edited', () => {
        const hard = [{ type: 'paragraph', content: 'Utilise it' }, closing]
        const rewrite = { lessonId: 'a', lessonTitle: 'A', from: fingerprint(hard), summary: 'Short', blocks: [{ type: 'paragraph', content: 'Use it' }, { type: 'paragraph', content: 'Well' }, { ...closing, key: '1' }] }
        const live = withActivities(hard, [activity], 'x')
        const plain = withPlainWords(live, rewrite)
        expect(plain.map(({ title, content }) => title || content)).to.deep.equal(['Use it', 'Well', 'New', 'Last task'])
        expect(plain[3].key).to.equal('1')
        expect(withPlainWords(plain, rewrite)).to.equal(plain)
        expect(withPlainWords([{ type: 'paragraph', content: 'Edited' }, closing], rewrite)).to.equal(null)

        const track = course()
        track.topics[0].lessons[0].contentBlocks = JSON.stringify(hard)
        const both = { track: 'ai-at-work', rewrites: [rewrite], inserts: spec.inserts }
        const { problems, updates } = planCourse(both, track, levels)
        expect(problems).to.deep.equal([])
        expect(updates).to.have.length(1)
        expect(updates[0].summary).to.equal('Short')
        Object.assign(track.topics[0].lessons[0], updates[0])
        expect(planCourse(both, track, levels).updates).to.deep.equal([])
        track.topics[0].lessons[0].contentBlocks = JSON.stringify([{ type: 'paragraph', content: 'Edited' }, closing])
        expect(planCourse(both, track, levels).problems.join()).to.contain('edited since')
    })
})

import { expect } from 'chai'
import { getExamSubject, recommendTracks } from '../src/lib/learnerOnboarding.js'

const course = (slug, title, category, framework, minutes) => ({
    id: slug, slug, title, description: '', category,
    trackFrameworks: [{ framework: { id: framework, slug: framework, title: framework } }],
    topics: [{ lessons: [{ estMinutes: minutes }], _count: { questions: 500 } }],
})

// Shaped like the live courses: A-Level Maths is the shorter of the two maths courses.
const tracks = [
    course('a-level-maths', 'A-Level Maths', 'qual_prep', 'ALEVEL', 640),
    course('gcse-maths', 'GCSE Maths Preparation', 'qual_prep', 'GCSE', 800),
    course('functional-skills-maths', 'Functional Skills Maths', 'workplace', 'FS', 480),
    course('functional-skills-english', 'Functional Skills English', 'workplace', 'FS', 625),
    course('gcse-english-language', 'GCSE English Language', 'qual_prep', 'GCSE', 1160),
    course('gcse-english-literature', 'GCSE English Literature', 'qual_prep', 'GCSE', 700),
    course('gcse-biology', 'GCSE Biology', 'qual_prep', 'GCSE', 600),
    course('gcse-chemistry', 'GCSE Chemistry', 'qual_prep', 'GCSE', 650),
    course('gcse-history', 'GCSE History', 'qual_prep', 'GCSE', 800),
]
const rank = (options) => recommendTracks({ tracks, primaryGoal: 'qualification-prep', confidenceBefore: 3, weeklyTime: 'steady', ...options })
const suggest = (confidenceBefore, weeklyTime = 'steady') => rank({ confidenceBefore, weeklyTime })
    .map(({ slug }) => slug).filter((slug) => /maths|functional/.test(slug))

describe('Starting course for exam preparation', () => {
    for (const time of ['light', 'steady', 'focused']) {
        it(`fits the confidence the learner gave (${time})`, () => {
            for (const low of [1, 2]) {
                expect(suggest(low, time)[0]).to.match(/^functional-skills-/)
                expect(suggest(low, time).at(-1)).to.equal('a-level-maths')
            }
            expect(suggest(3, time)[0]).to.equal('gcse-maths')
            expect(suggest(3, time).at(-1)).to.equal('a-level-maths')
            for (const high of [4, 5]) expect(suggest(high, time).slice(0, 2)).to.deep.equal(['a-level-maths', 'gcse-maths'])
        })
    }

    it('starts with the subject the learner chose, at a level that fits', () => {
        const first = (subject, confidenceBefore) => rank({ subject, confidenceBefore })[0].slug
        expect([1, 3, 5].map((confidence) => first('maths', confidence))).to.deep.equal(['functional-skills-maths', 'gcse-maths', 'a-level-maths'])
        expect([1, 3, 5].map((confidence) => first('english', confidence))).to.deep.equal(['functional-skills-english', 'gcse-english-language', 'gcse-english-language'])
        for (const confidence of [1, 3, 5]) expect(first('history', confidence)).to.equal('gcse-history')
    })

    it('marks only the courses that go with the subject, and keeps every course choosable', () => {
        const ranked = rank({ subject: 'biology' })
        expect(ranked.filter(({ fitsSubject }) => fitsSubject).map(({ slug }) => slug)).to.deep.equal(['gcse-biology', 'gcse-chemistry'])
        expect(ranked[0].reasons[0]).to.equal('Covers biology, the subject you chose.')
        expect(ranked[1].reasons.join(' ')).to.not.contain('biology')
        expect(ranked).to.have.length(tracks.length)
    })

    it('falls back to the general order when no subject applies', () => {
        const general = rank({}).map(({ slug }) => slug)
        for (const subject of ['not-sure', '', null, 'constructor', 'geography']) expect(rank({ subject }).map(({ slug }) => slug), subject).to.deep.equal(general)
        expect(getExamSubject('tech-foundations', 'maths')).to.equal(null)
    })
})

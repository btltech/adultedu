import { expect } from 'chai'
import { recommendTracks } from '../src/lib/learnerOnboarding.js'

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
]
const suggest = (confidenceBefore, weeklyTime = 'steady') =>
    recommendTracks({ tracks, primaryGoal: 'qualification-prep', confidenceBefore, weeklyTime }).map(({ slug }) => slug)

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
})

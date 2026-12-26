import { expect } from 'chai'
import prisma from '../src/lib/db.js'
import { collectQuestionSignals, resolveSignalConfig } from '../src/lib/questionSignals.js'

const question = (id) => ({
    id,
    prompt: `Question ${id}`,
    options: JSON.stringify(['One', 'Two', 'Three', 'Four']),
    answer: '0',
    reviewStatus: 'legacy',
    version: 7,
    topic: { title: 'Topic', track: { slug: 'track' } },
})

// Everyone picks the same wrong option: two high signals, enough to quarantine.
const allWrong = (questionId) => Array.from({ length: 20 }, () => ({
    questionId, userId: null, isCorrect: false, userAnswer: '1', timeSpentSec: 30,
}))

const allRight = (questionId) => Array.from({ length: 20 }, () => ({
    questionId, userId: null, isCorrect: true, userAnswer: '0', timeSpentSec: 30,
}))

describe('question quarantine audit', () => {
    const original = {
        attempts: prisma.attempt.findMany,
        questions: prisma.question.findMany,
        update: prisma.question.updateMany,
        reports: prisma.questionReport.groupBy,
    }
    let updates

    function stub(ids, attempts) {
        updates = []
        prisma.attempt.findMany = async () => attempts
        prisma.question.findMany = async () => ids.map(question)
        prisma.question.updateMany = async (args) => { updates.push(args); return { count: 1 } }
        prisma.questionReport.groupBy = async () => []
    }

    afterEach(() => {
        prisma.attempt.findMany = original.attempts
        prisma.question.findMany = original.questions
        prisma.question.updateMany = original.update
        prisma.questionReport.groupBy = original.reports
    })

    it('previews without changing anything unless apply is set', async () => {
        stub(['bad'], allWrong('bad'))
        const report = await collectQuestionSignals({ quarantine: true })
        expect(report.quarantineCandidates).to.equal(1)
        expect(report.questionsQuarantined).to.equal(0)
        expect(updates).to.deep.equal([])
    })

    it('takes only the broken question offline when apply is set', async () => {
        stub(['bad', 'good'], [...allWrong('bad'), ...allRight('good')])
        const report = await collectQuestionSignals({ quarantine: true, apply: true })
        expect(report.questionsQuarantined).to.equal(1)
        expect(updates).to.have.length(1)
        expect(updates[0].where).to.deep.equal({ id: 'bad', version: 7, isPublished: true })
        expect(updates[0].data.isPublished).to.equal(false)
        expect(updates[0].data.reviewStatus).to.equal('quarantined')
    })

    it('does not mistake right answers that were typed for a popular wrong choice', async () => {
        const typed = Array.from({ length: 20 }, (_, n) => ({
            questionId: 'typed', userId: null, isCorrect: n < 16, userAnswer: n < 16 ? '"typed:50"' : '"typed:49"', timeSpentSec: 30,
        }))
        stub(['typed'], typed)
        const report = await collectQuestionSignals({ quarantine: true, apply: true })
        expect(report.quarantineCandidates).to.equal(0)
        expect(updates).to.deep.equal([])
        expect(JSON.stringify(report)).not.to.contain('miskey_suspected')
    })

    it('does nothing when apply is set without quarantine', async () => {
        stub(['bad'], allWrong('bad'))
        const report = await collectQuestionSignals({ apply: true })
        expect(report.questionsQuarantined).to.equal(0)
        expect(updates).to.deep.equal([])
    })

    it('refuses to act when more questions qualify than the cap allows', async () => {
        stub(['a', 'b'], [...allWrong('a'), ...allWrong('b')])
        const report = await collectQuestionSignals({
            config: resolveSignalConfig({ maxQuarantinePerRun: 1 }), quarantine: true, apply: true,
        })
        expect(report.quarantineAborted).to.match(/refusing to act/)
        expect(updates).to.deep.equal([])
    })
})

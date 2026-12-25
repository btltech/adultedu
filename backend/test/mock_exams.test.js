import { expect } from 'chai'
import request from 'supertest'
import app from '../src/index.js'
import prisma from '../src/lib/db.js'
import { MOCK_EXAMS } from '../src/lib/mockExamList.js'
import { joinPaperPrompt, splitPaperPrompt } from '../src/lib/readingPaper.js'
import { planCorrection, toReviewQuestion } from '../src/lib/contentReview.js'
import { buildMock, findMock, mockLabel, splitByShare } from '../src/lib/mockExams.js'

const API = '/api/v1'
let next = 0
const make = (topic, mock, extra = {}) => {
    next += 1
    return {
        id: `q${next}`, topicId: topic, topic: { title: topic }, prompt: `Question ${next}`, options: '["a","b","c","d"]', difficulty: (next % 5) + 1,
        imageUrl: null, assets: null, sourceMeta: JSON.stringify({ mock: { use: true, ...mock } }), ...extra,
    }
}
const many = (count, ...rest) => Array.from({ length: count }, () => make(...rest))
const MATHS_TOPICS = ['Number', 'Algebra', 'Graphs', 'Ratio and Proportion', 'Geometry: Properties', 'Geometry: Measures', 'Probability', 'Statistics']

describe('Timed mock exams', () => {
    it('has a clear, unique description for every mock', () => {
        expect(new Set(MOCK_EXAMS.map(({ id }) => id)).size).to.equal(MOCK_EXAMS.length)
        for (const mock of MOCK_EXAMS) {
            expect(mock.id).to.match(/^[a-z0-9-]+$/)
            for (const key of ['track', 'subject', 'title', 'realPaper', 'notTested', 'haveReady']) expect(mock[key], `${mock.id} ${key}`).to.be.a('string').and.not.equal('')
            // One request marks at most 100 answers.
            expect(mock.sections.reduce((sum, { questions = 0 }) => sum + questions, 0)).to.be.at.most(100)
        }
    })

    it('splits by share without losing a question', () => {
        expect(splitByShare(80, [25, 20, 25, 15, 15])).to.deep.equal([20, 16, 20, 12, 12])
        expect(splitByShare(15, [48, 27, 25]).reduce((a, b) => a + b)).to.equal(15)
        expect(splitByShare(10, [0, 0])).to.deep.equal([0, 0])
    })

    it('follows the topic shares, and keeps calculator and other-tier questions out', () => {
        const questions = MATHS_TOPICS.flatMap((topic) => ['F', 'B', 'H'].flatMap((tier) => [...many(20, topic, { tier, calculator: false }), ...many(10, topic, { tier, calculator: true })]))
        const labels = new Map(questions.map((question) => [question.id, mockLabel(question)]))
        const [section] = buildMock({ mock: findMock('gcse-maths-foundation-1'), questions })
        const topics = section.questions.map(({ topic }) => topic.title)
        expect(section.questions).to.have.length(80)
        expect(new Set(section.questions.map(({ id }) => id)).size).to.equal(80)
        expect(topics.filter((topic) => topic === 'Number')).to.have.length(20)
        expect(topics.filter((topic) => topic === 'Algebra' || topic === 'Graphs')).to.have.length(16)
        const tiers = section.questions.map(({ id }) => labels.get(id))
        expect(tiers.some(({ tier, calculator }) => tier === 'H' || calculator)).to.equal(false)
        expect(tiers.filter(({ tier }) => tier === 'F')).to.have.length(40)

        const [half] = buildMock({ mock: findMock('gcse-maths-higher-2'), questions, length: 'half' })
        expect(half.questions).to.have.length(40)
        expect(half.minutes).to.equal(45)
        expect(half.questions.some(({ id }) => labels.get(id).tier === 'F')).to.equal(false)
        expect(half.questions.some(({ id }) => labels.get(id).calculator)).to.equal(true)
    })

    it('keeps the AWS domain shares and the A-Level Maths split, with 40 or 65 questions', () => {
        const aws = findMock('aws-cloud-practitioner')
        const tasks = aws.sections[0].mix.map(({ area }) => area)
        const [exam] = buildMock({ mock: aws, questions: tasks.flatMap((area) => many(20, 'Any topic', { area })) })
        const area = ({ id }, pool) => mockLabel(pool.find((question) => question.id === id)).area
        expect(exam.questions).to.have.length(65)
        expect(exam.minutes).to.equal(90)

        const pool = ['1.1', '1.2', '1.3', '1.4', '2.1', '2.2', '2.3', '2.4', '3.1', '3.2', '3.3', '3.4', '3.5', '3.6', '3.7', '3.8', '4.1', '4.2', '4.3'].flatMap((task) => many(20, 'Any topic', { area: task }))
        const [again] = buildMock({ mock: aws, questions: pool })
        const count = (domain) => again.questions.filter((question) => area(question, pool).startsWith(domain)).length
        // AWS: 24%, 30%, 34% and 12% of 65 questions, give or take one for rounding.
        for (const [domain, share] of [['1', 15.6], ['2', 19.5], ['3', 22.1], ['4', 7.8]]) expect(count(domain), `domain ${domain}`).to.be.closeTo(share, 2)

        const applied = ['S', 'M', 'P1'].flatMap((code) => many(40, 'Any topic', { area: code }))
        const [paper] = buildMock({ mock: findMock('a-level-maths-applied'), questions: applied })
        const areas = paper.questions.map((question) => area(question, applied))
        expect(areas.filter((code) => code === 'S')).to.have.length(20)
        expect(areas.filter((code) => code === 'M')).to.have.length(20)
    })

    it('gives less time, not more, when there are too few questions', () => {
        const [section] = buildMock({ mock: findMock('gcse-computer-science-1'), questions: many(20, 'Computer Systems', {}) })
        expect(section.questions).to.have.length(20)
        expect(section.minutes).to.equal(23)
    })

    it('uses each question once across the sections of a test', () => {
        const questions = ['N', 'M', 'D'].flatMap((area) => [1, 2].flatMap((level) => many(40, 'Any topic', { area, level, calculator: false })))
        const labels = new Map(questions.map((question) => [question.id, mockLabel(question)]))
        const sections = buildMock({ mock: findMock('functional-skills-maths-level-2'), questions })
        const ids = sections.flatMap((section) => section.questions.map(({ id }) => id))
        expect(sections.map((section) => section.questions.length)).to.deep.equal([15, 45])
        expect(new Set(ids).size).to.equal(60)
        expect(ids.every((id) => labels.get(id).level === 2)).to.equal(true)
    })

    it('asks only about the topics or books that were chosen', () => {
        const history = [...many(30, 'Cold War', {}), ...many(30, 'World War 1', {})]
        const [section] = buildMock({ mock: findMock('gcse-history-knowledge'), questions: history, chosenIds: ['cold-war'] })
        expect(new Set(section.questions.map(({ topic }) => topic.title))).to.deep.equal(new Set(['Cold War']))
        const books = [...many(30, 'Shakespeare', { book: 'Macbeth' }), ...many(30, 'Shakespeare', { book: 'Othello' }), ...many(30, 'Unseen Poetry', { book: 'general' })]
        const labels = new Map(books.map((question) => [question.id, mockLabel(question).book]))
        const [literature] = buildMock({ mock: findMock('gcse-english-literature-knowledge'), questions: books, chosenIds: ['macbeth'], length: 'half' })
        expect(new Set(literature.questions.map(({ id }) => labels.get(id)))).to.deep.equal(new Set(['Macbeth', 'general']))
    })

    it('leaves out questions that are not marked for the mocks, and repeats of the same wording', () => {
        const same = { prompt: 'The same words' }
        const questions = [make('Computer Systems', {}, same), make('Computer Systems', {}, same), make('Computer Systems', {}, { sourceMeta: null }), make('Computer Systems', { use: false }), make('Computer Systems', {}, { sourceMeta: '{broken' })]
        expect(buildMock({ mock: findMock('gcse-computer-science-1'), questions })[0].questions).to.have.length(1)
        expect(buildMock({ mock: findMock('gcse-computer-science-1'), questions: [] })).to.equal(null)
    })

    it('keeps the whole question when it has a blank line, and its text when a teacher corrects it', () => {
        const body = '(1) The lift is closed.\n\n(2) Please use the stairs. Marta'
        const stem = 'Read this line:\n\n"Please use the stairs."\n\nWhat did Marta mean?'
        const question = make('Reading', { paper: 'x', order: 1 }, {
            type: 'mcq', answer: '0', explanation: 'Because.', version: 1,
            prompt: `Text 1: A notice\n\nThe lift is closed.\n\nPlease use the stairs. Marta\n\n${stem}`, assets: JSON.stringify({ passage: { texts: [{ n: 1, body }] } }),
        })
        const { text, question: found } = splitPaperPrompt(question)
        expect(found).to.equal(stem)
        expect(joinPaperPrompt(text, found)).to.equal(question.prompt)
        expect(planCorrection(question, { prompt: stem }).data).to.deep.equal({})
        expect(planCorrection(question, { prompt: 'What did she mean?' }).data.prompt).to.equal(`${text}\n\nWhat did she mean?`)
        const shown = toReviewQuestion({ ...question, topic: { title: 'Reading', track: { title: 'English' } } })
        expect(shown).to.include({ prompt: stem, readingText: text })
        expect(splitPaperPrompt(make('Number', {}, { prompt: 'One.\n\nTwo.' })).question).to.equal('One.\n\nTwo.')
    })

    describe('over the API', () => {
        const slug = 'functional-skills-english'
        let track
        let wasLive

        before(async () => {
            track = await prisma.track.findUnique({ where: { slug } })
            wasLive = track?.isLive ?? null
            track = track
                ? await prisma.track.update({ where: { slug }, data: { isLive: true } })
                : await prisma.track.create({ data: { slug, title: 'Functional Skills English', description: 'x', category: 'qual_prep', isLive: true } })
            const level = await prisma.ukLevel.upsert({ where: { code: 'L1' }, update: {}, create: { code: 'L1', title: 'L1', sortOrder: 4 } })
            const texts = [{ n: 1, title: 'A notice', kind: 'Notice', body: 'The lift is closed.', source: 'Written for this site' }]
            await prisma.topic.create({
                data: {
                    trackId: track.id, title: 'Mock test topic', description: 'x', sortOrder: 99, ukLevelId: level.id,
                    questions: {
                        create: [2, 1].map((order) => ({
                            ukLevelId: level.id, type: 'mcq', isPublished: true, prompt: `The lift is closed.\n\nStem ${order}`, options: '["Yes","No"]', answer: '0', explanation: 'SECRET',
                            assets: JSON.stringify({ passage: { texts } }), sourceMeta: JSON.stringify({ hints: ['SECRET'], solutionSteps: ['SECRET'], mock: { paper: 'fse-l1-a', order, skill: 'main point' } }),
                        })),
                    },
                },
            })
        })

        after(async () => {
            await prisma.topic.deleteMany({ where: { trackId: track.id, title: 'Mock test topic' } })
            if (wasLive === null) await prisma.track.delete({ where: { id: track.id } })
            else await prisma.track.update({ where: { id: track.id }, data: { isLive: wasLive } })
        })

        it('lists only mocks that have questions', async () => {
            const { status, body } = await request(app).get(`${API}/public/mocks`)
            expect(status).to.equal(200)
            const found = body.mocks.find(({ id }) => id === 'fse-l1-a')
            expect(found.sections).to.deep.equal([{ title: null, minutes: 60, questions: 2, calculator: null }])
            expect(body.mocks.some(({ id }) => id === 'fse-l1-b')).to.equal(false)
        })

        it('sends a reading paper in order, with its text once and nothing that gives an answer away', async () => {
            const { status, body, text } = await request(app).get(`${API}/public/mocks/fse-l1-a`)
            expect(status).to.equal(200)
            expect(body.sections[0].questions.map(({ prompt }) => prompt)).to.deep.equal(['Stem 1', 'Stem 2'])
            expect(body.sections[0].questions[0].texts).to.deep.equal([1])
            expect(body.sections[0].texts).to.have.length(1)
            expect(text).to.not.include('SECRET')
            expect(text).to.not.match(/"(answer|explanation|hints|solutionSteps|sourceMeta|assets|difficulty)"/)
        })

        it('keeps the questions of a reading paper out of practice and its counts', async () => {
            const topic = await prisma.topic.findFirst({ where: { trackId: track.id, title: 'Mock test topic' } })
            const level = await prisma.ukLevel.findUnique({ where: { code: 'L1' } })
            for (const sourceMeta of [null, JSON.stringify({ mock: { use: true } })]) {
                await prisma.question.create({ data: { topicId: topic.id, ukLevelId: level.id, type: 'mcq', isPublished: true, prompt: `Practice ${sourceMeta}`, options: '["Yes","No"]', answer: '0', explanation: 'x', sourceMeta } })
            }
            const practice = await request(app).get(`${API}/practice/${topic.id}`)
            expect(practice.status).to.equal(200)
            expect(practice.body.questions.map(({ prompt }) => prompt)).to.have.members(['Practice null', 'Practice {"mock":{"use":true}}'])
            expect((await request(app).get(`${API}/topics/${topic.id}`)).body.questionCount).to.equal(2)
        })

        it('refuses an unknown mock, one with no questions, and a missing choice', async () => {
            expect((await request(app).get(`${API}/public/mocks/nothing`)).status).to.equal(404)
            expect((await request(app).get(`${API}/public/mocks/fse-l1-b`)).status).to.equal(404)
            expect((await request(app).get(`${API}/public/mocks/gcse-history-knowledge`)).status).to.equal(400)
            expect((await request(app).get(`${API}/public/mocks/gcse-history-knowledge?choose=macbeth`)).status).to.equal(400)
        })
    })
})

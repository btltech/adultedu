import { expect } from 'chai'
import request from 'supertest'
import app from '../src/index.js'
import prisma from '../src/lib/db.js'

const API_PREFIX = '/api/v1'

describe('typed answers over the API', () => {
    let csrfCookie
    let csrfToken
    let sessionCookie
    let question
    let track
    let wasLive
    const email = `typed_${Date.now()}@example.com`

    const submit = (answer, cookies = [csrfCookie], working = undefined) => request(app)
        .post(`${API_PREFIX}/practice/submit`)
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ questionId: question.id, answer, working })

    before(async () => {
        const health = await request(app).get(`${API_PREFIX}/health`)
        csrfCookie = health.headers['set-cookie'].find((cookie) => cookie.startsWith('XSRF-TOKEN='))
        csrfToken = csrfCookie.split(';')[0].split('=')[1]
        const signup = await request(app).post(`${API_PREFIX}/auth/signup`)
            .set('Cookie', [csrfCookie]).set('X-CSRF-Token', csrfToken)
            .send({ email, password: 'Password123!' })
        sessionCookie = signup.headers['set-cookie'].find((cookie) => cookie.startsWith('session='))

        const slug = 'gcse-maths'
        wasLive = (await prisma.track.findUnique({ where: { slug } }))?.isLive ?? null
        track = await prisma.track.upsert({
            where: { slug },
            update: { isLive: true },
            create: { slug, title: 'GCSE Maths', description: 'x', category: 'qual_prep', isLive: true },
        })
        const level = await prisma.ukLevel.findFirst()
        const topic = await prisma.topic.create({ data: { title: 'Number', trackId: track.id, ukLevelId: level.id, sortOrder: 999 } })
        question = await prisma.question.create({
            data: {
                topicId: topic.id,
                ukLevelId: level.id,
                type: 'mcq',
                difficulty: 2,
                prompt: 'Find the side, to 1 decimal place.',
                options: JSON.stringify(['8.1 cm', '9.0 cm', '7.4 cm']),
                answer: JSON.stringify(0),
                explanation: 'Use Pythagoras.',
                sourceMeta: JSON.stringify({ mock: { use: true, tier: 'F', calculator: false }, typed: {} }),
                isPublished: true,
            },
        })
    })

    after(async () => {
        await prisma.user.deleteMany({ where: { email } })
        if (question) await prisma.topic.delete({ where: { id: question.topicId } })
        if (track && wasLive === null) await prisma.track.delete({ where: { id: track.id } })
        else if (track) await prisma.track.update({ where: { id: track.id }, data: { isLive: wasLive } })
    })

    it('says how many to choose, never which, and marks the pair', async () => {
        const two = await prisma.question.create({
            data: {
                topicId: question.topicId, ukLevelId: question.ukLevelId, type: 'multi_select', difficulty: 3, prompt: 'Which TWO are even?',
                options: JSON.stringify(['1', '2', '3', '4']), answer: '[1,3]', explanation: '2 and 4.', isPublished: true,
            },
        })
        const { body } = await request(app).get(`${API_PREFIX}/practice/${question.topicId}`).set('Cookie', [csrfCookie])
        const sent = body.questions.find(({ id }) => id === two.id)
        expect(sent.pick).to.equal(2)
        expect(sent).to.not.have.any.keys('answer', 'sourceMeta')
        const mark = (answer) => request(app).post(`${API_PREFIX}/practice/submit`)
            .set('Cookie', [csrfCookie]).set('X-CSRF-Token', csrfToken).send({ questionId: two.id, answer })
        const right = await mark('1,3')
        expect(right.body.isCorrect).to.equal(true)
        const wrong = await mark('1,2')
        expect(wrong.body.isCorrect).to.equal(false)
        expect(wrong.body.correctAnswer).to.deep.equal(['2', '4'])
        await prisma.question.delete({ where: { id: two.id } })
    })

    it('sends the words beside the box and never the answer', async () => {
        for (const cookies of [[csrfCookie], [csrfCookie, sessionCookie]]) {
            const { body } = await request(app).get(`${API_PREFIX}/practice/${question.topicId}`).set('Cookie', cookies)
            expect(body.questions).to.have.length(1)
            expect(body.questions[0].typed).to.deep.equal({ before: '', after: 'cm' })
            expect(body.questions[0]).to.not.have.any.keys('answer', 'sourceMeta')
        }
    })

    it('saves a marked answer but not one sent back with a hint', async () => {
        const cookies = [csrfCookie, sessionCookie]
        const saved = () => prisma.attempt.count({ where: { questionId: question.id } })

        const hint = await submit('typed:8.06', cookies)
        expect(hint.body).to.include({ retry: true, isCorrect: false })
        expect(hint.body).to.not.have.any.keys('correctAnswer', 'explanation')
        expect(await saved()).to.equal(0)

        expect((await submit('typed:8.1', cookies)).body.isCorrect).to.equal(true)
        expect(await saved()).to.equal(1)
    })

    it('puts the box in a mock without giving the answer away', async () => {
        const { status, body, text } = await request(app).get(`${API_PREFIX}/public/mocks/gcse-maths-foundation-1`)
        expect(status).to.equal(200)
        const sent = body.sections[0].questions.find(({ id }) => id === question.id)
        expect(sent.typed).to.deep.equal({ before: '', after: 'cm' })
        expect(text).to.not.match(/"(answer|explanation|sourceMeta|difficulty)"/)
    })

    it('marks a mock with a reason for a near miss, and still marks choices', async () => {
        const mark = async (answer) => (await request(app)
            .post(`${API_PREFIX}/public/practice/tracks/gcse-maths/mark`)
            .set('Cookie', [csrfCookie]).set('X-CSRF-Token', csrfToken)
            .send({ answers: [{ questionId: question.id, answer }] })).body.results[question.id]

        expect(await mark('typed: 8.1 ')).to.deep.equal({ isCorrect: true, correctAnswer: '8.1 cm', explanation: 'Use Pythagoras.' })
        const near = await mark('typed:8.06')
        expect(near).to.include({ isCorrect: false, correctAnswer: '8.1 cm' })
        expect(near.note).to.match(/Round your answer/)
        expect(await mark('typed:9')).to.not.have.property('note')
        expect(await mark(null)).to.deep.equal({ isCorrect: false, correctAnswer: '8.1 cm', explanation: 'Use Pythagoras.' })
        expect((await mark('0')).isCorrect).to.equal(true)

        // Changed back to choices while the mock was under way.
        await prisma.question.update({ where: { id: question.id }, data: { sourceMeta: null } })
        expect(await mark('typed:8.1')).to.equal(undefined)
        expect((await mark('0')).isCorrect).to.equal(true)
        await prisma.question.update({ where: { id: question.id }, data: { sourceMeta: question.sourceMeta } })
    })

    it('still marks a picked choice', async () => {
        expect((await submit('0')).body.isCorrect).to.equal(true)
        expect((await submit('1')).body.isCorrect).to.equal(false)
    })

    it('marks the working without giving the steps away first', async () => {
        const { sourceMeta, explanation } = question
        await prisma.question.update({
            where: { id: question.id },
            data: { explanation: '4² + 7² = 65, and the root of 65 is 8.1.', sourceMeta: JSON.stringify({ typed: { steps: ['4² + 7² = 65'] } }) },
        })
        try {
            const list = await request(app).get(`${API_PREFIX}/practice/${question.topicId}`)
            const shown = list.body.questions.find(({ id }) => id === question.id)
            expect(shown.typed).to.deep.equal({ before: '', after: 'cm', marks: 2 })
            expect(JSON.stringify(list.body)).to.not.include('7² = 65')

            const wrong = await submit('typed:9.9', [csrfCookie], '4^2 + 7^2 = 65')
            expect(wrong.body.isCorrect).to.equal(false)
            expect(wrong.body.marks).to.include({ got: 1, outOf: 2, shown: true })
            expect((await submit('typed:8.1')).body.marks).to.include({ got: 1, outOf: 2 })
            expect((await submit('typed:8.1', [csrfCookie], '4^2 + 7^2 = 65')).body.marks).to.include({ got: 2, outOf: 2 })
            expect((await submit('typed:abc', [csrfCookie], '65')).body).to.not.have.property('marks')
            expect((await submit('1')).body).to.not.have.property('marks')

            await prisma.question.update({
                where: { id: question.id },
                data: { explanation: 'Resultant force = 13,500 − 11,760 = 1,740 N.', sourceMeta: JSON.stringify({ typed: { close: true, steps: ['13,500 − 11,760 = 1,740'] } }) },
            })
            expect((await submit('typed:9.9', [csrfCookie], 'F = 13500 N - 11760 N')).body.marks).to.include({ got: 1, outOf: 2 })
        } finally {
            await prisma.question.update({ where: { id: question.id }, data: { explanation, sourceMeta } })
        }
    })

    it('marks algebra and the method, and keeps both secret until the learner has tried', async () => {
        const { sourceMeta, explanation, options, prompt } = question
        const routes = [[{ mark: 'M', why: 'Differentiate', show: 'dy/dx = 3x² − 6x + 2', form: ['x²', 'x', '1'] }, { mark: 'M', why: 'Put in the value of x', show: '12 − 12 + 2' }]]
        await prisma.question.update({
            where: { id: question.id },
            data: {
                prompt: 'The gradient of the curve y = x³ − 3x² + 2x at x = 2 is:',
                options: JSON.stringify(['2', '0', '8']),
                explanation: 'Differentiate to get dy/dx = 3x² − 6x + 2. When x = 2, the gradient is 12 − 12 + 2 = 2.',
                sourceMeta: JSON.stringify({ typed: { algebra: true, method: { routes } } }),
            },
        })
        try {
            const list = await request(app).get(`${API_PREFIX}/practice/${question.topicId}`)
            const shown = list.body.questions.find(({ id }) => id === question.id)
            expect(shown.typed).to.include({ marks: 3, method: true, algebra: true })
            expect(JSON.stringify(list.body)).to.not.match(/Differentiate|routes|6x \+ 2/)

            const marks = async (answer, working) => (await submit(answer, [csrfCookie], working)).body.marks
            expect(await marks('typed:2')).to.include({ got: 1, outOf: 3 })
            expect(await marks('typed:2', 'The answer is 2, I used calculus')).to.include({ got: 1, outOf: 3 })
            expect(await marks('typed:2', "y' = 3x^2 - 6x + 2\n12 - 12 + 2 = 2")).to.include({ got: 3, outOf: 3 })
            expect(await marks('typed:26', "y' = 3x^2 - 6x + 2")).to.include({ got: 1, outOf: 3 })
        } finally {
            await prisma.question.update({ where: { id: question.id }, data: { sourceMeta, explanation, options, prompt } })
        }
    })
})

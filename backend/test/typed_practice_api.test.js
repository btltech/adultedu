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
    const email = `typed_${Date.now()}@example.com`

    const submit = (answer, cookies = [csrfCookie]) => request(app)
        .post(`${API_PREFIX}/practice/submit`)
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ questionId: question.id, answer })

    before(async () => {
        const health = await request(app).get(`${API_PREFIX}/health`)
        csrfCookie = health.headers['set-cookie'].find((cookie) => cookie.startsWith('XSRF-TOKEN='))
        csrfToken = csrfCookie.split(';')[0].split('=')[1]
        const signup = await request(app).post(`${API_PREFIX}/auth/signup`)
            .set('Cookie', [csrfCookie]).set('X-CSRF-Token', csrfToken)
            .send({ email, password: 'Password123!' })
        sessionCookie = signup.headers['set-cookie'].find((cookie) => cookie.startsWith('session='))

        const track = await prisma.track.findFirst({ where: { isLive: true } })
        const level = await prisma.ukLevel.findFirst()
        const topic = await prisma.topic.create({ data: { title: 'Typed answers', trackId: track.id, ukLevelId: level.id, sortOrder: 999 } })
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
                sourceMeta: JSON.stringify({ typed: {} }),
                isPublished: true,
            },
        })
    })

    after(async () => {
        await prisma.user.deleteMany({ where: { email } })
        if (question) await prisma.topic.delete({ where: { id: question.topicId } })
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

    it('still marks a picked choice', async () => {
        expect((await submit('0')).body.isCorrect).to.equal(true)
        expect((await submit('1')).body.isCorrect).to.equal(false)
    })
})

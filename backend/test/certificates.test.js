import { expect } from 'chai'
import request from 'supertest'
import app from '../src/index.js'
import prisma from '../src/lib/db.js'

const API_PREFIX = '/api/v1'

describe('certificate downloads', () => {
    const stamp = Date.now()
    const email = `certificate_${stamp}@example.com`
    let sessionCookie
    let track
    let user

    before(async () => {
        const health = await request(app).get(`${API_PREFIX}/health`)
        const csrfCookie = health.headers['set-cookie'].find((cookie) => cookie.startsWith('XSRF-TOKEN='))
        const signup = await request(app)
            .post(`${API_PREFIX}/auth/signup`)
            .set('Cookie', [csrfCookie])
            .set('X-CSRF-Token', csrfCookie.split(';')[0].split('=')[1])
            .send({ email, password: 'Password123!' })
        sessionCookie = signup.headers['set-cookie'].find((cookie) => cookie.startsWith('session='))
        user = await prisma.user.findUnique({ where: { email } })

        // One track with one topic and one question, answered correctly, is the
        // smallest course that counts as fully mastered.
        const template = await prisma.topic.findFirst()
        track = await prisma.track.create({
            data: {
                slug: `certificate-${stamp}`,
                title: 'Certificate fixture',
                description: 'Used only by the certificate tests.',
                category: 'tech',
                isLive: true,
                topics: {
                    create: {
                        title: 'Fixture topic',
                        sortOrder: 1,
                        ukLevelId: template.ukLevelId,
                    },
                },
            },
            include: { topics: true },
        })
        const question = await prisma.question.create({
            data: {
                topicId: track.topics[0].id,
                ukLevelId: template.ukLevelId,
                type: 'mcq',
                prompt: 'Which option is correct in this certificate fixture question?',
                options: JSON.stringify(['First option', 'Second option']),
                answer: '0',
                explanation: 'The first option is correct because this fixture says so.',
                isPublished: true,
            },
        })
        await prisma.enrollment.create({
            data: { userId: user.id, trackId: track.id, currentUkLevelId: template.ukLevelId },
        })
        await prisma.attempt.create({
            data: { userId: user.id, questionId: question.id, isCorrect: true, userAnswer: '"0"' },
        })
    })

    after(async () => {
        if (user) await prisma.user.delete({ where: { id: user.id } })
        if (track) await prisma.track.delete({ where: { id: track.id } })
    })

    const getProgress = () => request(app)
        .get(`${API_PREFIX}/progress/${track.slug}`)
        .set('Cookie', [sessionCookie])

    const expectPdf = async (path) => {
        const pdf = await request(app).get(path).set('Cookie', [sessionCookie]).buffer(true).parse((res, done) => {
            const chunks = []
            res.on('data', (chunk) => chunks.push(chunk))
            res.on('end', () => done(null, Buffer.concat(chunks)))
        })
        expect(pdf.status).to.equal(200)
        expect(pdf.headers['content-type']).to.include('application/pdf')
        expect(pdf.body.subarray(0, 5).toString()).to.equal('%PDF-')
    }

    it('gives a completed course a link that downloads the PDF', async () => {
        const res = await getProgress()
        expect(res.status).to.equal(200)
        expect(res.body.certificate.awarded).to.equal(true)
        await expectPdf(res.body.certificate.downloadPath)
    })

    it('ignores a saved link that uses the retired address', async () => {
        const { id } = (await getProgress()).body.certificate
        await prisma.certificate.update({ where: { id }, data: { downloadUrl: `/api/certificates/${id}.pdf` } })
        await expectPdf((await getProgress()).body.certificate.downloadPath)
    })
})

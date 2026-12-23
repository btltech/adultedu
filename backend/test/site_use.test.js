import { expect } from 'chai'
import request from 'supertest'
import app from '../src/index.js'
import prisma from '../src/lib/db.js'
import { countUse, dayOf, looksAutomated, siteUseReport } from '../src/lib/siteUse.js'

const API = '/api/v1'
const PERSON = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1'

describe('Site use', () => {
    const stamp = Date.now()
    const slug = `use-${stamp}`
    let track
    let hidden
    let users
    let csrf

    const count = (body, agent = PERSON) => request(app).post(`${API}/usage`)
        .set('Cookie', [`XSRF-TOKEN=${csrf}`]).set('X-CSRF-Token', csrf).set('User-Agent', agent).send(body)
    const total = async (event) => (await prisma.dailyUsage.aggregate({ where: { event }, _sum: { count: true } }))._sum.count || 0
    const report = (who, days = 7) => request(app).get(`${API}/admin/site-use?days=${days}`).set('Cookie', who ? [`session=${who}-${stamp}`] : [])

    before(async () => {
        await prisma.dailyUsage.deleteMany()
        csrf = 'a'.repeat(64)
        const data = { description: 'x', category: 'tech' }
        track = await prisma.track.create({ data: { ...data, slug, title: 'Use course', isLive: true } })
        hidden = await prisma.track.create({ data: { ...data, slug: `${slug}-hidden`, title: 'Hidden', isLive: false } })
        users = await Promise.all(['user', 'reviewer', 'admin'].map((role) => prisma.user.create({
            data: { email: `${role}.${stamp}@example.com`, passwordHash: 'x', role, sessions: { create: { token: `${role}-${stamp}`, expiresAt: new Date(stamp + 3600000) } } },
        })))
    })

    after(async () => {
        await prisma.dailyUsage.deleteMany()
        await prisma.track.deleteMany({ where: { id: { in: [track.id, hidden.id] } } })
        await prisma.user.deleteMany({ where: { id: { in: users.map((user) => user.id) } } })
    })
    beforeEach(() => prisma.dailyUsage.deleteMany())

    it('counts a guest, and stores only a day, an event, a course and a number', async () => {
        expect((await count({ event: 'visit' })).status).to.equal(204)
        expect((await count({ event: 'lesson', track: slug, email: 'someone@example.com' })).status).to.equal(204)
        const rows = await prisma.dailyUsage.findMany({ orderBy: { event: 'asc' } })
        const day = new Date(`${dayOf(new Date())}T00:00:00Z`)
        expect(rows).to.deep.equal([
            { day, event: 'lesson', trackId: track.id, count: 1 },
            { day, event: 'visit', trackId: '', count: 1 },
        ])
    })

    it('loses nobody when many people arrive at once', async () => {
        await Promise.all(Array.from({ length: 25 }, () => count({ event: 'visit' })))
        expect(await total('visit')).to.equal(25)
    })

    it('leaves out bots and refuses anything it does not know', async () => {
        for (const agent of ['Googlebot/2.1', 'WhatsApp/2.0 preview', 'HeadlessChrome/140', 'curl/8.0']) {
            expect((await count({ event: 'visit' }, agent)).status).to.equal(204)
        }
        expect(looksAutomated('')).to.equal(true)
        expect(looksAutomated(PERSON)).to.equal(false)
        expect(looksAutomated('Mozilla/5.0 (Linux; Android 13; CUBOT X70) Chrome/140 Mobile Safari/537.36')).to.equal(false)
        for (const body of [{}, { event: 'other' }, { event: 'toString' }, { event: ['visit'] }, { event: 'lesson' }, { event: 'lesson', track: 'nope' }, { event: 'lesson', track: { not: '' } }, { event: 'lesson', track: hidden.slug }]) {
            expect((await count(body)).status, JSON.stringify(body)).to.equal(400)
        }
        expect(await prisma.dailyUsage.count()).to.equal(0)
    })

    it('does not use up a learner’s allowance for the rest of the site', async () => {
        const res = await count({ event: 'visit' })
        expect(res.headers['ratelimit-limit']).to.equal('600')
    })

    it('shows totals to admins only', async () => {
        for (const [who, status] of [[null, 401], ['user', 403], ['reviewer', 403], ['admin', 200]]) {
            expect((await report(who)).status).to.equal(status)
        }
        expect((await report('admin', 12)).status).to.equal(400)
    })

    it('adds up days and courses, and ignores older days', async () => {
        const now = new Date()
        const before = (days) => new Date(now.getTime() - days * 86400000)
        await countUse('visit', '', now)
        await countUse('visit', '', now)
        await countUse('visit', '', before(3))
        await countUse('visit', '', before(20))
        await countUse('lesson', track.id, now)
        await countUse('practice_start', track.id, now)
        await countUse('practice_start', 'gone', before(3))

        const { body } = await report('admin', 7)
        expect(body.daily).to.have.length(7)
        expect(body.daily[6]).to.include({ day: dayOf(now), visit: 2, lesson: 1, practice_start: 1 })
        expect(body.daily[3]).to.include({ visit: 1, practice_start: 1 })
        expect(body.totals).to.include({ visit: 3, lesson: 1, practice_start: 2, practice_finish: 0 })
        expect(body.totals.signup).to.be.at.least(2)
        expect(body.countingSince).to.equal(dayOf(before(20)))
        expect(body.courses.map(({ title, lesson, practice_start: started }) => [title, lesson, started])).to.deep.equal([['Use course', 1, 1], ['Removed course', 0, 1]])
        expect((await report('admin', 30)).body.totals.visit).to.equal(4)
    })

    it('uses the UK day in summer', async () => {
        const lateEvening = new Date('2026-07-01T23:30:00Z')
        expect(dayOf(lateEvening)).to.equal('2026-07-02')
        await countUse('visit', '', lateEvening)
        const { daily } = await siteUseReport(7, new Date('2026-07-02T10:00:00Z'))
        expect(daily[6]).to.include({ day: '2026-07-02', visit: 1 })
    })
})

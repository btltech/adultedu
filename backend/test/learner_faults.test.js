import { expect } from 'chai'
import request from 'supertest'
import app from '../src/index.js'
import prisma from '../src/lib/db.js'
import { buildPartnerOverview } from '../src/lib/partnerReports.js'
import { clientAddress } from '../src/middleware/rateLimiter.js'
import { recommendLevel } from '../src/routes/diagnostic.js'

const API = '/api/v1'

describe('Learner faults found in the December audit', () => {
    const stamp = Date.now()
    const slug = `faults-${stamp}`
    const csrf = 'b'.repeat(64)
    let track
    let other
    let user
    let topics
    let levels

    const post = (path, body, headers = {}) => request(app).post(`${API}${path}`)
        .set('Cookie', [`XSRF-TOKEN=${csrf}`, `session=faults-${stamp}`]).set('X-CSRF-Token', csrf).set(headers).send(body)
    const get = (path, signedIn = false) => request(app).get(`${API}${path}`).set('Cookie', signedIn ? [`session=faults-${stamp}`] : [])
    // The right answer is always the second option.
    const question = (n) => ({
        prompt: `Question ${n}`, type: 'mcq', options: JSON.stringify(['No', 'Yes', 'Maybe', 'Never']), answer: '1',
        explanation: `Because ${n}`, isPublished: true, createdAt: new Date(stamp - n * 1000),
    })

    before(async () => {
        levels = await Promise.all(['E3', 'L1'].map((code, index) => prisma.ukLevel.upsert({
            where: { code }, update: {}, create: { code, title: code, sortOrder: index + 3 },
        })))
        const data = { description: 'x', category: 'tech', isLive: true }
        const makeTrack = (trackSlug, count) => prisma.track.create({
            data: {
                ...data, slug: trackSlug, title: trackSlug,
                topics: {
                    create: levels.map((level, index) => ({
                        title: `Topic ${level.code}`, description: 'x', sortOrder: index, ukLevelId: level.id,
                        questions: { create: Array.from({ length: count }, (_, n) => ({ ...question(n), ukLevelId: level.id })) },
                    })),
                },
            },
            include: { topics: { orderBy: { sortOrder: 'asc' }, include: { questions: true } } },
        })
        track = await makeTrack(slug, 25)
        other = await makeTrack(`${slug}-other`, 1)
        topics = track.topics
        user = await prisma.user.create({
            data: {
                email: `faults.${stamp}@example.com`, displayName: 'Private Person', passwordHash: 'x',
                sessions: { create: { token: `faults-${stamp}`, expiresAt: new Date(stamp + 3600000) } },
            },
        })
    })

    after(async () => {
        await prisma.user.deleteMany({ where: { id: user.id } })
        await prisma.track.deleteMany({ where: { id: { in: [track.id, other.id] } } })
    })

    it('suggests a course in the exam subject chosen, and saves the subject', async () => {
        const slugs = ['gcse-biology', 'gcse-history']
        const existing = (await prisma.track.findMany({ where: { slug: { in: slugs } } })).map(({ slug: found }) => found)
        const made = await Promise.all(slugs.filter((found) => !existing.includes(found)).map((found) => prisma.track.create({
            data: { slug: found, title: found, description: 'x', category: 'qual_prep', isLive: true },
        })))
        const answers = { primaryGoal: 'qualification-prep', subject: 'biology', confidenceBefore: 3, weeklyTime: 'steady' }
        try {
            const suggestion = await post('/onboarding/recommend', answers).expect(200)
            expect(suggestion.body.recommendedPathway.slug).to.equal('gcse-biology')
            expect(suggestion.body.alternativePathways.map((course) => course.slug)).to.not.include('gcse-history')
            expect(suggestion.body.message).to.include('subject')

            const saved = await post('/onboarding/complete', { ...answers, selectedTrackSlug: 'gcse-history' }).expect(201)
            expect(saved.body.onboarding).to.include({ subject: 'biology' })
            expect(saved.body.onboarding.selectedTrack.slug).to.equal('gcse-history')

            // Changing to a goal without subjects clears it.
            const changed = await post('/onboarding/complete', { ...answers, primaryGoal: 'tech-foundations', selectedTrackSlug: 'gcse-history' }).expect(201)
            expect(changed.body.onboarding.subject).to.equal(null)
        } finally {
            await prisma.track.deleteMany({ where: { id: { in: made.map(({ id }) => id) } } })
        }
    })

    it('recommends the highest level passed, among the levels that were tested', () => {
        expect(recommendLevel({ E3: 5, L1: 1 }, { E3: 5, L1: 5 })).to.equal('E3')
        expect(recommendLevel({ E3: 5, L1: 4 }, { E3: 5, L1: 5 })).to.equal('L1')
        expect(recommendLevel({ L1: 0 }, { L1: 5 })).to.equal('L1')
        expect(recommendLevel({ E3: 0, L1: 5 }, { E3: 5, L1: 5 })).to.equal('E3')
    })

    it('lets a learner finish the level check', async () => {
        const started = await get(`/diagnostic/${slug}/start`, true)
        expect(started.status).to.equal(200)
        expect(started.body.questions).to.have.length(10)
        const answers = started.body.questions.map(({ id }) => ({ questionId: id, answer: 'Yes' }))
        const done = await post(`/diagnostic/${slug}/submit`, { answers })
        expect(done.status).to.equal(200)
        expect(done.body.recommendedLevel).to.equal('L1')
        expect(done.body.overallScore).to.deep.equal({ correct: 10, total: 10, percentage: 100 })
    })

    it('marks the level check only on questions from that course', async () => {
        const answers = [{ questionId: other.topics[0].questions[0].id, answer: 'Yes' }]
        expect((await post(`/diagnostic/${slug}/submit`, { answers })).status).to.equal(400)
    })

    it('sends a question’s picture and its description everywhere the question is asked', async () => {
        const picture = { imageUrl: '/figures/bars.svg', imageAlt: 'Bars: Mon 4, Tue 7.' }
        const target = other.topics[0].questions[0]
        await prisma.question.update({ where: { id: target.id }, data: { imageUrl: picture.imageUrl, assets: JSON.stringify({ imageAlt: picture.imageAlt }) } })
        await prisma.reviewItem.create({ data: { userId: user.id, questionId: target.id, dueDate: new Date(0) } })
        const [practice, check, due] = await Promise.all([
            get(`/practice/${other.topics[0].id}`), get(`/diagnostic/${slug}-other/start`, true), get('/review/due', true),
        ])
        for (const { body } of [practice, check, due]) {
            expect(body.questions.find(({ id }) => id === target.id)).to.include(picture)
        }
    })

    it('gives guests every question in a topic, one set at a time', async () => {
        const sets = await Promise.all([0, 1, 2].map((set) => get(`/practice/${topics[0].id}?limit=10&set=${set}`)))
        expect(sets.map(({ body }) => body.questions.length)).to.deep.equal([10, 10, 5])
        expect(new Set(sets.flatMap(({ body }) => body.questions.map(({ id }) => id))).size).to.equal(25)
        expect(sets[0].body).to.include({ available: 25, setCount: 3 })
        expect(sets[0].body.order).to.deep.equal(sets.flatMap(({ body }) => body.questions.map(({ id }) => id)))
        const again = await get(`/practice/${topics[0].id}?limit=10&set=3`)
        expect(again.body.questions.map(({ id }) => id)).to.deep.equal(sets[0].body.questions.map(({ id }) => id))
    })

    it('lets a learner practise one level of a topic that has two', async () => {
        const [low, high] = levels
        const topic = topics[1]
        // The four that would come last if the level made no difference.
        const moved = (await get(`/practice/${topic.id}?limit=30&set=0`)).body.order.slice(-4)
        await prisma.question.updateMany({ where: { id: { in: moved } }, data: { ukLevelId: low.id } })
        const newcomer = await prisma.user.create({
            data: { email: `new-${stamp}@example.com`, passwordHash: 'x', sessions: { create: { token: `new-${stamp}`, expiresAt: new Date(Date.now() + 3600000) } } },
        })
        const ask = (query, signedIn) => get(`/practice/${topic.id}?limit=30${query}`, signedIn)
        const [all, one, other_, member, unknown, page, single, fresh] = await Promise.all([
            ask('&set=0'), ask(`&set=0&level=${low.code}`), ask(`&set=0&level=${high.code}`), ask(`&level=${low.code}`, true), ask('&set=0&level=L8'),
            get(`/topics/${topic.id}`), get(`/practice/${topics[0].id}?limit=30&set=0&level=L1`), request(app).get(`${API}/practice/${topic.id}?limit=30`).set('Cookie', [`session=new-${stamp}`]),
        ])
        expect(all.body.topic.levels).to.deep.equal([low.code, high.code])
        expect(all.body).to.include({ available: 25, level: null })
        // Together, the easier level comes first, for guests and for someone new with an account.
        expect(all.body.questions.slice(0, 4).map(({ id }) => id)).to.have.members(moved)
        expect(fresh.body.adaptive.samples).to.equal(0)
        expect(fresh.body.questions.slice(0, 4).map(({ id }) => id)).to.have.members(moved)
        expect(one.body).to.include({ available: 4, level: low.code })
        expect(one.body.order).to.have.members(moved)
        expect(one.body.questions.every(({ ukLevel }) => ukLevel === low.code)).to.equal(true)
        expect(other_.body.available).to.equal(21)
        expect(member.body.questions.map(({ id }) => id)).to.have.members(moved)
        // A level the topic does not have, or a topic with one level, gives everything.
        expect(unknown.body.available).to.equal(25)
        expect(single.body).to.include({ available: 25, level: null })
        expect(page.body.levels).to.deep.equal([low.code, high.code])
        await prisma.question.updateMany({ where: { id: { in: moved } }, data: { ukLevelId: high.id } })
        await prisma.user.delete({ where: { id: newcomer.id } })
    })

    it('marks a whole mock test at once', async () => {
        const [first, second, third] = topics[0].questions
        const { status, body } = await post(`/public/practice/tracks/${slug}/mark`, {
            answers: [
                { questionId: first.id, answer: '1' },
                { questionId: second.id, answer: '0' },
                { questionId: third.id, answer: null },
                { questionId: other.topics[0].questions[0].id, answer: '1' },
            ],
        })
        expect(status).to.equal(200)
        expect(Object.keys(body.results)).to.have.members([first.id, second.id, third.id])
        expect(body.results[first.id].isCorrect).to.equal(true)
        expect(body.results[second.id].isCorrect).to.equal(false)
        expect(body.results[third.id].isCorrect).to.equal(false)
        expect(body.results[first.id].explanation).to.match(/^Because/)
        for (const answers of [undefined, [], [{}], Array.from({ length: 101 }, () => ({ questionId: 'x' }))]) {
            expect((await post(`/public/practice/tracks/${slug}/mark`, { answers })).status).to.equal(400)
        }
    })

    it('takes the daily question only from practice in a live course', async () => {
        const day = new Date(new Date().toISOString().slice(0, 10))
        const seen = []
        for (let turn = 0; turn < 8; turn += 1) {
            await prisma.dailyChallenge.deleteMany({ where: { date: day } })
            expect((await get('/daily/challenge', true)).status).to.equal(200)
            seen.push((await prisma.dailyChallenge.findUnique({ where: { date: day }, include: { question: { include: { topic: { include: { track: true } } } } } })).question)
        }
        await prisma.dailyChallenge.deleteMany({ where: { date: day } })
        expect(seen.every(({ options, isPublished, topic: { track } }) => options && isPublished && track.isLive)).to.equal(true)
        expect(seen.some(({ sourceMeta }) => /"mock":\{"paper":/.test(sourceMeta || ''))).to.equal(false)
    })

    it('never puts a name, email address or account id in the partner file', async () => {
        const { csv, learners } = await buildPartnerOverview(prisma)
        expect(learners.some(({ email }) => email === user.email)).to.equal(true)
        for (const text of ['Private Person', user.email, user.id, 'email', 'displayName']) expect(csv).not.to.include(text)
    })

    it('counts each visitor by their own address, and ignores a made-up one', () => {
        const from = (header, ip) => clientAddress({ get: () => header, ip })
        expect(from('203.0.113.5', '10.0.0.1')).to.equal('203.0.113.5')
        expect(from('not an address', '10.0.0.1')).to.equal('10.0.0.1')
        expect(from(undefined, '10.0.0.1')).to.equal('10.0.0.1')
    })

    it('has room for a class to sign in, but not for guessing one password', async () => {
        const address = { 'x-adultedu-client-ip': '203.0.113.77' }
        const signIn = (email) => post('/auth/login', { email, password: 'wrong-password' }, address)
        const everyone = await Promise.all(Array.from({ length: 40 }, (_, n) => signIn(`class.${n}.${stamp}@example.com`)))
        expect(everyone.every(({ status }) => status === 401)).to.equal(true)
        const guesses = []
        for (let n = 0; n < 21; n += 1) guesses.push((await signIn(`target.${stamp}@example.com`)).status)
        expect(guesses.slice(0, 20).every((status) => status === 401)).to.equal(true)
        expect(guesses[20]).to.equal(429)
        // The real person, somewhere else, is not locked out by those guesses.
        const elsewhere = await post('/auth/login', { email: `target.${stamp}@example.com`, password: 'wrong-password' }, { 'x-adultedu-client-ip': '203.0.113.78' })
        expect(elsewhere.status).to.equal(401)
    })
})

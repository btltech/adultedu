import { randomUUID } from 'node:crypto'
import { expect } from 'chai'
import request from 'supertest'
import app from '../src/index.js'
import prisma from '../src/lib/db.js'
import { planCorrection, toReviewQuestion } from '../src/lib/contentReview.js'
import { planLessonCorrection } from '../src/lib/lessonReview.js'

const API = '/api/v1'
const stamp = Date.now()

describe('Teacher question checking', () => {
    let csrf
    let track
    let topic
    let level
    const users = {}

    const call = (who, method, path, body) => {
        const cookies = [csrf]
        if (who) cookies.push(`session=${users[who].token}`)
        const req = request(app)[method](`${API}${path}`)
            .set('Cookie', cookies)
            .set('X-CSRF-Token', csrf.split(';')[0].split('=')[1])
        return body ? req.send(body) : req
    }

    const addUser = async (key, role, displayName) => {
        const user = await prisma.user.create({
            data: { email: `${key}.${stamp}@example.com`, passwordHash: 'not-used', role, displayName },
        })
        const token = randomUUID()
        await prisma.session.create({ data: { userId: user.id, token, expiresAt: new Date(Date.now() + 3600000) } })
        users[key] = { ...user, token }
    }

    const addQuestion = (data = {}) => prisma.question.create({
        data: {
            topicId: topic.id,
            ukLevelId: level.id,
            type: 'mcq',
            prompt: 'What is 2 + 2?',
            options: JSON.stringify(['3', '4', '5', '6']),
            answer: '1',
            explanation: 'Two and two make four.',
            reviewStatus: 'in_review',
            isPublished: true,
            ...data,
        },
    })

    const stored = (id) => prisma.question.findUnique({ where: { id }, include: { reviews: true, reports: true } })

    before(async () => {
        const health = await request(app).get(`${API}/health`)
        csrf = health.headers['set-cookie'].find((cookie) => cookie.startsWith('XSRF-TOKEN='))
        level = await prisma.ukLevel.findFirst()
        track = await prisma.track.create({ data: { slug: `review-${stamp}`, title: 'Review course', isLive: true } })
        topic = await prisma.topic.create({ data: { trackId: track.id, title: 'Review topic', ukLevelId: level.id } })
        await addUser('teacher', 'reviewer', 'Asha Khan')
        await addUser('second', 'reviewer', 'Ben Cole')
        await addUser('unnamed', 'reviewer', null)
        await addUser('learner', 'user', 'Learner')
        await addUser('boss', 'admin', 'Boss')
    })

    afterEach(() => prisma.question.deleteMany({ where: { topicId: topic.id } }))

    after(async () => {
        await prisma.track.delete({ where: { id: track.id } })
        await prisma.user.deleteMany({ where: { id: { in: Object.values(users).map((user) => user.id) } } })
    })

    describe('access', () => {
        it('is closed to visitors and learners', async () => {
            expect((await call(null, 'get', '/content-review/summary')).status).to.equal(401)
            for (const [method, path] of [['get', '/summary'], ['put', '/name'], ['post', '/next'], ['get', '/questions/x'], ['post', '/questions/x'], ['get', '/lessons'], ['get', '/lessons/x'], ['post', '/lessons/x']]) {
                const res = await call('learner', method, `/content-review${path}`, method === 'get' ? undefined : {})
                expect(res.status, path).to.equal(403)
            }
        })

        it('gives a teacher no admin access', async () => {
            for (const path of ['/admin/users', '/admin/stats', '/admin/questions', '/admin/question-reports', '/admin/lesson-flags']) {
                expect((await call('teacher', 'get', path)).status, path).to.equal(403)
            }
            const res = await call('teacher', 'put', `/admin/users/${users.teacher.id}/role`, { role: 'reviewer' })
            expect(res.status).to.equal(403)
        })

        it('lets an admin switch an account between learner and reviewer only', async () => {
            const path = (key) => `/admin/users/${users[key].id}/role`
            expect((await call('boss', 'put', path('learner'), { role: 'reviewer' })).status).to.equal(200)
            expect((await call('learner', 'get', '/content-review/summary')).status).to.equal(200)
            expect((await call('boss', 'put', path('learner'), { role: 'user' })).status).to.equal(200)
            expect((await call('learner', 'get', '/content-review/summary')).status).to.equal(403)
            expect((await call('boss', 'put', path('learner'), { role: 'admin' })).status).to.equal(400)
            expect((await call('boss', 'put', path('boss'), { role: 'user' })).status).to.equal(409)
        })
    })

    describe('queue', () => {
        it('offers live, unchecked questions and never a learner detail', async () => {
            const waiting = await addQuestion()
            await addQuestion({ prompt: 'Already checked question', reviewStatus: 'approved' })
            await addQuestion({ prompt: 'Hidden question', isPublished: false })
            await prisma.questionReport.create({
                data: { questionId: waiting.id, userId: users.learner.id, reason: 'incorrect_answer', details: 'call me on 07700 900000' },
            })

            const res = await call('teacher', 'post', '/content-review/next', { trackId: track.id })
            expect(res.body.remaining).to.equal(1)
            expect(res.body.question.id).to.equal(waiting.id)
            expect(res.body.question.correctIndex).to.equal(1)
            expect(res.body.question.reportReasons).to.deep.equal(['incorrect_answer'])
            const raw = JSON.stringify(res.body)
            expect(raw).not.to.include('07700')
            expect(raw).not.to.include(users.learner.id)
            expect(raw).not.to.include('@example.com')
        })

        it('counts what is waiting for each course and leaves out skipped questions', async () => {
            const first = await addQuestion()
            const second = await addQuestion()
            await addQuestion({ reviewStatus: 'approved' })
            const summary = await call('teacher', 'get', '/content-review/summary')
            const course = summary.body.courses.find((item) => item.id === track.id)
            expect(course).to.include({ total: 3, waiting: 2 })
            expect(summary.body.reviewerName).to.equal('Asha Khan')

            const next = await call('teacher', 'post', '/content-review/next', { trackId: track.id, topicId: topic.id, skip: [first.id] })
            expect(next.body.question.id).to.equal(second.id)
        })
    })

    describe('decisions', () => {
        const decide = (who, question, body) => call(who, 'post', `/content-review/questions/${question.id}`, {
            version: question.version, queue: { trackId: track.id }, ...body,
        })

        it('approves under the teacher’s own name and moves on', async () => {
            const question = await addQuestion()
            const other = await addQuestion({ prompt: 'What is 3 + 3?' })
            const res = await decide('teacher', question, { decision: 'approve', reviewedBy: 'Someone Else' })
            expect(res.status).to.equal(200)
            expect(res.body.action).to.equal('approved')
            expect(res.body.next.question.id).to.equal(other.id)

            const row = await stored(question.id)
            expect(row).to.include({ reviewStatus: 'approved', reviewedBy: 'Asha Khan', version: 1, isPublished: true, answer: '1' })
            expect(row.reviewedAt).to.be.instanceOf(Date)
            expect(row.reviews).to.have.length(1)
            expect(row.reviews[0]).to.include({ action: 'approved', reviewerId: users.teacher.id, before: null })
        })

        it('saves a correction, keeps the old wording and marks learners by the new answer', async () => {
            const question = await addQuestion({ answer: '2' })
            const res = await decide('teacher', question, {
                decision: 'approve',
                edits: { prompt: 'What is two plus two?', correctIndex: 1, options: ['3', '4', '5', '7'], explanation: 'Two and two make four.' },
            })
            expect(res.body.action).to.equal('corrected')
            const row = await stored(question.id)
            expect(row).to.include({ prompt: 'What is two plus two?', answer: '1', options: '["3","4","5","7"]', version: 2 })
            expect(JSON.parse(row.reviews[0].before)).to.deep.equal({
                prompt: 'What is 2 + 2?', options: '["3","4","5","6"]', answer: '2',
            })
        })

        it('does not let one teacher overwrite another', async () => {
            const question = await addQuestion()
            await decide('teacher', question, { decision: 'approve', edits: { prompt: 'First correction' } })
            const res = await decide('second', question, { decision: 'approve', edits: { prompt: 'Second correction' } })
            expect(res.status).to.equal(409)
            const row = await stored(question.id)
            expect(row.prompt).to.equal('First correction')
            expect(row.reviews).to.have.length(1)
        })

        it('passes a question to the admin without approving it', async () => {
            const question = await addQuestion()
            expect((await decide('teacher', question, { decision: 'flag', note: '' })).status).to.equal(400)
            const res = await decide('teacher', question, { decision: 'flag', note: 'The picture is missing' })
            expect(res.body).to.deep.equal({ action: 'flagged', next: { question: null, remaining: 0 } })
            const row = await stored(question.id)
            expect(row).to.include({ reviewStatus: 'in_review', reviewedBy: null, isPublished: true })
            expect(row.reports[0]).to.include({ status: 'open', details: 'Teacher check: The picture is missing' })
            const other = await call('second', 'post', '/content-review/next', { trackId: track.id })
            expect(other.body.question.id).to.equal(question.id)
        })

        it('withdraws an approval when the question is then passed on', async () => {
            const question = await addQuestion()
            await decide('teacher', question, { decision: 'approve' })
            await decide('teacher', question, { decision: 'flag', note: 'I was wrong about this' })
            expect(await stored(question.id)).to.include({ reviewStatus: 'in_review', reviewedBy: null, reviewedAt: null })
        })

        it('needs a name first', async () => {
            const question = await addQuestion()
            expect((await decide('unnamed', question, { decision: 'approve' })).status).to.equal(400)
            expect((await call('unnamed', 'put', '/content-review/name', { name: ' ' })).status).to.equal(400)
            await call('unnamed', 'put', '/content-review/name', { name: '  Cara   Diaz ' })
            expect((await decide('unnamed', question, { decision: 'approve' })).status).to.equal(200)
            expect((await stored(question.id)).reviewedBy).to.equal('Cara Diaz')
        })

        it('refuses hidden questions and changes nothing after a bad edit', async () => {
            const hidden = await addQuestion({ isPublished: false })
            expect((await decide('teacher', hidden, { decision: 'approve' })).status).to.equal(404)
            const question = await addQuestion()
            for (const edits of [{ options: ['4', '4', '5', '6'] }, { options: ['4'] }, { correctIndex: 9 }, { prompt: ' ' }, { isPublished: false }]) {
                expect((await decide('teacher', question, { decision: 'approve', edits })).status, JSON.stringify(edits)).to.equal(400)
            }
            expect(await stored(question.id)).to.include({ reviewStatus: 'in_review', version: 1 })
        })
    })

    describe('lessons', () => {
        const blocks = [
            { type: 'heading', content: 'Adding' },
            { type: 'paragraph', content: 'Two and two make five.' },
            { type: 'code', content: '  2\n+ 2\n' },
            { type: 'list', items: ['One', 'Two'] },
            { type: 'interactive', widget: 'gradient', gradient: 2, title: 'Try it', prompt: 'Move the line.' },
        ]
        const keep = blocks.map((_, from) => ({ from }))
        const addLesson = (data = {}) => prisma.lesson.create({
            data: { topicId: topic.id, title: 'Adding up', summary: 'How to add.', contentBlocks: JSON.stringify(blocks), isPublished: true, ...data },
        })
        const storedLesson = (id) => prisma.lesson.findUnique({ where: { id }, include: { reviews: { orderBy: { createdAt: 'asc' } } } })
        const decide = (who, lesson, body) => call(who, 'post', `/content-review/lessons/${lesson.id}`, { version: lesson.version, ...body })

        afterEach(() => prisma.lesson.deleteMany({ where: { topicId: topic.id } }))

        it('lists the live lessons of a course, with who approved each one', async () => {
            const first = await addLesson({ sortOrder: 1 })
            await addLesson({ sortOrder: 2, title: 'Second' })
            await addLesson({ sortOrder: 3, title: 'Hidden', isPublished: false })
            await decide('second', first, { decision: 'approve' })
            const res = await call('teacher', 'get', `/content-review/lessons?trackId=${track.id}`)
            expect(res.body.lessons.map(({ title, status, reviewedBy }) => ({ title, status, reviewedBy }))).to.deep.equal([
                { title: 'Adding up', status: 'approved', reviewedBy: 'Ben Cole' },
                { title: 'Second', status: 'waiting', reviewedBy: null },
            ])
            const summary = await call('teacher', 'get', '/content-review/summary')
            expect(summary.body.courses.find((item) => item.id === track.id)).to.include({ lessons: 2, lessonsWaiting: 1 })
        })

        it('approves a lesson, offers the next one and never shows learners who checked it', async () => {
            const first = await addLesson({ sortOrder: 1 })
            const second = await addLesson({ sortOrder: 2 })
            const res = await decide('teacher', second, { decision: 'approve' })
            expect(res.body).to.deep.equal({ action: 'approved', nextLessonId: first.id })
            expect(await storedLesson(second.id)).to.include({ reviewedBy: 'Asha Khan', version: 1, contentBlocks: JSON.stringify(blocks) })
            const learner = await call(null, 'get', `/lessons/${second.id}`)
            expect(learner.status).to.equal(200)
            expect(JSON.stringify(learner.body)).not.to.include('Asha')
        })

        it('saves a correction, keeps the old text and shows learners the new one', async () => {
            const lesson = await addLesson()
            const edited = keep.map((part) => (part.from === 1 ? { from: 1, fields: { content: 'Two and two make four.' } } : part))
            const saved = await decide('teacher', lesson, { decision: 'save', edits: { title: 'Adding', blocks: edited } })
            expect(saved.body.action).to.equal('saved')
            expect(saved.body.lesson.version).to.equal(2)
            expect(await storedLesson(lesson.id)).to.include({ title: 'Adding', reviewedBy: null, reviewedAt: null })
            const learner = await call(null, 'get', `/lessons/${lesson.id}`)
            expect(learner.body.contentBlocks[1].content).to.equal('Two and two make four.')
            expect(learner.body.contentBlocks[2]).to.deep.equal(blocks[2])

            const done = await decide('teacher', { ...lesson, version: 2 }, { decision: 'approve' })
            expect(done.body.action).to.equal('approved')
            const row = await storedLesson(lesson.id)
            expect(row.reviewedBy).to.equal('Asha Khan')
            expect(JSON.parse(row.reviews[0].before)).to.deep.equal({ title: 'Adding up', contentBlocks: JSON.stringify(blocks) })
        })

        it('does not let one teacher overwrite another', async () => {
            const lesson = await addLesson()
            await decide('teacher', lesson, { decision: 'approve', edits: { title: 'First title' } })
            expect((await decide('second', lesson, { decision: 'approve', edits: { title: 'Second title' } })).status).to.equal(409)
            expect((await storedLesson(lesson.id)).title).to.equal('First title')
        })

        it('passes a lesson to the admin and brings it back once dealt with', async () => {
            const lesson = await addLesson()
            await decide('teacher', lesson, { decision: 'approve' })
            const res = await decide('teacher', lesson, { decision: 'flag', note: 'Needs a new example' })
            expect(res.body).to.deep.equal({ action: 'flagged', nextLessonId: null })
            expect(await storedLesson(lesson.id)).to.include({ reviewedBy: null, isPublished: true })

            const list = () => call('teacher', 'get', `/content-review/lessons?trackId=${track.id}`).then((r) => r.body.lessons[0].status)
            expect(await list()).to.equal('flagged')
            const flags = await call('boss', 'get', '/admin/lesson-flags')
            const flag = flags.body.flags.find((item) => item.lesson.id === lesson.id)
            expect(flag).to.include({ note: 'Needs a new example', reviewerName: 'Asha Khan' })
            expect((await call('boss', 'put', `/admin/lesson-flags/${flag.id}`, {})).status).to.equal(200)
            expect(await list()).to.equal('waiting')
        })

        it('changes nothing when an edit is not allowed', async () => {
            const lesson = await addLesson()
            const bad = [
                { blocks: [] },
                { blocks: [{ from: 1 }, { from: 0 }] },
                { blocks: [{ from: 0 }, { from: 9 }] },
                { blocks: [{ from: 1, fields: { content: ' ' } }] },
                { blocks: [{ from: 4, fields: { widget: 'other' } }] },
                { blocks: [{ from: 0, fields: { type: 'code' } }] },
                { isPublished: false },
                { title: '' },
            ]
            for (const edits of bad) {
                expect((await decide('teacher', lesson, { decision: 'approve', edits })).status, JSON.stringify(edits)).to.equal(400)
            }
            expect((await decide('teacher', lesson, { decision: 'save' })).status).to.equal(400)
            const hidden = await addLesson({ isPublished: false })
            expect((await decide('teacher', hidden, { decision: 'approve' })).status).to.equal(404)
            expect(await storedLesson(lesson.id)).to.include({ version: 1, reviewedBy: null, title: 'Adding up' })
        })

        it('adds and removes parts, and keeps code spacing and settings', () => {
            const lesson = { title: 'T', summary: null, contentBlocks: JSON.stringify(blocks) }
            const { data } = planLessonCorrection(lesson, {
                summary: '',
                blocks: [{ from: 0 }, { from: null, fields: { content: ' New part. ' } }, { from: 2, fields: { content: '  3\n+ 3\n' } }, { from: 3, fields: { items: ['One ', '', 'Three'] } }, { from: 4, fields: { prompt: 'Drag it.' } }],
            })
            expect(Object.keys(data)).to.deep.equal(['contentBlocks'])
            expect(JSON.parse(data.contentBlocks)).to.deep.equal([
                blocks[0],
                { type: 'paragraph', content: 'New part.' },
                { type: 'code', content: '  3\n+ 3\n' },
                { type: 'list', items: ['One', 'Three'] },
                { ...blocks[4], prompt: 'Drag it.' },
            ])
            expect(planLessonCorrection(lesson, { title: 'T', blocks: keep }).data).to.deep.equal({})
        })

        it('lets a teacher correct an example answer or a step inside a task, and nothing else in it', () => {
            const task = { type: 'digital_task', title: 'T', practice: [{ say: 'x' }], real: { steps: ['One'], proof: 'it works.' } }
            const writing = { type: 'writing_activity', title: 'W', prompt: 'P' }
            const lesson = { title: 'T', summary: null, contentBlocks: JSON.stringify([task, writing]) }
            const edit = (fields, more = {}) => planLessonCorrection(lesson, { blocks: [{ from: 0, fields }, { from: 1, fields: more }] })
            expect(JSON.parse(edit({ 'real.steps': ['Two'] }).data.contentBlocks)[0]).to.deep.equal({ ...task, real: { steps: ['Two'], proof: 'it works.' } })
            expect(edit({}, { 'model.text': '', 'model.notes': [] }).data).to.deep.equal({})
            expect(edit({ practice: [] }).error).to.be.a('string')
        })

        it('lets a teacher correct a diagram’s description but not swap the picture', () => {
            const figure = { type: 'figure', src: '/figures/a.svg', alt: 'Old', caption: 'Line' }
            const edit = (fields) => planLessonCorrection({ title: 'T', summary: null, contentBlocks: JSON.stringify([figure]) }, { blocks: [{ from: 0, fields }] })
            expect(JSON.parse(edit({ alt: 'New' }).data.contentBlocks)).to.deep.equal([{ ...figure, alt: 'New' }])
            expect(edit({ src: '/x.svg' }).error).to.be.a('string')
        })

        it('protects the answers of a picture activity', () => {
            const activity = { type: 'image_inference_activity', imageSrc: '/a.svg', prompt: 'Which?', options: ['A one', 'B two'], correctIndex: 0 }
            const lesson = { title: 'T', contentBlocks: JSON.stringify([activity]) }
            const edit = (fields) => planLessonCorrection(lesson, { blocks: [{ from: 0, fields }] })
            expect(JSON.parse(edit({ correctIndex: 1 }).data.contentBlocks)[0]).to.deep.equal({ ...activity, correctIndex: 1 })
            for (const fields of [{ correctIndex: 5 }, { options: ['A one'] }, { options: ['Same', 'Same'] }, { imageSrc: 'https://example.com' }]) {
                expect(edit(fields).error, JSON.stringify(fields)).to.be.a('string')
            }
        })
    })

    describe('question types', () => {
        const base = { id: 'q', version: 1, prompt: 'A question', explanation: 'Because.', topic: { title: 'T', track: { title: 'C' } } }

        it('allows options that differ only in capitals, and locks True and False', () => {
            const capitals = { ...base, type: 'mcq', options: '["london","London"]', answer: '1' }
            expect(planCorrection(capitals, { options: ['paris', 'Paris'] }).data).to.deep.equal({ options: '["paris","Paris"]' })
            const tf = { ...base, type: 'true_false', options: '["True","False"]', answer: '0' }
            expect(planCorrection(tf, { correctIndex: 1 }).data).to.deep.equal({ answer: '1' })
            expect(planCorrection(tf, { options: ['Yes', 'No'] }).error).to.be.a('string')
        })

        it('edits typed answers and older index answers stored as text', () => {
            const typed = { ...base, type: 'short_answer', options: null, answer: '"3/8"' }
            expect(toReviewQuestion(typed)).to.include({ answerMode: 'text', answerText: '3/8' })
            expect(planCorrection(typed, { answerText: '1/2' }).data).to.deep.equal({ answer: '"1/2"' })
            const older = { ...base, type: 'multi_step', options: '["a","b"]', answer: '"0"' }
            expect(toReviewQuestion(older).correctIndex).to.equal(0)
            expect(planCorrection(older, { correctIndex: 0 }).data).to.deep.equal({})
        })

        it('shows special activities without letting the answer be changed', () => {
            const two = { ...base, type: 'multi_select', options: '["A","B","C","D"]', answer: '[0,3]' }
            expect(toReviewQuestion(two).fixedAnswer).to.deep.equal(['Right: A', 'Wrong: B', 'Wrong: C', 'Right: D'])
            expect(planCorrection(two, { correctIndex: 1 }).error).to.be.a('string')
            const ordering = { ...base, type: 'ordering', options: '["One","Two"]', answer: '[1,0]' }
            expect(toReviewQuestion(ordering).fixedAnswer).to.deep.equal(['Two', 'One'])
            expect(planCorrection(ordering, { correctIndex: 0 }).error).to.be.a('string')
            const steps = { ...base, type: 'multi_step', options: '["Completed"]', answer: '"Completed"', assets: '{"steps":[{"prompt":"Step 1","answer":"3"}]}' }
            expect(toReviewQuestion(steps).fixedAnswer).to.deep.equal(['Step 1 → 3'])
            const slider = { ...base, type: 'slider', options: '[0,10,0.1,""]', answer: '6.6' }
            expect(toReviewQuestion(slider)).to.include({ answerMode: 'fixed' })
            expect(planCorrection(slider, { explanation: 'A clearer reason.' }).data).to.deep.equal({ explanation: 'A clearer reason.' })
        })
    })
})

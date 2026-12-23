import { Router } from 'express'
import prisma from '../lib/db.js'
import { requireAuth, requireReviewer } from '../middleware/auth.js'
import { planCorrection, toReviewQuestion } from '../lib/contentReview.js'
import { planLessonCorrection, toReviewLesson } from '../lib/lessonReview.js'

const router = Router()

router.use(requireAuth)
router.use(requireReviewer)

// Reports are read for their reason only. Who sent one, and anything they
// typed, stays with the admin.
const QUESTION_SELECT = {
    id: true,
    version: true,
    type: true,
    prompt: true,
    options: true,
    answer: true,
    explanation: true,
    imageUrl: true,
    assets: true,
    sourceUrl: true,
    sourceTitle: true,
    ukLevel: { select: { title: true } },
    topic: { select: { title: true, track: { select: { title: true } } } },
    reports: { where: { status: 'open' }, select: { reason: true } },
}

const LIVE = { isPublished: true, topic: { track: { isLive: true } } }

// Candidates are drawn from the front of the queue at random, so teachers
// working through the same course rarely open the same question.
const CANDIDATES = 20
const MAX_SKIPPED = 50

const asId = (value) => (typeof value === 'string' && value ? value : undefined)

function waitingFor(userId, { trackId, topicId } = {}) {
    return {
        isPublished: true,
        reviewStatus: { not: 'approved' },
        topic: { track: { isLive: true }, ...(asId(trackId) && { trackId }) },
        ...(asId(topicId) && { topicId }),
        reviews: { none: { reviewerId: userId, action: 'flagged' } },
    }
}

// A lesson this teacher passed on comes back once the admin has dealt with it.
function lessonsWaitingFor(userId, trackId) {
    return {
        isPublished: true,
        reviewedAt: null,
        topic: { track: { isLive: true }, ...(asId(trackId) && { trackId }) },
        reviews: { none: { reviewerId: userId, action: 'flagged', resolvedAt: null } },
    }
}

const LESSON_ORDER = [{ topic: { sortOrder: 'asc' } }, { topicId: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }]
const LESSON_INCLUDE = {
    topic: { select: { title: true, trackId: true, ukLevel: { select: { title: true } }, track: { select: { title: true } } } },
}

/** The next unchecked lesson after this one, wrapping round to the start. */
async function nextLessonId(userId, lesson) {
    const [all, waiting] = await Promise.all([
        prisma.lesson.findMany({ where: { ...LIVE, topic: { trackId: lesson.topic.trackId, track: { isLive: true } } }, orderBy: LESSON_ORDER, select: { id: true } }),
        prisma.lesson.findMany({ where: lessonsWaitingFor(userId, lesson.topic.trackId), select: { id: true } }),
    ])
    const open = new Set(waiting.map((item) => item.id))
    const position = all.findIndex((item) => item.id === lesson.id)
    const inOrder = [...all.slice(position + 1), ...all.slice(0, Math.max(position, 0))]
    return inOrder.find((item) => open.has(item.id))?.id || null
}

async function nextQuestion(userId, queue = {}) {
    const where = waitingFor(userId, queue)
    const skipped = (Array.isArray(queue.skip) ? queue.skip : []).filter(asId).slice(-MAX_SKIPPED)
    const [remaining, candidates] = await Promise.all([
        prisma.question.count({ where }),
        prisma.question.findMany({
            where: { ...where, id: { notIn: skipped } },
            orderBy: [{ topic: { sortOrder: 'asc' } }, { createdAt: 'asc' }, { id: 'asc' }],
            take: CANDIDATES,
            select: { id: true },
        }),
    ])
    if (candidates.length === 0) return { question: null, remaining }

    const { id } = candidates[Math.floor(Math.random() * candidates.length)]
    const question = await prisma.question.findUnique({ where: { id }, select: QUESTION_SELECT })
    return { question: question && toReviewQuestion(question), remaining }
}

router.get('/summary', async (req, res, next) => {
    try {
        const [tracks, totals, waiting, questionsByMe, lessons, lessonsWaiting, lessonsByMe] = await Promise.all([
            prisma.track.findMany({
                where: { isLive: true },
                orderBy: { title: 'asc' },
                select: {
                    id: true,
                    title: true,
                    topics: { orderBy: { sortOrder: 'asc' }, select: { id: true, title: true } },
                },
            }),
            prisma.question.groupBy({ by: ['topicId'], where: LIVE, _count: { _all: true } }),
            prisma.question.groupBy({ by: ['topicId'], where: waitingFor(req.user.id), _count: { _all: true } }),
            prisma.questionReview.count({ where: { reviewerId: req.user.id } }),
            prisma.lesson.groupBy({ by: ['topicId'], where: LIVE, _count: { _all: true } }),
            prisma.lesson.groupBy({ by: ['topicId'], where: lessonsWaitingFor(req.user.id), _count: { _all: true } }),
            prisma.lessonReview.count({ where: { reviewerId: req.user.id, action: { not: 'saved' } } }),
        ])
        const countOf = (groups) => new Map(groups.map((group) => [group.topicId, group._count._all]))
        const lessonsByTopic = countOf(lessons)
        const lessonsWaitingByTopic = countOf(lessonsWaiting)
        const totalByTopic = countOf(totals)
        const waitingByTopic = countOf(waiting)
        const sum = (topics, field) => topics.reduce((total, topic) => total + topic[field], 0)

        const courses = tracks.map((track) => {
            const topics = track.topics
                .map((topic) => ({
                    ...topic,
                    total: totalByTopic.get(topic.id) || 0,
                    waiting: waitingByTopic.get(topic.id) || 0,
                    lessons: lessonsByTopic.get(topic.id) || 0,
                    lessonsWaiting: lessonsWaitingByTopic.get(topic.id) || 0,
                }))
                .filter((topic) => topic.total > 0 || topic.lessons > 0)
            return {
                id: track.id,
                title: track.title,
                total: sum(topics, 'total'),
                waiting: sum(topics, 'waiting'),
                lessons: sum(topics, 'lessons'),
                lessonsWaiting: sum(topics, 'lessonsWaiting'),
                topics,
            }
        }).filter((course) => course.total > 0 || course.lessons > 0)

        res.json({ reviewerName: req.user.displayName || '', checkedByMe: questionsByMe + lessonsByMe, courses })
    } catch (error) {
        next(error)
    }
})

router.put('/name', async (req, res, next) => {
    try {
        const name = typeof req.body?.name === 'string' ? req.body.name.replace(/\s+/g, ' ').trim() : ''
        if (name.length < 2 || name.length > 50) {
            return res.status(400).json({ error: 'Invalid name', message: 'Enter a name between 2 and 50 characters.' })
        }
        await prisma.user.update({ where: { id: req.user.id }, data: { displayName: name } })
        res.json({ reviewerName: name })
    } catch (error) {
        next(error)
    }
})

router.post('/next', async (req, res, next) => {
    try {
        res.json(await nextQuestion(req.user.id, req.body || {}))
    } catch (error) {
        next(error)
    }
})

router.get('/questions/:id', async (req, res, next) => {
    try {
        const question = await prisma.question.findFirst({
            where: { id: req.params.id, ...LIVE },
            select: QUESTION_SELECT,
        })
        if (!question) return res.status(404).json({ error: 'Question not found' })
        res.json({ question: toReviewQuestion(question) })
    } catch (error) {
        next(error)
    }
})

// decision: approve (with or without corrections) or flag (pass to the admin).
router.post('/questions/:id', async (req, res, next) => {
    try {
        const { decision, version, edits, note, queue } = req.body || {}
        const reviewerName = req.user.displayName?.trim()

        if (!['approve', 'flag'].includes(decision) || !Number.isInteger(version)) {
            return res.status(400).json({ error: 'Invalid decision', message: 'Choose approve or pass to the admin.' })
        }
        if (!reviewerName) {
            return res.status(400).json({ error: 'Name required', message: 'Add your name before you check questions.' })
        }
        const cleanNote = typeof note === 'string' ? note.trim() : ''
        if (decision === 'flag' && (cleanNote.length < 5 || cleanNote.length > 1000)) {
            return res.status(400).json({ error: 'Note required', message: 'Say what is wrong, in 5 to 1,000 characters.' })
        }

        const question = await prisma.question.findFirst({ where: { id: req.params.id, ...LIVE } })
        if (!question) return res.status(404).json({ error: 'Question not found' })

        const plan = decision === 'approve' ? planCorrection(question, edits) : { data: {}, before: {} }
        if (plan.error) return res.status(400).json({ error: 'Check your changes', message: plan.error })

        const corrected = Object.keys(plan.data).length > 0
        const action = decision === 'flag' ? 'flagged' : corrected ? 'corrected' : 'approved'

        const saved = await prisma.$transaction(async (tx) => {
            // The version check stops two people overwriting each other.
            const { count } = await tx.question.updateMany({
                where: { id: question.id, version, isPublished: true },
                // Passing a question on also withdraws an earlier approval.
                data: decision === 'flag' ? {
                    ...(question.reviewStatus === 'approved'
                        ? { reviewStatus: 'in_review', reviewedBy: null, reviewedAt: null }
                        : { version }),
                } : {
                    ...plan.data,
                    ...(corrected && { version: { increment: 1 } }),
                    reviewStatus: 'approved',
                    reviewedBy: reviewerName,
                    reviewedAt: new Date(),
                },
            })
            if (count === 0) return false

            await tx.questionReview.create({
                data: {
                    questionId: question.id,
                    reviewerId: req.user.id,
                    reviewerName,
                    action,
                    note: cleanNote || null,
                    before: corrected ? JSON.stringify(plan.before) : null,
                    questionVersion: version,
                },
            })
            if (decision === 'flag') {
                await tx.questionReport.create({
                    data: {
                        questionId: question.id,
                        userId: req.user.id,
                        reason: 'other',
                        details: `Teacher check: ${cleanNote}`,
                    },
                })
            }
            return true
        })
        if (!saved) {
            return res.status(409).json({
                error: 'Question changed',
                message: 'Someone else has just changed this question. Your changes were not saved. Open it again to see the latest version.',
            })
        }

        res.json({ action, next: await nextQuestion(req.user.id, queue || {}) })
    } catch (error) {
        next(error)
    }
})

// ─── Lessons ──────────────────────────────────────────────────────────────────
router.get('/lessons', async (req, res, next) => {
    try {
        const trackId = asId(req.query.trackId)
        if (!trackId) return res.status(400).json({ error: 'Choose a course' })
        const lessons = await prisma.lesson.findMany({
            where: { isPublished: true, topic: { trackId, track: { isLive: true } } },
            orderBy: LESSON_ORDER,
            select: {
                id: true,
                title: true,
                estMinutes: true,
                reviewedBy: true,
                reviewedAt: true,
                topic: { select: { id: true, title: true } },
                reviews: { where: { reviewerId: req.user.id, action: 'flagged', resolvedAt: null }, select: { id: true }, take: 1 },
            },
        })
        res.json({
            lessons: lessons.map(({ reviews, reviewedAt, reviewedBy, ...lesson }) => ({
                ...lesson,
                status: reviewedAt ? 'approved' : reviews.length ? 'flagged' : 'waiting',
                reviewedBy: reviewedAt ? reviewedBy : null,
            })),
        })
    } catch (error) {
        next(error)
    }
})

router.get('/lessons/:id', async (req, res, next) => {
    try {
        const lesson = await prisma.lesson.findFirst({ where: { id: req.params.id, ...LIVE }, include: LESSON_INCLUDE })
        if (!lesson) return res.status(404).json({ error: 'Lesson not found' })
        res.json({ lesson: toReviewLesson(lesson) })
    } catch (error) {
        next(error)
    }
})

// decision: approve (with or without corrections), save (keep corrections but
// finish checking later) or flag (pass to the admin).
router.post('/lessons/:id', async (req, res, next) => {
    try {
        const { decision, version, edits, note } = req.body || {}
        const reviewerName = req.user.displayName?.trim()

        if (!['approve', 'save', 'flag'].includes(decision) || !Number.isInteger(version)) {
            return res.status(400).json({ error: 'Invalid decision', message: 'Choose approve, save or pass to the admin.' })
        }
        if (!reviewerName) {
            return res.status(400).json({ error: 'Name required', message: 'Add your name before you check lessons.' })
        }
        const cleanNote = typeof note === 'string' ? note.trim() : ''
        if (decision === 'flag' && (cleanNote.length < 5 || cleanNote.length > 1000)) {
            return res.status(400).json({ error: 'Note required', message: 'Say what is wrong, in 5 to 1,000 characters.' })
        }

        const lesson = await prisma.lesson.findFirst({ where: { id: req.params.id, ...LIVE }, include: LESSON_INCLUDE })
        if (!lesson) return res.status(404).json({ error: 'Lesson not found' })

        const plan = decision === 'flag' ? { data: {}, before: {} } : planLessonCorrection(lesson, edits)
        if (plan.error) return res.status(400).json({ error: 'Check your changes', message: plan.error })

        const corrected = Object.keys(plan.data).length > 0
        if (decision === 'save' && !corrected) {
            return res.status(400).json({ error: 'Nothing to save', message: 'You have not changed anything yet.' })
        }
        const action = { flag: 'flagged', save: 'saved', approve: corrected ? 'corrected' : 'approved' }[decision]
        // Saving or passing on means the lesson is not approved as it stands.
        const review = decision === 'approve'
            ? { reviewedBy: reviewerName, reviewedAt: new Date() }
            : { reviewedBy: null, reviewedAt: null }

        const saved = await prisma.$transaction(async (tx) => {
            const { count } = await tx.lesson.updateMany({
                where: { id: lesson.id, version, isPublished: true },
                data: { ...plan.data, ...review, ...(corrected && { version: { increment: 1 } }) },
            })
            if (count === 0) return false
            await tx.lessonReview.create({
                data: {
                    lessonId: lesson.id,
                    reviewerId: req.user.id,
                    reviewerName,
                    action,
                    note: cleanNote || null,
                    before: corrected ? JSON.stringify(plan.before) : null,
                    lessonVersion: version,
                },
            })
            return true
        })
        if (!saved) {
            return res.status(409).json({
                error: 'Lesson changed',
                message: 'Someone else has just changed this lesson. Your changes were not saved. Copy anything you need, then open it again.',
            })
        }

        if (decision === 'save') {
            const fresh = await prisma.lesson.findUnique({ where: { id: lesson.id }, include: LESSON_INCLUDE })
            return res.json({ action, lesson: toReviewLesson(fresh) })
        }
        res.json({ action, nextLessonId: await nextLessonId(req.user.id, lesson) })
    } catch (error) {
        next(error)
    }
})

export default router

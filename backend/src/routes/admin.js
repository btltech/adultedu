
import express from 'express'
import prisma from '../lib/db.js'
import logger from '../lib/logger.js'
import { requireAuth, requireAdmin } from '../middleware/auth.js'
import { validate, questionCreateSchema, questionUpdateSchema } from '../middleware/validate.js'
import {
    hasLiveContentChange,
    publicationReadinessIssues,
    reviewDataFromBody,
} from '../lib/contentQuality.js'

const router = express.Router()

function rejectUnreadyPublication(res, candidate) {
    const issues = publicationReadinessIssues(candidate)
    if (issues.length === 0) return false

    res.status(422).json({
        error: 'Content review required',
        message: 'This question cannot be published until its source and review record are complete.',
        details: issues,
    })
    return true
}


// Protect all admin routes
router.use(requireAuth)
router.use(requireAdmin)

// ==========================================
// Dashboard Stats
// ==========================================
router.get('/stats', async (req, res, next) => {
    try {
        const [
            userCount,
            questionCount,
            trackCount,
            completedLessons,
            activeSessions
        ] = await Promise.all([
            prisma.user.count(),
            prisma.question.count(),
            prisma.track.count({ where: { isLive: true } }),
            prisma.enrollment.count(), // Rough proxy for activity
            prisma.session.count({
                where: { expiresAt: { gt: new Date() } }
            })
        ])

        res.json({
            users: userCount,
            questions: questionCount,
            liveTracks: trackCount,
            enrollments: completedLessons,
            activeSessions
        })
    } catch (error) {
        next(error)
    }
})

// ==========================================
// User Management
// ==========================================
router.get('/users', async (req, res, next) => {
    try {
        const page = parseInt(req.query.page) || 1
        const limit = parseInt(req.query.limit) || 20
        const skip = (page - 1) * limit
        const search = req.query.search || ''

        const where = search ? {
            email: { contains: search, mode: 'insensitive' }
        } : {}

        const [users, total] = await Promise.all([
            prisma.user.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true,
                    email: true,
                    displayName: true,
                    role: true,
                    emailVerifiedAt: true,
                    createdAt: true,
                    _count: {
                        select: { enrollments: true }
                    }
                }
            }),
            prisma.user.count({ where })
        ])

        res.json({
            users,
            pagination: {
                total,
                page,
                pages: Math.ceil(total / limit)
            }
        })
    } catch (error) {
        next(error)
    }
})

// Give or remove access to the question checking page. Only learner and
// reviewer accounts can be switched here, so this can never create an admin
// or lock one out.
router.put('/users/:id/role', async (req, res, next) => {
    try {
        const { role } = req.body || {}
        if (!['user', 'reviewer'].includes(role)) {
            return res.status(400).json({ error: 'Invalid role', message: 'Choose learner or reviewer.' })
        }
        const { count } = await prisma.user.updateMany({
            where: { id: req.params.id, role: { in: ['user', 'reviewer'] } },
            data: { role },
        })
        if (count === 0) {
            return res.status(409).json({ error: 'Role not changed', message: 'This account cannot be changed here.' })
        }
        logger.info('User role changed', { userId: req.params.id, role, changedBy: req.user.id })
        res.json({ id: req.params.id, role })
    } catch (error) {
        next(error)
    }
})

// ==========================================
// Content Management (Questions)
// ==========================================
router.get('/questions', async (req, res, next) => {
    try {
        const page = parseInt(req.query.page) || 1
        const limit = parseInt(req.query.limit) || 20
        const skip = (page - 1) * limit
        const search = req.query.search || ''
        const type = req.query.type || '' // 'mcq', 'true_false'
        const status = req.query.status || '' // 'published', 'draft'
        const topicId = req.query.topicId || ''
        const trackId = req.query.trackId || ''

        const where = {
            AND: [
                search ? { prompt: { contains: search, mode: 'insensitive' } } : {},
                type ? { type: type } : {},
                status === 'published' ? { isPublished: true } :
                    status === 'draft' ? { isPublished: false } : {},
                topicId ? { topicId: topicId } : {},
                trackId ? { topic: { trackId: trackId } } : {}
            ]
        }

        const [questions, total] = await Promise.all([
            prisma.question.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    topic: {
                        select: {
                            title: true,
                            track: { select: { title: true } }
                        }
                    },
                    ukLevel: { select: { code: true } }
                }
            }),
            prisma.question.count({ where })
        ])

        res.json({
            questions,
            pagination: {
                total,
                page,
                pages: Math.ceil(total / limit)
            }
        })
    } catch (error) {
        next(error)
    }
})

// Get Single Question
router.get('/questions/:id', async (req, res, next) => {
    try {
        const { id } = req.params
        const question = await prisma.question.findUnique({
            where: { id },
            include: {
                topic: {
                    include: {
                        track: true,
                        topicOutcomes: {
                            include: {
                                outcome: true
                            }
                        }
                    }
                },
                ukLevel: true
            }
        })

        if (!question) {
            return res.status(404).json({ error: 'Question not found' })
        }

        res.json(question)
    } catch (error) {
        next(error)
    }
})

// Create Question
router.post('/questions', validate(questionCreateSchema), async (req, res, next) => {
    try {
        const {
            topicId,
            ukLevelId,
            type,
            prompt,
            options,
            answer,
            explanation,
            difficulty,
            tags,
            imageUrl,
            assets,
            isPublished,
            sourceMeta
        } = req.body

        const reviewData = reviewDataFromBody(req.body)
        const candidate = {
            ...req.body,
            ...reviewData,
            contentRisk: reviewData.contentRisk || 'standard',
            reviewStatus: reviewData.reviewStatus || 'draft',
        }

        if (isPublished && rejectUnreadyPublication(res, candidate)) return

        const question = await prisma.question.create({
            data: {
                topicId,
                ukLevelId,
                type: type || 'mcq',
                prompt,
                options: options ? JSON.stringify(options) : null,
                answer: JSON.stringify(answer),
                explanation,
                difficulty: parseInt(difficulty) || 3,
                tags: tags ? JSON.stringify(tags) : null,
                imageUrl: imageUrl || null,
                assets: assets ? JSON.stringify(assets) : null,
                isPublished: !!isPublished,
                sourceMeta: sourceMeta ? JSON.stringify(sourceMeta) : null,
                ...reviewData,
            },
            include: {
                topic: true,
                ukLevel: true
            }
        })

        res.status(201).json(question)
    } catch (error) {
        next(error)
    }
})

// Update Question
router.put('/questions/:id', validate(questionUpdateSchema), async (req, res, next) => {
    try {
        const { id } = req.params
        const {
            topicId,
            ukLevelId,
            type,
            prompt,
            options,
            answer,
            explanation,
            difficulty,
            tags,
            imageUrl,
            assets,
            isPublished,
            sourceMeta
        } = req.body

        const existing = await prisma.question.findUnique({
            where: { id },
            select: {
                id: true,
                isPublished: true,
                sourceUrl: true,
                sourceTitle: true,
                sourceCheckedAt: true,
                curriculumObjective: true,
                contentRisk: true,
                reviewStatus: true,
                reviewedBy: true,
                reviewedAt: true,
                reviewDueAt: true,
            },
        })

        if (!existing) {
            return res.status(404).json({ error: 'Question not found' })
        }

        const reviewData = reviewDataFromBody(req.body)
        const willBePublished = isPublished ?? existing.isPublished
        const requiresGate = isPublished === true || (existing.isPublished && hasLiveContentChange(req.body))
        if (willBePublished && requiresGate && rejectUnreadyPublication(res, {
            ...existing,
            ...req.body,
            ...reviewData,
        })) return

        const question = await prisma.question.update({
            where: { id },
            data: (() => {
                const updateData = {
                    version: { increment: 1 }
                }

                if (topicId !== undefined) updateData.topicId = topicId
                if (ukLevelId !== undefined) updateData.ukLevelId = ukLevelId
                if (type !== undefined) updateData.type = type
                if (prompt !== undefined) updateData.prompt = prompt
                if (explanation !== undefined) updateData.explanation = explanation

                if (options !== undefined) {
                    updateData.options = options === null ? null : JSON.stringify(options)
                }

                if (answer !== undefined) {
                    updateData.answer = JSON.stringify(answer)
                }

                if (difficulty !== undefined) {
                    const parsed = parseInt(difficulty)
                    updateData.difficulty = Number.isNaN(parsed) ? undefined : parsed
                }

                if (tags !== undefined) {
                    updateData.tags = tags === null ? null : JSON.stringify(tags)
                }

                if (imageUrl !== undefined) {
                    updateData.imageUrl = imageUrl ? imageUrl : null
                }

                if (assets !== undefined) {
                    updateData.assets = assets === null ? null : JSON.stringify(assets)
                }

                if (isPublished !== undefined) {
                    updateData.isPublished = !!isPublished
                }

                if (sourceMeta !== undefined) {
                    updateData.sourceMeta = sourceMeta === null ? null : JSON.stringify(sourceMeta)
                }

                Object.assign(updateData, reviewData)

                return updateData
            })(),
            include: {
                topic: true,
                ukLevel: true
            }
        })

        res.json(question)
    } catch (error) {
        logger.error('Admin question update failed', {
            questionId: req.params.id,
            error: error.message,
            stack: error.stack,
        })
        next(error)
    }
})

router.delete('/questions/:id', async (req, res, next) => {
    try {
        const { id } = req.params
        await prisma.question.delete({ where: { id } })
        res.status(204).send()
    } catch (error) {
        next(error)
    }
})

// ==========================================
// Bulk Operations
// ==========================================

// Bulk Import Questions (JSON)
router.post('/bulk/import', async (req, res, next) => {
    try {
        const { questions } = req.body

        if (!Array.isArray(questions) || questions.length === 0) {
            return res.status(400).json({ error: 'questions array is required' })
        }

        if (questions.length > 500) {
            return res.status(400).json({ error: 'Maximum 500 questions per import' })
        }

        const results = {
            imported: 0,
            failed: 0,
            errors: []
        }

        for (const q of questions) {
            try {
                await prisma.question.create({
                    data: {
                        topicId: q.topicId,
                        ukLevelId: q.ukLevelId,
                        type: q.type || 'mcq',
                        prompt: q.prompt,
                        options: q.options ? JSON.stringify(q.options) : null,
                        answer: JSON.stringify(q.answer),
                        explanation: q.explanation || null,
                        difficulty: parseInt(q.difficulty) || 3,
                        tags: q.tags ? JSON.stringify(q.tags) : null,
                        // Imports are intentionally drafts. A reviewer must add provenance
                        // and approve each question through the single-question endpoint.
                        isPublished: false,
                        reviewStatus: 'draft',
                        contentRisk: q.contentRisk || 'standard',
                        sourceUrl: q.sourceUrl || null,
                        sourceTitle: q.sourceTitle || null,
                        sourceCheckedAt: q.sourceCheckedAt ? new Date(q.sourceCheckedAt) : null,
                        curriculumObjective: q.curriculumObjective || null,
                    }
                })
                results.imported++
            } catch (err) {
                results.failed++
                results.errors.push({
                    prompt: q.prompt?.substring(0, 50),
                    error: err.message
                })
            }
        }

        res.json(results)
    } catch (error) {
        next(error)
    }
})

// Bulk Export Questions (JSON)
router.get('/bulk/export', async (req, res, next) => {
    try {
        const { topicId, trackId, isPublished } = req.query

        const where = {
            AND: [
                topicId ? { topicId } : {},
                trackId ? { topic: { trackId } } : {},
                isPublished !== undefined ? { isPublished: isPublished === 'true' } : {}
            ]
        }

        const questions = await prisma.question.findMany({
            where,
            include: {
                topic: { select: { id: true, title: true } },
                ukLevel: { select: { code: true, title: true } }
            },
            orderBy: { createdAt: 'desc' }
        })

        // Format for export
        const exportData = questions.map(q => ({
            id: q.id,
            topicId: q.topicId,
            topicTitle: q.topic?.title,
            ukLevelId: q.ukLevelId,
            ukLevelCode: q.ukLevel?.code,
            type: q.type,
            prompt: q.prompt,
            options: q.options,
            answer: q.answer,
            explanation: q.explanation,
            difficulty: q.difficulty,
            tags: q.tags,
            sourceUrl: q.sourceUrl,
            sourceTitle: q.sourceTitle,
            sourceCheckedAt: q.sourceCheckedAt,
            curriculumObjective: q.curriculumObjective,
            contentRisk: q.contentRisk,
            reviewStatus: q.reviewStatus,
            reviewedBy: q.reviewedBy,
            reviewedAt: q.reviewedAt,
            reviewDueAt: q.reviewDueAt,
            isPublished: q.isPublished
        }))

        res.json({
            count: exportData.length,
            questions: exportData
        })
    } catch (error) {
        next(error)
    }
})

// Bulk Update Questions
router.put('/bulk/update', async (req, res, next) => {
    try {
        const { ids, updates } = req.body

        if (!Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({ error: 'ids array is required' })
        }

        if (ids.length > 100) {
            return res.status(400).json({ error: 'Maximum 100 questions per bulk update' })
        }

        if (updates.isPublished === true) {
            return res.status(422).json({
                error: 'Content review required',
                message: 'Bulk publishing is disabled. Publish questions individually after adding source and reviewer details.',
            })
        }

        const allowedFields = ['topicId', 'ukLevelId', 'difficulty', 'isPublished', 'tags']
        const updateData = {}

        for (const field of allowedFields) {
            if (updates[field] !== undefined) {
                if (field === 'tags') {
                    updateData.tags = JSON.stringify(updates.tags)
                } else if (field === 'isPublished') {
                    updateData.isPublished = !!updates.isPublished
                } else {
                    updateData[field] = updates[field]
                }
            }
        }

        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({ error: 'No valid update fields provided' })
        }

        const result = await prisma.question.updateMany({
            where: { id: { in: ids } },
            data: {
                ...updateData,
                version: { increment: 1 }
            }
        })

        res.json({ updated: result.count })
    } catch (error) {
        next(error)
    }
})

// Bulk Delete Questions
router.delete('/bulk/delete', async (req, res, next) => {
    try {
        const { ids } = req.body

        if (!Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({ error: 'ids array is required' })
        }

        if (ids.length > 100) {
            return res.status(400).json({ error: 'Maximum 100 questions per bulk delete' })
        }

        const result = await prisma.question.deleteMany({
            where: { id: { in: ids } }
        })

        res.json({ deleted: result.count })
    } catch (error) {
        next(error)
    }
})

// Learner-reported question issues
router.get('/question-reports', async (req, res, next) => {
    try {
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
        const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25))
        const status = ['open', 'acknowledged', 'fixed', 'dismissed'].includes(req.query.status)
            ? req.query.status
            : ''
        const where = status ? { status } : {}
        const [reports, total] = await Promise.all([
            prisma.questionReport.findMany({
                where,
                skip: (page - 1) * limit,
                take: limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    question: {
                        select: {
                            id: true,
                            prompt: true,
                            isPublished: true,
                            topic: { select: { title: true, track: { select: { title: true, slug: true } } } },
                        },
                    },
                    user: { select: { email: true, displayName: true } },
                },
            }),
            prisma.questionReport.count({ where }),
        ])

        res.json({ reports, pagination: { total, page, pages: Math.ceil(total / limit) } })
    } catch (error) {
        next(error)
    }
})

router.put('/question-reports/:id', async (req, res, next) => {
    try {
        const { status, adminNote } = req.body || {}
        if (!['open', 'acknowledged', 'fixed', 'dismissed'].includes(status)) {
            return res.status(400).json({ error: 'Choose a valid report status' })
        }
        const report = await prisma.questionReport.update({
            where: { id: req.params.id },
            data: {
                status,
                adminNote: typeof adminNote === 'string' ? adminNote.trim().slice(0, 4000) || null : undefined,
            },
            select: { id: true, status: true, adminNote: true, updatedAt: true },
        })
        res.json(report)
    } catch (error) {
        if (error?.code === 'P2025') return res.status(404).json({ error: 'Report not found' })
        next(error)
    }
})

// ==========================================
// Lessons passed on by teachers
// ==========================================
router.get('/lesson-flags', async (req, res, next) => {
    try {
        const flags = await prisma.lessonReview.findMany({
            where: { action: 'flagged', resolvedAt: null },
            orderBy: { createdAt: 'desc' },
            take: 100,
            select: {
                id: true,
                note: true,
                reviewerName: true,
                createdAt: true,
                lesson: { select: { id: true, title: true, topic: { select: { title: true, track: { select: { title: true } } } } } },
            },
        })
        res.json({ flags })
    } catch (error) {
        next(error)
    }
})

router.put('/lesson-flags/:id', async (req, res, next) => {
    try {
        const { count } = await prisma.lessonReview.updateMany({
            where: { id: req.params.id, action: 'flagged', resolvedAt: null },
            data: { resolvedAt: new Date() },
        })
        if (count === 0) return res.status(404).json({ error: 'Note not found' })
        res.json({ ok: true })
    } catch (error) {
        next(error)
    }
})

export default router

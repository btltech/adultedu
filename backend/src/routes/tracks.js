import { Router } from 'express'
import prisma from '../lib/db.js'
import {
    attachPublishedQuestionCounts,
    getPublishedQuestionCountMap,
    getTopicLevelMap,
} from '../lib/publishedQuestionCounts.js'
import { cache } from '../lib/cache.js'
import {
    normalizeFrameworkSlug,
    normalizeFrameworks,
    normalizeTrackCategory,
} from '../lib/curriculumTaxonomy.js'
import { visibleTopicsForLearner } from '../lib/curriculumVisibility.js'
import { optionalAuth } from '../middleware/auth.js'

const router = Router()

const PRACTICE_MINUTES_PER_QUESTION = 1.5
const TRACK_CACHE_TTL_SECONDS = 60
const TRACK_CACHE_HEADERS = 'public, max-age=60, stale-while-revalidate=300'

const LEARNING_GOAL_CONFIG = {
    workplace: {
        key: 'work-readiness',
        label: 'Work readiness',
    },
    qual_prep: {
        key: 'exam-prep',
        label: 'Exam preparation',
    },
    tech: {
        key: 'career-skills',
        label: 'Career and digital skills',
    },
    he: {
        key: 'academic-progression',
        label: 'Academic progression',
    },
}

function getLearningGoal(category) {
    return LEARNING_GOAL_CONFIG[normalizeTrackCategory(category)] || {
        key: 'structured-learning',
        label: 'Structured learning',
    }
}

function getStudyTimeBand(expectedStudyMinutes) {
    if (!Number.isFinite(expectedStudyMinutes) || expectedStudyMinutes <= 0) {
        return 'tbd'
    }

    if (expectedStudyMinutes <= 120) return 'short'
    if (expectedStudyMinutes <= 360) return 'medium'
    return 'long'
}

function getPublishedQuestionCount(topic) {
    return topic.publishedQuestionCount ?? topic._count?.questions ?? 0
}

function summarizeTrackLessonTime(topics) {
    const lessonCount = topics.reduce((count, topic) => count + topic.lessons.length, 0)
    const questionCount = topics.reduce((count, topic) => count + getPublishedQuestionCount(topic), 0)
    const estimatedMinutes = topics.reduce(
        (total, topic) => total + topic.lessons.reduce((topicTotal, lesson) => topicTotal + (lesson.estMinutes || 0), 0),
        0,
    )
    const practiceMinutes = questionCount > 0 ? Math.round(questionCount * PRACTICE_MINUTES_PER_QUESTION) : 0
    const expectedStudyMinutes = estimatedMinutes + practiceMinutes

    return {
        lessonCount,
        questionCount,
        estimatedMinutes,
        estimatedHours: estimatedMinutes > 0 ? Number((estimatedMinutes / 60).toFixed(1)) : null,
        practiceMinutes,
        expectedStudyMinutes: expectedStudyMinutes > 0 ? expectedStudyMinutes : null,
        expectedStudyHours: expectedStudyMinutes > 0 ? Number((expectedStudyMinutes / 60).toFixed(1)) : null,
        expectedStudyBand: getStudyTimeBand(expectedStudyMinutes),
    }
}

function formatTrack(track) {
    const visibleTopics = visibleTopicsForLearner(track.topics)
    const lessonSummary = summarizeTrackLessonTime(visibleTopics)
    const category = normalizeTrackCategory(track.category)
    const learningGoal = getLearningGoal(category)
    const frameworks = normalizeFrameworks(track.trackFrameworks)

    return {
        id: track.id,
        slug: track.slug,
        title: track.title,
        description: track.description,
        category,
        isLive: track.isLive,
        framework: frameworks[0]?.slug || null,
        frameworks,
        learningGoal,
        topics: visibleTopics.map(({ id, title }) => ({ id, title })),
        topicsCount: visibleTopics.length,
        lessonCount: lessonSummary.lessonCount,
        questionCount: lessonSummary.questionCount,
        estimatedMinutes: lessonSummary.estimatedMinutes,
        estimatedHours: lessonSummary.estimatedHours,
        practiceMinutes: lessonSummary.practiceMinutes,
        expectedStudyMinutes: lessonSummary.expectedStudyMinutes,
        expectedStudyHours: lessonSummary.expectedStudyHours,
        expectedStudyBand: lessonSummary.expectedStudyBand,
    }
}

function matchesTrackFilters(track, filters) {
    const query = filters.query.trim().toLowerCase()
    const frameworks = track.frameworks.map((framework) => framework.slug.toLowerCase())
    const frameworkTitles = track.frameworks.map((framework) => framework.title.toLowerCase())
    const topicTitles = track.topics.map((topic) => topic.title.toLowerCase())
    const haystack = [
        track.title,
        track.description || '',
        track.learningGoal.label,
        ...frameworks,
        ...frameworkTitles,
        ...topicTitles,
    ].join(' ').toLowerCase()

    if (query && !haystack.includes(query)) {
        return false
    }

    if (filters.category && normalizeTrackCategory(track.category) !== normalizeTrackCategory(filters.category)) {
        return false
    }

    if (filters.framework && !frameworks.includes(normalizeFrameworkSlug(filters.framework).toLowerCase())) {
        return false
    }

    if (filters.goal && track.learningGoal.key !== filters.goal) {
        return false
    }

    if (filters.studyTime && track.expectedStudyBand !== filters.studyTime) {
        return false
    }

    return true
}


/**
 * GET /api/tracks
 * List all tracks with their frameworks
 */
router.get('/tracks', async (req, res, next) => {
    try {
        const filters = {
            query: String(req.query.q || '').trim(),
            category: normalizeTrackCategory(req.query.category),
            framework: normalizeFrameworkSlug(req.query.framework),
            goal: String(req.query.goal || '').trim(),
            studyTime: String(req.query.studyTime || '').trim(),
        }

        const cacheKey = `tracks:list:v3:${JSON.stringify(filters)}`
        const { value: formattedTracks } = await cache.getOrSetJson(cacheKey, async () => {
            const tracks = await prisma.track.findMany({
                include: {
                    trackFrameworks: {
                        include: {
                            framework: true,
                        },
                    },
                    topics: {
                        select: {
                            id: true,
                            title: true,
                            lessons: {
                                where: { isPublished: true },
                                select: { estMinutes: true },
                            },
                        },
                        orderBy: { sortOrder: 'asc' },
                    },
                },
                orderBy: [
                    { isLive: 'desc' },
                    { createdAt: 'asc' },
                ],
            })

            const topicIds = tracks.flatMap((track) => track.topics.map((topic) => topic.id))
            const questionCountMap = await getPublishedQuestionCountMap(topicIds)
            const tracksWithCounts = tracks.map((track) => ({
                ...track,
                topics: attachPublishedQuestionCounts(track.topics, questionCountMap),
            }))

            return tracksWithCounts.map(formatTrack).filter((track) => matchesTrackFilters(track, filters))
        }, { EX: TRACK_CACHE_TTL_SECONDS })

        return res.set('Cache-Control', TRACK_CACHE_HEADERS).json(formattedTracks)
    } catch (error) {
        next(error)
    }
})

/**
 * GET /api/tracks/:slug
 * Get a single track with topics
 */
router.get('/tracks/:slug', optionalAuth, async (req, res, next) => {
    try {
        const includeEmptyTopics = req.user?.role === 'admin'
        const cacheKey = `tracks:detail:v3:${includeEmptyTopics ? 'admin' : 'learner'}:${req.params.slug}`
        const cached = await cache.getJson(cacheKey)
        if (cached !== null) {
            return res.set('Cache-Control', TRACK_CACHE_HEADERS).json(cached)
        }

        const track = await prisma.track.findUnique({
            where: { slug: req.params.slug },
            include: {
                trackFrameworks: {
                    include: {
                        framework: true,
                    },
                },
                topics: {
                    include: {
                        ukLevel: true,
                        topicOutcomes: {
                            orderBy: { outcome: { code: 'asc' } },
                            include: {
                                outcome: true
                            }
                        },
                        lessons: {
                            where: { isPublished: true },
                            select: { id: true, title: true, estMinutes: true },
                            orderBy: { sortOrder: 'asc' },
                        },
                    },
                    orderBy: { sortOrder: 'asc' },
                },
            },
        })

        if (!track) {
            return res.status(404).json({ error: 'Track not found' })
        }

        const topicIds = track.topics.map((topic) => topic.id)
        const [questionCountMap, levelMap] = await Promise.all([getPublishedQuestionCountMap(topicIds), getTopicLevelMap(topicIds)])
        const topicsWithCounts = attachPublishedQuestionCounts(track.topics, questionCountMap)
        const hydratedTrack = {
            ...track,
            topics: includeEmptyTopics ? topicsWithCounts : visibleTopicsForLearner(topicsWithCounts),
        }

        const lessonSummary = summarizeTrackLessonTime(hydratedTrack.topics)
        const category = normalizeTrackCategory(hydratedTrack.category)
        const learningGoal = getLearningGoal(category)

        const formatted = {
            id: hydratedTrack.id,
            slug: hydratedTrack.slug,
            title: hydratedTrack.title,
            description: hydratedTrack.description,
            category,
            isLive: hydratedTrack.isLive,
            learningGoal,
            lessonCount: lessonSummary.lessonCount,
            questionCount: lessonSummary.questionCount,
            estimatedMinutes: lessonSummary.estimatedMinutes,
            estimatedHours: lessonSummary.estimatedHours,
            practiceMinutes: lessonSummary.practiceMinutes,
            expectedStudyMinutes: lessonSummary.expectedStudyMinutes,
            expectedStudyHours: lessonSummary.expectedStudyHours,
            expectedStudyBand: lessonSummary.expectedStudyBand,
            frameworks: normalizeFrameworks(hydratedTrack.trackFrameworks),
            topics: hydratedTrack.topics.map(topic => ({
                id: topic.id,
                title: topic.title,
                description: topic.description,
                ukLevel: {
                    code: topic.ukLevel.code,
                    title: topic.ukLevel.title,
                },
                levels: levelMap.get(topic.id),
                outcomes: topic.topicOutcomes.map(to => ({
                    code: to.outcome.code,
                    description: to.outcome.description
                })),
                lessons: topic.lessons,
                questionCount: topic.publishedQuestionCount,
            })),
        }

        await cache.setJson(cacheKey, formatted, { EX: TRACK_CACHE_TTL_SECONDS })
        return res.set('Cache-Control', TRACK_CACHE_HEADERS).json(formatted)
    } catch (error) {
        next(error)
    }
})

export default router

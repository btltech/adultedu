import { Router } from 'express'
import prisma from '../lib/db.js'
import { requireAuth } from '../middleware/auth.js'
import { saveLearnerProfileSnapshot } from '../lib/learnerOnboarding.js'
import { isCorrectOptionText } from '../lib/scoring.js'
import { questionPicture } from '../lib/questionPicture.js'
import { IN_PRACTICE } from '../lib/practiceQuestions.js'

const router = Router()

const LEVELS = ['E1', 'E2', 'E3', 'L1', 'L2', 'L3']
const LEVEL_PASS_PERCENT = 70
const MIN_QUESTIONS = 10
const MAX_QUESTIONS = 15

/**
 * The highest level passed without failing one below it. Levels the course does
 * not test are skipped. A learner who passes none starts at its lowest level.
 */
export function recommendLevel(scores, counts) {
    const tested = LEVELS.filter((level) => counts[level] > 0)
    let recommended = tested[0]
    for (const level of tested) {
        if (((scores[level] || 0) / counts[level]) * 100 < LEVEL_PASS_PERCENT) break
        recommended = level
    }
    return recommended
}

/**
 * GET /api/diagnostic/:trackSlug/start
 * Start a diagnostic assessment for a track
 */
router.get('/diagnostic/:trackSlug/start', requireAuth, async (req, res, next) => {
    try {
        const { trackSlug } = req.params

        // Find the track
        const track = await prisma.track.findUnique({
            where: { slug: trackSlug, isLive: true },
            include: {
                topics: {
                    include: {
                        ukLevel: true,
                        questions: {
                            where: {
                                ...IN_PRACTICE,
                                type: { in: ['mcq', 'true_false', 'scenario'] },
                                options: { not: null },
                            },
                            take: MIN_QUESTIONS, // Get extra to randomize
                            select: {
                                id: true,
                                prompt: true,
                                imageUrl: true,
                                assets: true,
                                options: true,
                                type: true,
                                difficulty: true,
                                ukLevelId: true,
                            }
                        }
                    }
                }
            }
        })

        if (!track) {
            return res.status(404).json({ error: 'Track not found' })
        }

        // Group questions by UK level
        const questionsByLevel = {}
        for (const topic of track.topics) {
            const levelCode = topic.ukLevel?.code || 'L1'
            if (!questionsByLevel[levelCode]) {
                questionsByLevel[levelCode] = []
            }
            questionsByLevel[levelCode].push(...topic.questions)
        }

        // Select questions for diagnostic (adaptive selection)
        // Start with Entry Level, then progress based on correct answers
        const diagnosticQuestions = []
        const levels = LEVELS.filter((level) => questionsByLevel[level]?.length > 0)
        const questionsPerLevel = Math.max(2, Math.min(MIN_QUESTIONS, Math.ceil(MIN_QUESTIONS / Math.max(1, levels.length))))

        for (const level of levels) {
            const levelQuestions = questionsByLevel[level]
            // Shuffle and take questionsPerLevel
            const shuffled = [...levelQuestions]
            for (let i = shuffled.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
            }
            const selected = shuffled.slice(0, questionsPerLevel)

            for (const q of selected) {
                let options = []
                try {
                    options = JSON.parse(q.options || '[]')
                } catch { options = [] }

                diagnosticQuestions.push({
                    id: q.id,
                    prompt: q.prompt,
                    ...questionPicture(q),
                    options,
                    type: q.type,
                    level,
                })
            }
        }

        const finalQuestions = diagnosticQuestions.slice(0, MAX_QUESTIONS)

        res.json({
            track: {
                id: track.id,
                slug: track.slug,
                title: track.title,
            },
            questions: finalQuestions,
            totalQuestions: finalQuestions.length,
        })
    } catch (error) {
        next(error)
    }
})

/**
 * POST /api/diagnostic/:trackSlug/submit
 * Submit diagnostic answers and get recommended level
 */
router.post('/diagnostic/:trackSlug/submit', requireAuth, async (req, res, next) => {
    try {
        const { trackSlug } = req.params
        const { answers } = req.body // Array of { questionId, answer }

        if (!answers || !Array.isArray(answers)) {
            return res.status(400).json({ error: 'answers array is required' })
        }

        const track = await prisma.track.findUnique({
            where: { slug: trackSlug, isLive: true }
        })

        if (!track) {
            return res.status(404).json({ error: 'Track not found' })
        }

        // Fetch questions and check answers
        const answerByQuestionId = new Map(answers.slice(0, MAX_QUESTIONS).map((entry) => [entry?.questionId, entry?.answer]))
        const questionIds = [...answerByQuestionId.keys()].filter((id) => typeof id === 'string')
        const questions = await prisma.question.findMany({
            where: { id: { in: questionIds }, isPublished: true, topic: { trackId: track.id } },
            include: { topic: { select: { ukLevel: { select: { code: true } } } } }
        })

        // Calculate score per level
        const levelScores = {}
        const levelCounts = {}

        for (const question of questions) {
            const userAnswer = answerByQuestionId.get(question.id)
            // The same level that was used to choose the question.
            const levelCode = question.topic.ukLevel?.code || 'L1'

            if (!levelScores[levelCode]) {
                levelScores[levelCode] = 0
                levelCounts[levelCode] = 0
            }

            levelCounts[levelCode]++

            // Check if answer is correct
            let correctAnswer
            try {
                correctAnswer = JSON.parse(question.answer)
            } catch {
                correctAnswer = question.answer
            }

            let options = []
            try {
                options = JSON.parse(question.options || '[]')
            } catch { options = [] }

            // Resolve index to value if needed (prefer literal option match first)
            if (Array.isArray(options) && options.length > 0) {
                if (typeof correctAnswer === 'number' && Number.isInteger(correctAnswer) && options[correctAnswer]) {
                    correctAnswer = options[correctAnswer]
                } else if (typeof correctAnswer === 'string') {
                    const trimmed = correctAnswer.trim()
                    const literalMatch = options.find((o) => String(o).trim() === trimmed)
                    if (literalMatch !== undefined) {
                        correctAnswer = literalMatch
                    } else if (/^\d+$/.test(trimmed)) {
                        const idx = parseInt(trimmed, 10)
                        if (idx >= 0 && idx < options.length && options[idx] !== undefined) {
                            correctAnswer = options[idx]
                        }
                    }
                }
            }

            const isCorrect = isCorrectOptionText({ options, correctAnswer, userAnswer })

            if (isCorrect) {
                levelScores[levelCode]++
            }

            // Record attempt
            await prisma.attempt.create({
                data: {
                    userId: req.user.id,
                    questionId: question.id,
                    isCorrect,
                    userAnswer: JSON.stringify(userAnswer ?? null),
                }
            })
        }

        const totalCorrect = Object.values(levelScores).reduce((a, b) => a + b, 0)
        const totalQuestions = Object.values(levelCounts).reduce((a, b) => a + b, 0)
        if (totalQuestions === 0) {
            return res.status(400).json({ error: 'No answers to mark', message: 'Please start the level check again.' })
        }
        const overallPercentage = Math.round((totalCorrect / totalQuestions) * 100)
        const recommendedLevel = recommendLevel(levelScores, levelCounts)

        // Get the ukLevel record
        const ukLevel = await prisma.ukLevel.findUnique({
            where: { code: recommendedLevel }
        })

        // Create or update enrollment with recommended level
        await prisma.enrollment.upsert({
            where: {
                userId_trackId: {
                    userId: req.user.id,
                    trackId: track.id,
                }
            },
            update: {
                currentUkLevelId: ukLevel?.id,
            },
            create: {
                userId: req.user.id,
                trackId: track.id,
                currentUkLevelId: ukLevel?.id,
            }
        })

        await saveLearnerProfileSnapshot(prisma, req.user.id, {
            recommendedTrack: {
                id: track.id,
                slug: track.slug,
                title: track.title,
                category: track.category,
                learningGoal: null,
                expectedStudyMinutes: null,
                expectedStudyBand: 'tbd',
                questionCount: totalQuestions,
                framework: null,
            },
            selectedTrack: {
                id: track.id,
                slug: track.slug,
                title: track.title,
                category: track.category,
                learningGoal: null,
                expectedStudyMinutes: null,
                expectedStudyBand: 'tbd',
                questionCount: totalQuestions,
                framework: null,
            },
            recommendedLevel: ukLevel
                ? { code: ukLevel.code, title: ukLevel.title }
                : { code: recommendedLevel, title: recommendedLevel },
            nextStepChoice: 'diagnostic-complete',
        }, 'diagnostic')

        res.json({
            recommendedLevel,
            levelTitle: ukLevel?.title || recommendedLevel,
            overallScore: {
                correct: totalCorrect,
                total: totalQuestions,
                percentage: overallPercentage,
            },
            levelBreakdown: LEVELS.map(level => ({
                level,
                correct: levelScores[level] || 0,
                total: levelCounts[level] || 0,
                percentage: levelCounts[level]
                    ? Math.round(((levelScores[level] || 0) / levelCounts[level]) * 100)
                    : 0,
            })).filter(l => l.total > 0),
            message: `Based on your results, we recommend starting at ${recommendedLevel} (${ukLevel?.title || recommendedLevel})`
        })
    } catch (error) {
        next(error)
    }
})

export default router

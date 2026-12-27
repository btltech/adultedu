import { Router } from 'express'
import prisma from '../lib/db.js'
import { MOCK_EXAMS } from '../lib/mockExamList.js'
import { buildMock, describeMock, findMock, mockLabel } from '../lib/mockExams.js'

const router = Router()

// Only questions marked for the mocks. `sourceMeta` is JSON kept as text.
const forMocks = { isPublished: true, sourceMeta: { contains: '"mock":' } }

// GET the timed mocks that can be taken now
router.get('/public/mocks', async (req, res, next) => {
    try {
        const slugs = [...new Set(MOCK_EXAMS.map(({ track }) => track))]
        const marked = await prisma.question.findMany({
            where: { ...forMocks, topic: { track: { slug: { in: slugs }, isLive: true } } },
            select: { sourceMeta: true, topic: { select: { track: { select: { slug: true } } } } },
        })
        const tracks = new Set()
        const papers = new Map()
        for (const question of marked) {
            const label = mockLabel(question)
            if (label?.paper) papers.set(label.paper, (papers.get(label.paper) || 0) + 1)
            else if (label) tracks.add(question.topic.track.slug)
        }

        res.json({
            mocks: MOCK_EXAMS
                .filter(({ track, sections }) => (sections[0].paper ? papers.has(sections[0].paper) : tracks.has(track)))
                .map((mock) => {
                    const described = describeMock(mock)
                    const { paper } = mock.sections[0]
                    if (paper) described.sections[0].questions = papers.get(paper)
                    return described
                }),
        })
    } catch (error) {
        next(error)
    }
})

// GET one sitting of a mock: a fresh set of questions, without the answers
router.get('/public/mocks/:id', async (req, res, next) => {
    try {
        const mock = findMock(req.params.id)
        if (!mock) return res.status(404).json({ error: 'Mock exam not found' })

        const chosenIds = String(req.query.choose || '').split(',').filter((id) => mock.choose?.options.some((option) => option.id === id))
        if (mock.choose && (chosenIds.length < mock.choose.min || chosenIds.length > mock.choose.max)) {
            return res.status(400).json({ error: 'Choose what you are studying first' })
        }

        const questions = await prisma.question.findMany({
            where: { ...forMocks, topic: { track: { slug: mock.track, isLive: true } } },
            select: {
                id: true, topicId: true, type: true, prompt: true, options: true, answer: true, difficulty: true, imageUrl: true, assets: true, sourceMeta: true,
                topic: { select: { title: true } },
            },
        })
        const sections = buildMock({ mock, questions, length: req.query.length === 'half' ? 'half' : 'full', chosenIds })
        if (!sections) return res.status(404).json({ error: 'Mock exam not found' })

        res.json({ ...describeMock(mock), sections })
    } catch (error) {
        next(error)
    }
})

export default router

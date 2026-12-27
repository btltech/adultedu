import prisma from './db.js'
import { IN_PRACTICE } from './practiceQuestions.js'

export async function getPublishedQuestionCountMap(topicIds) {
    const uniqueTopicIds = [...new Set((topicIds || []).filter(Boolean))]

    if (uniqueTopicIds.length === 0) {
        return new Map()
    }

    const rows = await prisma.question.groupBy({
        by: ['topicId'],
        where: {
            topicId: { in: uniqueTopicIds },
            ...IN_PRACTICE,
        },
        _count: {
            _all: true,
        },
    })

    return new Map(rows.map((row) => [row.topicId, row._count._all]))
}

export function attachPublishedQuestionCounts(topics, countMap) {
    return topics.map((topic) => ({
        ...topic,
        publishedQuestionCount: countMap.get(topic.id) || 0,
    }))
}
/** The levels each topic has practice questions for, lowest first: Map(topicId → ['L1', 'L2']). */
export async function getTopicLevelMap(topicIds) {
    const [groups, levels] = topicIds.length ? await Promise.all([
        prisma.question.groupBy({ by: ['topicId', 'ukLevelId'], where: { topicId: { in: topicIds }, ...IN_PRACTICE } }),
        prisma.ukLevel.findMany({ select: { id: true, code: true } }),
    ]) : [[], []]
    const codes = new Map(levels.map(({ id, code }) => [id, code]))
    return new Map(topicIds.map((topicId) => [
        topicId, groups.filter((group) => group.topicId === topicId).map((group) => codes.get(group.ukLevelId)).filter(Boolean).sort(),
    ]))
}

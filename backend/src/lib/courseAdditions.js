import crypto from 'node:crypto'

// Turns a file from content-specs/ai-courses into changes for one course. Nothing
// here writes to the database, so the same plan can be shown first and then applied.

/** The same id every time, so running the loader twice changes nothing. */
export function fixedId(...parts) {
    const h = crypto.createHash('sha256').update(['adultedu-additions', ...parts].join('/')).digest('hex')
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`
}

const isActivity = (block) => block.type === 'writing_activity'
const isAdded = (block, source) => block.addedBy === source

/**
 * Puts the new activities just before the lesson's closing task. A learner's saved
 * draft is filed under the block's position, so a block that moves keeps its old
 * position as its key and the draft is not lost.
 */
export function withActivities(blocks, added, source) {
    const before = blocks.filter((block) => !isAdded(block, source))
    const at = before.findLastIndex(isActivity)
    if (at < 0) return null
    const kept = before.map((block, index) => (index >= at && ['writing_activity', 'written_answer'].includes(block.type) && !block.key ? { ...block, key: String(index) } : block))
    return [...kept.slice(0, at), ...added.map((block) => ({ ...block, addedBy: source })), ...kept.slice(at)]
}

/** A short name for a lesson's own words, leaving out added activities and draft keys. */
export function fingerprint(blocks) {
    const own = blocks.filter((block) => !block.addedBy).map(({ key: _key, ...block }) => block)
    return crypto.createHash('sha256').update(JSON.stringify(own)).digest('hex').slice(0, 24)
}

/**
 * Swaps a lesson's words for the plainer version, keeping the added activities before
 * the closing task. Gives null if the lesson is neither the version that was reworded
 * nor the new one, because then somebody has edited it since.
 */
export function withPlainWords(blocks, rewrite) {
    const now = fingerprint(blocks)
    if (now === fingerprint(rewrite.blocks)) return blocks
    if (now !== rewrite.from) return null
    const added = blocks.filter((block) => block.addedBy)
    const at = rewrite.blocks.findLastIndex(isActivity)
    return [...rewrite.blocks.slice(0, at), ...added, ...rewrite.blocks.slice(at)]
}

/** Puts new items after a named one, or at the end. Running it again gives the same order. */
export function placed(existing, additions) {
    const order = existing.filter((item) => !additions.some((one) => one.id === item.id))
    for (const item of additions) {
        const at = item.after ? order.findIndex((one) => one.title === item.after) : order.length - 1
        if (at < 0 && item.after) throw new Error(`"${item.title}" should follow "${item.after}", which is not there.`)
        order.splice(at + 1, 0, item)
    }
    return order
}

/** @param track the course with its topics and lessons, as stored now */
export function planCourse(spec, track, levels) {
    const problems = []
    const source = `${spec.track}-2027`
    const topics = (spec.newTopics || []).map((topic) => {
        const level = levels.find(({ code }) => code === topic.level)
        if (!level) problems.push(`Level ${topic.level} is not in the database.`)
        return { id: fixedId(spec.track, 'topic', topic.key), title: topic.title, description: topic.description, after: topic.after, ukLevelId: level?.id, isNew: true }
    })
    let topicOrder = []
    try { topicOrder = placed(track.topics, topics) } catch (error) { problems.push(error.message) }

    const lessonsNow = track.topics.flatMap((topic) => topic.lessons.map((lesson) => ({ ...lesson, topicId: topic.id })))
    const changed = new Map()
    const open = (lessonId, lessonTitle) => {
        const lesson = lessonsNow.find(({ id }) => id === lessonId)
        if (!lesson || lesson.title !== lessonTitle) { problems.push(`Lesson "${lessonTitle}" (${lessonId}) is not in the database under that name.`); return null }
        if (!changed.has(lessonId)) changed.set(lessonId, { lesson, blocks: JSON.parse(lesson.contentBlocks), summary: lesson.summary, added: [] })
        return changed.get(lessonId)
    }
    for (const rewrite of spec.rewrites || []) {
        const change = open(rewrite.lessonId, rewrite.lessonTitle)
        if (!change) continue
        const blocks = withPlainWords(change.blocks, rewrite)
        if (!blocks) { problems.push(`Lesson "${rewrite.lessonTitle}" has been edited since it was reworded.`); continue }
        Object.assign(change, { blocks, summary: rewrite.summary })
    }
    for (const { lessonId, lessonTitle, block } of spec.inserts || []) open(lessonId, lessonTitle)?.added.push(block)
    const updates = []
    for (const { lesson, blocks, summary, added } of changed.values()) {
        const after = added.length ? withActivities(blocks, added, source) : blocks
        if (!after) { problems.push(`Lesson "${lesson.title}" has no closing task to put an activity before.`); continue }
        const contentBlocks = JSON.stringify(after)
        if (contentBlocks !== lesson.contentBlocks || summary !== lesson.summary) updates.push({ id: lesson.id, title: lesson.title, version: lesson.version, contentBlocks, summary })
    }

    const lessons = (spec.newLessons || []).map((lesson) => {
        const topic = topicOrder.find(({ title }) => title === lesson.topic)
        if (!topic) problems.push(`Topic "${lesson.topic}" for "${lesson.title}" is not in the course.`)
        const id = fixedId(spec.track, 'lesson', lesson.key)
        if (lessonsNow.some((one) => one.id !== id && one.title === lesson.title)) problems.push(`The course already has a lesson called "${lesson.title}".`)
        return {
            id, topicId: topic?.id, after: lesson.after, title: lesson.title, summary: lesson.summary, estMinutes: lesson.estMinutes,
            contentBlocks: JSON.stringify(lesson.blocks), isNew: true,
            questions: lesson.questions.map((question, index) => ({
                id: fixedId(spec.track, 'question', lesson.key, String(index)), topicId: topic?.id, lessonId: id,
                ukLevelId: topic?.ukLevelId, type: 'mcq', prompt: question.prompt, options: JSON.stringify(question.options),
                answer: JSON.stringify(question.correct), explanation: question.explanation, difficulty: question.difficulty,
                curriculumObjective: question.objective, sourceMeta: JSON.stringify({ addedBy: source }), reviewStatus: 'in_review', isPublished: true,
            })),
        }
    })
    const lessonOrder = []
    for (const topic of topicOrder) {
        const mine = lessons.filter(({ topicId }) => topicId === topic.id)
        if (!mine.length) continue
        try { lessonOrder.push(...placed(topic.lessons || [], mine).map(({ id }, sortOrder) => ({ id, sortOrder }))) } catch (error) { problems.push(error.message) }
    }
    return { problems, topics, lessons, updates, lessonOrder, topicOrder: topics.length ? topicOrder.map(({ id }, sortOrder) => ({ id, sortOrder })) : [] }
}

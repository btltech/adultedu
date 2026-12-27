import { questionPicture } from './questionPicture.js'
import { MOCK_EXAMS } from './mockExamList.js'
import { splitPaperPrompt } from './readingPaper.js'
import { typedSpec } from './scoring.js'

export const findMock = (id) => MOCK_EXAMS.find((mock) => mock.id === id) || null

function parse(value) {
    if (!value) return {}
    try {
        const parsed = typeof value === 'string' ? JSON.parse(value) : value
        return parsed && typeof parsed === 'object' ? parsed : {}
    } catch {
        return {}
    }
}

/** What the mocks know about a question, or null if it is not for use in one. */
export function mockLabel(question) {
    const { mock } = parse(question.sourceMeta)
    return mock && typeof mock === 'object' && (mock.use === true || mock.paper) ? mock : null
}

function shuffle(items) {
    const copy = [...items]
    for (let index = copy.length - 1; index > 0; index -= 1) {
        const other = Math.floor(Math.random() * (index + 1))
        ;[copy[index], copy[other]] = [copy[other], copy[index]]
    }
    return copy
}

/** Splits a whole number by share, giving the odd ones to the largest remainders. */
export function splitByShare(total, shares) {
    const sum = shares.reduce((left, right) => left + right, 0)
    if (!sum) return shares.map(() => 0)
    const exact = shares.map((share) => (total * share) / sum)
    const counts = exact.map(Math.floor)
    let left = total - counts.reduce((a, b) => a + b, 0)
    const order = exact.map((value, index) => [value - counts[index], index]).sort((a, b) => b[0] - a[0])
    for (const [, index] of order) {
        if (left <= 0) break
        counts[index] += 1
        left -= 1
    }
    return counts
}

/** Takes from each group in turn, so one topic never crowds out another. */
function takeEvenly(groups, count) {
    const queues = shuffle(groups.filter((group) => group.length)).map((group) => [...group])
    const taken = []
    while (taken.length < count && queues.length) {
        const queue = queues.shift()
        taken.push(queue.shift())
        if (queue.length) queues.push(queue)
    }
    return taken
}

const byTopic = (questions) => [...questions.reduce((map, question) => (
    map.set(question.topicTitle, [...(map.get(question.topicTitle) || []), question])
), new Map()).values()]

/**
 * Half the questions come from the group the paper leans on (its own tier's
 * grades, or sums that need a calculator) and half from the rest, as far as the
 * questions allow.
 */
function pickMixed(pool, count, leansOn) {
    const [first, second] = [pool.filter(leansOn), pool.filter((question) => !leansOn(question))].map((part) => byTopic(shuffle(part)))
    const half = takeEvenly(first, Math.ceil(count / 2))
    const rest = takeEvenly(second, count - half.length)
    const used = new Set([...half, ...rest].map(({ id }) => id))
    const spare = byTopic(shuffle(pool.filter(({ id }) => !used.has(id))))
    return [...half, ...rest, ...takeEvenly(spare, count - half.length - rest.length)]
}

function pickSection({ section, tier, pool, chosen, total, used }) {
    const allowed = pool.filter(({ id, label }) => !used.has(id) && !label.paper
        && (!tier || label.tier === tier || label.tier === 'B')
        && (section.calculator !== false || label.calculator !== true))
    const rows = section.mix.map((row) => {
        const parts = row.chosen ? chosen : [row]
        return allowed.filter(({ topicTitle, label }) => (!row.area || label.area === row.area)
            && (!row.level || label.level === row.level)
            && (!row.book || label.book === row.book)
            && parts.some(({ topics, books }) => (books ? books.includes(label.book) : !topics || topics.includes(topicTitle))))
    })
    const counts = splitByShare(total, section.mix.map(({ share }, index) => (rows[index].length ? share : 0)))
    const leansOn = tier
        ? ({ label }) => label.tier === tier
        : ({ label }) => label.calculator === true
    const picked = rows.flatMap((row, index) => pickMixed(row, counts[index], leansOn))

    // A short topic is made up from the others, so the paper keeps its length.
    const ids = new Set(picked.map(({ id }) => id))
    const spare = [...new Map(rows.flat().filter(({ id }) => !ids.has(id)).map((question) => [question.id, question])).values()]
    picked.push(...takeEvenly(byTopic(shuffle(spare)), total - picked.length))

    // Real papers start gently and get harder.
    return shuffle(picked).sort((left, right) => (left.difficulty || 3) - (right.difficulty || 3))
}

const normalise = (text) => String(text).toLowerCase().replace(/\s+/g, ' ').trim()

function toClient(question) {
    const { passage } = parse(question.assets)
    let options = []
    try {
        options = JSON.parse(question.options) || []
    } catch {
        options = []
    }
    const typed = question.answer === undefined ? null : typedSpec(question)
    return {
        id: question.id,
        // In practice records the question follows its text. Here the text has its own panel.
        prompt: splitPaperPrompt(question).question,
        options,
        // Only the words beside the box. The answer itself is never sent.
        ...(typed && { typed: { before: typed.before, after: typed.after, ...(typed.algebra && { algebra: true }) } }),
        ...questionPicture(question),
        texts: passage?.texts?.map(({ n }) => n) || null,
        skill: question.label.skill || null,
        topic: { id: question.topicId, title: question.topicTitle },
    }
}

/** Every text used in a reading paper, once each and in order. */
function collectTexts(questions) {
    const texts = new Map()
    for (const question of questions) {
        for (const text of parse(question.assets).passage?.texts || []) texts.set(text.n, text)
    }
    return [...texts.values()].sort((left, right) => left.n - right.n)
}

/**
 * Builds one sitting of a mock from a course's published questions. Returns null
 * if there are no questions for it yet.
 */
export function buildMock({ mock, questions, length = 'full', chosenIds = [] }) {
    const seen = new Set()
    const pool = []
    for (const question of questions) {
        const label = mockLabel(question)
        const key = `${normalise(question.prompt)}|${question.imageUrl || ''}`
        if (!label || !question.options || seen.has(key)) continue
        seen.add(key)
        pool.push({ ...question, label, topicTitle: question.topic?.title || '' })
    }

    const size = mock.halfLength && length === 'half' ? 0.5 : 1
    const chosen = (mock.choose?.options || []).filter(({ id }) => chosenIds.includes(id))
    const used = new Set()

    const sections = mock.sections.map((section) => {
        const total = section.paper ? 0 : Math.ceil(section.questions * size)
        const picked = section.paper
            ? pool.filter(({ label }) => label.paper === section.paper).sort((left, right) => left.label.order - right.label.order)
            : pickSection({ section, tier: mock.tier, pool, chosen, total, used })
        picked.forEach(({ id }) => used.add(id))
        const fullMinutes = section.minutes * size
        return {
            title: section.title || null,
            calculator: section.calculator ?? null,
            // Fewer questions than planned never means more time for each one.
            minutes: Math.ceil(section.paper || !total ? fullMinutes : fullMinutes * (picked.length / total)),
            texts: collectTexts(picked),
            questions: picked.map(toClient),
        }
    }).filter((section) => section.questions.length > 0)

    return sections.length ? sections : null
}

/** What the list and start pages need. The mix of topics stays on the server. */
export function describeMock(mock) {
    const { sections, choose, ...rest } = mock
    return {
        ...rest,
        choose: choose ? { ...choose, options: choose.options.map(({ id, title }) => ({ id, title })) } : null,
        sections: sections.map(({ title = null, minutes, questions = null, calculator = null }) => ({ title, minutes, questions, calculator })),
    }
}

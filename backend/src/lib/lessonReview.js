// Which parts of each lesson block a teacher can rewrite. Anything not listed
// (image files, widget settings, callout styles) is kept exactly as it is.
//   text:   ordinary wording       code:  text with its spacing kept
//   lines:  a list, any length     fixed: a list whose length must not change
//   choice: the position of the correct option
const FIELDS = {
    heading: [['content', 'text', 'Heading']],
    subheading: [['content', 'text', 'Subheading']],
    paragraph: [['content', 'text', 'Paragraph']],
    callout: [['content', 'text', 'Highlighted note']],
    code: [['content', 'code', 'Code or worked example']],
    list: [['items', 'lines', 'List, one point per line']],
    levels: [['text.L1', 'text', 'What Level 1 needs'], ['text.L2', 'text', 'What Level 2 needs']],
    writing_activity: [
        ['title', 'text', 'Activity title'],
        ['prompt', 'text', 'Task'],
        ['wordGuide', 'text', 'Suggested length'],
        ['checklist', 'lines', 'Checklist, one point per line'],
        ['model.text', 'text', 'Example answer'],
        ['model.notes', 'lines', 'Why the example works, one point per line'],
    ],
    // The points and hints are left out: they come in pairs, and this form cannot keep them together.
    written_answer: [
        ['title', 'text', 'Question title'],
        ['prompt', 'text', 'Question'],
        ['note', 'text', 'Note under the question'],
        ['watch', 'lines', 'Things to get right, one per line'],
        ['model.text', 'text', 'Example answer'],
        ['model.notes', 'lines', 'Why the example works, one point per line'],
    ],
    code_exercise: [
        ['title', 'text', 'Exercise title'],
        ['prompt', 'text', 'Task'],
        ['hints', 'lines', 'Hints, one per line'],
    ],
    digital_task: [
        ['title', 'text', 'Activity title'],
        ['real.steps', 'lines', 'Steps on the learner’s own device, one per line'],
        ['real.proof', 'text', 'You will know it worked when'],
    ],
    speaking_activity: [
        ['title', 'text', 'Activity title'],
        ['prompt', 'text', 'Task'],
        ['timingGuide', 'text', 'Suggested speaking time'],
        ['checklist', 'lines', 'Checklist, one point per line'],
        ['model.text', 'text', 'Example answer'],
        ['model.notes', 'lines', 'Why the example works, one point per line'],
    ],
    // The other people's words are left out: each line has its own recording.
    conversation_activity: [
        ['title', 'text', 'Activity title'],
        ['scene', 'text', 'The situation'],
        ['checklist', 'lines', 'Checklist, one point per line'],
        ['together', 'lines', 'Ideas for practising with other people, one per line'],
    ],
    image_inference_activity: [
        ['title', 'text', 'Activity title'],
        ['imageAlt', 'text', 'Picture description'],
        ['supportingText', 'text', 'Text beside the picture'],
        ['prompt', 'text', 'Question'],
        ['options', 'fixed', 'Answers, one per line'],
        ['correctIndex', 'choice', 'Correct answer'],
        ['explanation', 'text', 'Explanation'],
    ],
    figure: [
        ['alt', 'text', 'Picture description, read out by screen readers'],
        ['caption', 'text', 'Line under the picture'],
    ],
    interactive: [['title', 'text', 'Activity title'], ['prompt', 'text', 'Instructions']],
}

const MAX_TEXT = 20000
const MAX_BLOCKS = 400

export const editableFields = Object.fromEntries(Object.entries(FIELDS).map(([type, fields]) => [
    type, fields.map(([name, kind, label]) => ({ name, kind, label })),
]))

function parseBlocks(lesson) {
    try {
        const blocks = JSON.parse(lesson.contentBlocks || '[]')
        return Array.isArray(blocks) ? blocks : []
    } catch {
        return []
    }
}

export function toReviewLesson(lesson) {
    return {
        id: lesson.id,
        version: lesson.version,
        title: lesson.title,
        summary: lesson.summary || '',
        estMinutes: lesson.estMinutes,
        reviewedBy: lesson.reviewedAt ? lesson.reviewedBy : null,
        topic: lesson.topic.title,
        level: lesson.topic.ukLevel?.title || null,
        course: lesson.topic.track.title,
        courseId: lesson.topic.trackId,
        blocks: parseBlocks(lesson),
        editableFields,
    }
}

class EditError extends Error {}

function cleanText(value, label, { max = MAX_TEXT } = {}) {
    if (typeof value !== 'string') throw new EditError(`${label} is missing.`)
    const text = value.trim()
    if (!text) throw new EditError(`${label} is empty. Write something, or remove that part.`)
    if (text.length > max) throw new EditError(`${label} is too long.`)
    return text
}

function cleanField([name, kind, label], value, original) {
    if (kind === 'text') {
        const text = cleanText(value, label)
        return typeof original === 'string' && text === original.trim() ? original : text
    }
    if (kind === 'code') {
        cleanText(value, label)
        return value
    }
    if (kind === 'choice') {
        if (!Number.isInteger(value)) throw new EditError('Choose which answer is correct.')
        return value
    }
    if (!Array.isArray(value)) throw new EditError(`${label.split(',')[0]} is missing.`)
    const items = value.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean)
    if (items.length === 0) throw new EditError(`${label.split(',')[0]} is empty. Write something, or remove that part.`)
    if (items.some((item) => item.length > MAX_TEXT) || items.length > 100) throw new EditError(`${label.split(',')[0]} is too long.`)
    if (kind === 'fixed' && items.length !== original?.length) throw new EditError('Keep the same number of answers.')
    const unchanged = Array.isArray(original) && original.length === items.length
        && original.every((item, index) => String(item).trim() === items[index])
    return unchanged ? original : items
}

function applyBlockEdits(original, edits) {
    const fields = FIELDS[original.type] || []
    const block = { ...original }
    for (const [name, value] of Object.entries(edits || {})) {
        const field = fields.find(([allowed]) => allowed === name)
        if (!field) throw new EditError('That part of the lesson cannot be changed here.')
        // Optional parts, such as a suggested length, may be missing or left blank.
        const [outer, inner] = name.split('.')
        const stored = inner ? original[outer]?.[inner] : original[outer]
        if (stored === undefined && (value === '' || value === undefined || (Array.isArray(value) && !value.some(Boolean)))) continue
        const next = cleanField(field, value, stored)
        block[outer] = inner ? { ...block[outer], [inner]: next } : next
    }
    if (block.type === 'image_inference_activity') {
        if (new Set(block.options).size !== block.options.length) throw new EditError('Two answers are the same. Make each one different.')
        if (!(block.correctIndex >= 0 && block.correctIndex < block.options.length)) throw new EditError('Choose which answer is correct.')
    }
    return block
}

/**
 * Work out what a correction changes. `edits.blocks`, when sent, is the whole
 * lesson in order: { from, fields } keeps the stored block at that position
 * with new wording, { from: null, fields: { content } } adds a paragraph, and
 * a position that is left out is removed.
 *
 * Returns { error } or { data, before }.
 */
export function planLessonCorrection(lesson, edits) {
    const wanted = edits ?? {}
    if (typeof wanted !== 'object' || Array.isArray(wanted)
        || Object.keys(wanted).some((key) => !['title', 'summary', 'blocks'].includes(key))) {
        return { error: 'That part of the lesson cannot be changed here.' }
    }

    try {
        const data = {}
        if (wanted.title !== undefined) {
            const title = cleanText(wanted.title, 'The lesson title', { max: 200 })
            if (title !== lesson.title.trim()) data.title = title
        }
        if (wanted.summary !== undefined) {
            if (typeof wanted.summary !== 'string' || wanted.summary.length > 1000) throw new EditError('The summary is too long.')
            const summary = wanted.summary.trim()
            if (summary !== (lesson.summary || '').trim()) data.summary = summary || null
        }

        if (wanted.blocks !== undefined) {
            const stored = parseBlocks(lesson)
            if (!Array.isArray(wanted.blocks) || wanted.blocks.length === 0) throw new EditError('A lesson cannot be empty.')
            if (wanted.blocks.length > MAX_BLOCKS) throw new EditError('This lesson has too many parts.')

            let last = -1
            const blocks = wanted.blocks.map((part) => {
                if (part?.from === null) {
                    return { type: 'paragraph', content: cleanText(part.fields?.content, 'The new paragraph') }
                }
                if (!Number.isInteger(part?.from) || part.from <= last || part.from >= stored.length) {
                    throw new EditError('The lesson parts are out of order. Open the lesson again.')
                }
                last = part.from
                return applyBlockEdits(stored[part.from], part.fields)
            })
            const next = JSON.stringify(blocks)
            if (next !== JSON.stringify(stored)) data.contentBlocks = next
        }

        return { data, before: Object.fromEntries(Object.keys(data).map((field) => [field, lesson[field]])) }
    } catch (error) {
        if (error instanceof EditError) return { error: error.message }
        throw error
    }
}

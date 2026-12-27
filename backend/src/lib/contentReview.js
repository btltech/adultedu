import { z } from 'zod'
import { joinPaperPrompt, splitPaperPrompt } from './readingPaper.js'
import { correctOptionIndex } from './scoring.js'

const OPTION_TYPES = new Set(['mcq', 'scenario', 'true_false', 'multi_step'])

function parseJson(value) {
    if (typeof value !== 'string') return value ?? null
    try {
        return JSON.parse(value)
    } catch {
        return value
    }
}

/**
 * How a teacher can change the answer:
 * - options: pick the right option and edit the wording
 * - text:    a typed answer
 * - fixed:   sliders, ordering, labelling and step-by-step questions, where a
 *            wrong edit would break the activity. Shown, but not editable.
 */
export function answerMode(question) {
    const options = parseJson(question.options)
    const assets = parseJson(question.assets)
    if (Array.isArray(assets?.steps) && assets.steps.length) return 'fixed'
    if (OPTION_TYPES.has(question.type) && Array.isArray(options) && options.length >= 2) return 'options'
    if (question.type === 'short_answer') return 'text'
    return 'fixed'
}

function describeFixedAnswer(question) {
    const options = parseJson(question.options)
    const answer = parseJson(question.answer)
    const assets = parseJson(question.assets)

    if (Array.isArray(assets?.steps)) return assets.steps.map((step) => `${step.prompt} → ${step.answer}`)
    // Every option, so that a teacher can check the wrong ones as well.
    if (question.type === 'multi_select' && Array.isArray(options) && Array.isArray(answer)) {
        return options.map((option, index) => `${answer.includes(index) ? 'Right' : 'Wrong'}: ${option}`)
    }
    if (Array.isArray(answer)) {
        return answer.map((item) => String(Number.isInteger(item) && Array.isArray(options) ? options[item] ?? item : item))
    }
    if (answer && typeof answer === 'object') {
        const targets = Array.isArray(assets?.targets) ? assets.targets : []
        return Object.entries(answer).map(([id, label]) => {
            const position = targets.findIndex((target) => target.id === id)
            return position >= 0 ? `Label ${position + 1}: ${label}` : String(label)
        })
    }
    return [String(answer ?? '')]
}

/** The only shape a reviewer ever receives. It holds content, never learners. */
export function toReviewQuestion(question) {
    const mode = answerMode(question)
    const assets = parseJson(question.assets)
    const paper = splitPaperPrompt(question)
    return {
        id: question.id,
        version: question.version,
        type: question.type,
        prompt: paper.question,
        // Shared by every question in a reading paper, so it is shown but not edited here.
        readingText: paper.text || null,
        explanation: question.explanation,
        imageUrl: question.imageUrl || (typeof assets?.imageUrl === 'string' ? assets.imageUrl : null),
        imageAlt: typeof assets?.imageAlt === 'string' ? assets.imageAlt : null,
        answerMode: mode,
        options: mode === 'options' ? parseJson(question.options).map(String) : null,
        correctIndex: mode === 'options' ? correctOptionIndex(question) : null,
        answerText: mode === 'text' ? String(parseJson(question.answer) ?? '') : null,
        fixedAnswer: mode === 'fixed' ? describeFixedAnswer(question) : null,
        source: question.sourceUrl ? { title: question.sourceTitle || question.sourceUrl, url: question.sourceUrl } : null,
        level: question.ukLevel?.title || null,
        topic: question.topic.title,
        course: question.topic.track.title,
        reportReasons: [...new Set((question.reports || []).map((report) => report.reason))],
    }
}

const text = (label, min, max) => z.string({ error: `${label} is missing.` })
    .trim()
    .min(min, `${label} is too short.`)
    .max(max, `${label} is too long.`)

const editsSchema = z.object({
    prompt: text('The question', 5, 5000).optional(),
    explanation: text('The explanation', 5, 5000).optional(),
    options: z.array(text('Each answer', 1, 1000)).optional(),
    correctIndex: z.number().int().min(0).optional(),
    answerText: text('The answer', 1, 500).optional(),
}).strict()

/**
 * Work out what a correction changes. Returns { error } or
 * { data, before }, where data is empty when nothing really changed.
 */
export function planCorrection(question, edits) {
    const parsed = editsSchema.safeParse(edits ?? {})
    if (!parsed.success) return { error: parsed.error.issues[0].message }

    const wanted = parsed.data
    const mode = answerMode(question)
    const data = {}

    const paper = splitPaperPrompt(question)
    if (wanted.prompt !== undefined && wanted.prompt !== paper.question.trim()) data.prompt = joinPaperPrompt(paper.text, wanted.prompt)
    if (wanted.explanation !== undefined && wanted.explanation !== question.explanation.trim()) {
        data.explanation = wanted.explanation
    }

    if (mode === 'options') {
        const current = parseJson(question.options).map(String)
        const options = wanted.options ?? current
        if (options.length !== current.length) return { error: 'Keep the same number of answers.' }
        const wordingChanged = options.some((option, index) => option !== current[index].trim())
        if (wordingChanged) {
            if (question.type === 'true_false') return { error: 'True and False cannot be reworded.' }
            // Exact comparison: capital-letter questions rely on options that
            // differ only in their capitals.
            if (new Set(options).size !== options.length) return { error: 'Two answers are the same. Make each one different.' }
            data.options = JSON.stringify(options)
        }

        const currentIndex = correctOptionIndex(question)
        const index = wanted.correctIndex ?? currentIndex
        if (index < 0 || index >= options.length) return { error: 'Choose which answer is correct.' }
        if (index !== currentIndex || (wordingChanged && String(parseJson(question.answer)) !== String(index))) {
            data.answer = JSON.stringify(index)
        }
    } else if (wanted.options !== undefined || wanted.correctIndex !== undefined) {
        return { error: 'The answers to this kind of question cannot be changed here. Pass it to the admin instead.' }
    }

    if (mode === 'text') {
        if (wanted.answerText !== undefined && wanted.answerText !== String(parseJson(question.answer) ?? '').trim()) {
            data.answer = JSON.stringify(wanted.answerText)
        }
    } else if (wanted.answerText !== undefined) {
        return { error: 'This question does not take a typed answer.' }
    }

    const before = Object.fromEntries(Object.keys(data).map((field) => [field, question[field]]))
    return { data, before }
}

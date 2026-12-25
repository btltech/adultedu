function parse(value) {
    if (!value) return {}
    try {
        const parsed = typeof value === 'string' ? JSON.parse(value) : value
        return parsed && typeof parsed === 'object' ? parsed : {}
    } catch {
        return {}
    }
}

/** The texts a reading-paper question belongs to, or null for any other question. */
export function paperTexts(question) {
    const texts = parse(question.assets).passage?.texts
    return Array.isArray(texts) && texts.length ? texts : null
}

const LETTER = /\p{L}/u
const TAIL = 60

/** Letters only, so spacing, punctuation and paragraph numbers never matter. */
function lettersOf(text) {
    const at = []
    let letters = ''
    for (let index = 0; index < text.length; index += 1) {
        if (!LETTER.test(text[index])) continue
        letters += text[index].toLowerCase()
        at.push(index)
    }
    return { letters, at }
}

/**
 * A reading-paper prompt holds its texts, then the question. This gives the two
 * parts back. It looks for where the texts end, because the question may have
 * blank lines of its own.
 */
export function splitPaperPrompt(question) {
    const prompt = String(question.prompt)
    const texts = paperTexts(question)
    if (!texts) return { text: '', question: prompt }

    const { letters, at } = lettersOf(prompt)
    let end = -1
    for (const { body } of texts) {
        const tail = lettersOf(String(body || '')).letters.slice(-TAIL)
        const found = tail ? letters.indexOf(tail) : -1
        if (found >= 0) end = Math.max(end, at[found + tail.length - 1])
    }
    const gap = end < 0 ? null : /\n\s*\n/.exec(prompt.slice(end))
    const last = prompt.split(/\n\s*\n/).pop()
    const start = gap ? end + gap.index + gap[0].length : prompt.length - last.length
    return { text: prompt.slice(0, start).trim(), question: prompt.slice(start).trim() }
}

export const joinPaperPrompt = (text, question) => (text ? `${text}\n\n${question}` : question)

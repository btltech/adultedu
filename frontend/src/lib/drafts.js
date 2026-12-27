// Drafts are kept only when the learner asks, because some people share a computer.
const KEY = 'adultedu:draft:'

export const draftKey = (lessonId, activityId) => (lessonId ? `${KEY}${lessonId}:${activityId}` : null)

export function readDraft(key) {
    if (!key) return null
    try {
        const draft = JSON.parse(window.localStorage.getItem(key))
        return typeof draft === 'string' ? draft : null
    } catch { return null }
}

/** Keeps the text, or forgets it when given null. Says whether that worked. */
export function storeDraft(key, text) {
    try {
        if (text !== null) window.localStorage.setItem(key, JSON.stringify(text))
        else window.localStorage.removeItem(key)
        return true
    } catch { return false }
}

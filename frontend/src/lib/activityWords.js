const WORDS = {
    lesson_started: ['Opened', 'Opened a lesson'],
    lesson_completed: ['Finished', 'Finished a lesson'],
    practice_answered: ['Practised', 'Answered a practice question'],
    bookmark_added: ['Bookmarked', 'Bookmarked a lesson'],
    bookmark_removed: ['Removed the bookmark for', 'Removed a bookmark'],
}

/** What happened, naming the lesson or topic. Older records hold only its id, so the name is looked up. */
export function describeActivity(entry, { lessons = [], attempts = [], bookmarks = [] } = {}) {
    const [verb, plain] = WORDS[entry.type] || ['', 'Studied']
    const about = entry.metadata || {}
    const name = about.title
        || lessons.find((lesson) => about.lessonId && lesson.lessonId === about.lessonId)?.lessonTitle
        || attempts.find((attempt) => about.topicId && attempt.topicId === about.topicId && attempt.topicTitle)?.topicTitle
        || bookmarks.find((bookmark) => about.itemId && bookmark.itemId === about.itemId)?.title
    return name ? `${verb} ${name}`.trim() : plain
}

/** Ten practice answers in a row are one thing the learner did, not ten. */
export function groupActivity(entries) {
    return entries.reduce((groups, entry) => {
        const last = groups.at(-1)
        if (last && last.text === entry.text && last.day === entry.day) last.count += 1
        else groups.push({ ...entry, count: 1 })
        return groups
    }, [])
}

export function friendlyDay(value, now = new Date()) {
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return ''
    const midnight = (day) => new Date(day.getFullYear(), day.getMonth(), day.getDate())
    const days = Math.round((midnight(now) - midnight(date)) / 86_400_000)
    if (days === 0) return 'Today'
    if (days === 1) return 'Yesterday'
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) })
}

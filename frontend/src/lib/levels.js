const KEY = 'adultedu:practice-level'

/** 'L2' → 'Level 2', 'E3' → 'Entry Level 3'. */
export const levelName = (code) => String(code || '').replace(/^E(?=\d)/, 'Entry Level ').replace(/^L(?=\d)/, 'Level ')

/** What a topic covers: 'Level 1', or 'Levels 1 and 2' when its questions span both. */
export function topicLevels(topic) {
    const levels = topic?.levels || []
    if (levels.length < 2) return levelName(topic?.ukLevel?.code || topic?.ukLevel)
    return levels.every((code) => /^L\d$/.test(code))
        ? `Levels ${levels.map((code) => code.slice(1)).join(', ').replace(/, (?=\d$)/, ' and ')}`
        : levels.map(levelName).join(' and ')
}

/** The level last chosen for practice, so the next topic opens at it too. */
export function savedLevel() {
    try { return localStorage.getItem(KEY) || '' } catch { return '' }
}

export function saveLevel(level) {
    try {
        if (level) localStorage.setItem(KEY, level)
        else localStorage.removeItem(KEY)
    } catch { /* Storage is switched off: the choice lasts for this page. */ }
}

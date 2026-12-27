// The digital tasks a learner has finished, with dates and their own note.
// Kept on their device only, so it is their own record and nobody else's.
import { SKILLS } from './digitalSkills'

const KEY = 'adultedu:digital-work'
export const NOTE_LENGTH = 300

const isDay = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
const today = () => {
    const now = new Date()
    return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')
}

export function showDay(day) {
    const [year, month, date] = day.split('-').map(Number)
    return new Date(year, month - 1, date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** [{ id, title, skills, practised, device, note }], newest work last. */
export function readWork() {
    try {
        const saved = JSON.parse(window.localStorage.getItem(KEY))
        return (Array.isArray(saved) ? saved : [])
            .filter((one) => one && typeof one.id === 'string' && typeof one.title === 'string')
            .map((one) => ({
                id: one.id,
                title: one.title,
                skills: (Array.isArray(one.skills) ? one.skills : []).filter((id) => SKILLS[id]),
                practised: isDay(one.practised) ? one.practised : null,
                device: isDay(one.device) ? one.device : null,
                note: typeof one.note === 'string' ? one.note.slice(0, NOTE_LENGTH) : '',
            }))
            .filter(({ practised, device }) => practised || device)
    } catch {
        return []
    }
}

/**
 * Adds to the record of one task. `practised` and `device` take true, which
 * keeps the first date, or false, which takes the date away.
 */
export function recordWork({ id, title, skills }, change) {
    const all = readWork()
    const before = all.find((one) => one.id === id) || { practised: null, device: null, note: '' }
    const day = (part) => (change[part] === undefined ? before[part] : change[part] ? before[part] || today() : null)
    const next = { id, title, skills: skills || [], practised: day('practised'), device: day('device'), note: (change.note ?? before.note).slice(0, NOTE_LENGTH) }
    const rest = all.filter((one) => one.id !== id)
    const kept = next.practised || next.device ? [...rest, next] : rest
    try {
        if (kept.length) window.localStorage.setItem(KEY, JSON.stringify(kept))
        else window.localStorage.removeItem(KEY)
    } catch {
        // The page still shows it until it closes.
    }
    return next
}

export function clearWork() {
    try { window.localStorage.removeItem(KEY) } catch { /* Nothing was kept. */ }
    return []
}

import { api } from './api'

/**
 * Adds to the site's daily totals. Sends only what happened and which course,
 * never who did it, and stores nothing on the learner's device.
 */

// Unknown until the sign-in check finishes, so staff are never counted.
let counting = null
let waiting = []

const send = (body) => { api('/usage', { method: 'POST', body }).catch(() => {}) }

export function recordUse(event, track) {
    if (counting === false || navigator.webdriver) return
    const body = track ? { event, track } : { event }
    if (counting) send(body)
    else waiting.push(body)
}

export function setCounting(on) {
    counting = on
    if (on) waiting.forEach(send)
    waiting = []
}

/** False for a refresh, back or forward, and for a new tab opened from the site itself. */
export function isNewVisit() {
    const type = performance.getEntriesByType?.('navigation')[0]?.type
    if (type === 'reload' || type === 'back_forward') return false
    return !document.referrer.startsWith(`${window.location.origin}/`)
}

/** One start at the first answer, and one finish when every question has an answer. */
export function createPracticeCounter(track) {
    let started = false
    let finished = false
    return (allAnswered) => {
        if (!started) recordUse('practice_start', track)
        started = true
        if (allAnswered && !finished) {
            finished = true
            recordUse('practice_finish', track)
        }
    }
}

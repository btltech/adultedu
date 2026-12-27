import { useEffect } from 'react'

// After an update, public/refresh-old-pages.js asks each open page which version
// it is running and reloads the old ones. A page in the middle of a test asks it
// to wait, and reloads itself once the learner leaves.
let holds = 0
let waiting = false

/** What to tell the service worker: this page's script, or that it must wait. */
export function answerVersion(version, newest) {
    if (!holds) return version
    if (newest && !version.endsWith(newest)) waiting = true
    return 'busy'
}

/** Keeps the page from being reloaded until the returned function is called. */
export function holdRefresh(reload = () => window.location.reload()) {
    holds += 1
    let held = true
    return () => {
        if (!held) return
        held = false
        holds -= 1
        if (holds || !waiting) return
        waiting = false
        reload()
    }
}

/** Holds the page while `active` is true. */
export function useHoldRefresh(active = true) {
    useEffect(() => (active ? holdRefresh() : undefined), [active])
}

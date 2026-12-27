// Read-aloud for lessons. Plays the lesson's recording, made once with a natural British voice.
// The browser's own voice is never used: on many devices it sounds robotic.

import { recordingPath } from './recordingKey'

const BYTES_PER_SECOND = 5000 // recordings are 40 kbit/s throughout
const IDLE = { status: 'idle', time: 0, duration: 0, problem: '' }

let state = IDLE
const listeners = new Set()
const setState = (next) => {
    state = { ...state, ...next }
    listeners.forEach((listener) => listener(state))
}
let token = 0
let audio = null

export const getReadAloudState = () => state

export function subscribeReadAloud(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
}

/** Look for the lesson's recording. Resolves to { src, seconds, answers }, to null if there is none,
 *  or to { unreachable: true } if it could not be checked. */
export async function findRecording(lesson) {
    try {
        const name = await recordingPath(lesson)
        const src = `/audio/${name}`
        const response = await fetch(src, { method: 'HEAD' })
        if (response.status === 404) return null
        if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/')) return { unreachable: true }
        // Where the answers are, as [from, to] in seconds, or [from] when they run to the end.
        const { default: times } = await import('./answerTimes.json')
        const answers = times[name.split('/').pop().replace('.mp3', '')] || []
        const whole = Number(response.headers.get('content-length')) / BYTES_PER_SECOND || 0
        const hidden = answers.reduce((sum, [from, to = whole]) => sum + to - from, 0)
        return { src, seconds: Math.max(0, Math.round(whole - hidden)), answers }
    } catch {
        return { unreachable: true }
    }
}

const answersHidden = () => !document.querySelector('details[data-answers][open]')
const SKIPPED = 'We skipped the answers. To hear them, press “Show the answers” first.'

/** Play a recording. Replaces anything already playing. Answers are skipped while the page hides them. */
export function playRecording({ src, seconds, answers = [] }, title = '') {
    stopReadAloud()
    const myToken = token
    const player = new Audio(src)
    audio = player
    let started = false
    const mine = (action) => () => { if (myToken === token) action() }
    const end = (next) => {
        audio = null
        setState({ ...IDLE, ...next })
    }
    const failed = mine(() => end({
        problem: started
            ? 'The recording stopped. Check your connection, then press Listen again.'
            : 'The recording would not play. Check your connection, then press Listen again.',
    }))
    player.addEventListener('playing', mine(() => {
        started = true
        setState({ status: 'speaking' })
    }))
    // Also fires when a phone call or the headphones pause it.
    player.addEventListener('pause', mine(() => { if (started && !player.ended) setState({ status: 'paused' }) }))
    // The recording ends early when the answers come last and are hidden.
    const length = () => {
        const [from, to] = answers.at(-1) || []
        if (from !== undefined && to === undefined && answersHidden()) return from
        return Number.isFinite(player.duration) ? player.duration : state.duration
    }
    player.addEventListener('timeupdate', mine(() => {
        const time = player.currentTime
        const part = answers.find(([from, to = Infinity]) => time >= from && time < to)
        if (part && answersHidden()) {
            if (part[1] === undefined) {
                stopReadAloud()
                setState({ problem: SKIPPED })
                return
            }
            player.currentTime = part[1]
            setState({ time: part[1], problem: SKIPPED })
            return
        }
        setState({ time, duration: length() })
    }))
    player.addEventListener('loadedmetadata', mine(() => setState({ duration: length() })))
    player.addEventListener('ended', mine(() => end()))
    player.addEventListener('error', failed)
    setState({ status: 'speaking', time: 0, duration: seconds, problem: '' })
    if (navigator.mediaSession && window.MediaMetadata) {
        navigator.mediaSession.metadata = new window.MediaMetadata({ title, artist: 'AdultEdu' })
    }
    // A pause pressed before the sound starts also rejects play(); that is not a failure.
    player.play()?.catch((error) => { if (error?.name !== 'AbortError') failed() })
}

export function stopReadAloud() {
    token++
    if (audio) {
        audio.pause()
        audio.removeAttribute('src')
        audio.load()
        audio = null
    }
    if (state !== IDLE) setState(IDLE)
}

export function pauseReadAloud() {
    if (state.status !== 'speaking') return
    audio?.pause()
    setState({ status: 'paused' })
}

export function resumeReadAloud() {
    if (state.status !== 'paused') return
    audio?.play()?.catch(() => setState({ status: 'paused' }))
    setState({ status: 'speaking' })
}

/** Move to a place in the recording, in seconds. */
export function seekReadAloud(time) {
    if (!audio) return
    audio.currentTime = time
    setState({ time })
}

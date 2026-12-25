// Read-aloud for lessons. Plays the lesson's recording, made once with a natural British voice.
// If there is no recording that matches the lesson, for example just after it was edited, the
// browser's own voice reads it instead.

import { recordingPath } from './recordingKey'

const BYTES_PER_SECOND = 5000 // recordings are 40 kbit/s throughout
const IDLE = { status: 'idle', engine: null, index: -1, total: 0, time: 0, duration: 0, problem: '' }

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

const hasBrowserVoice = () => typeof window !== 'undefined' && 'speechSynthesis' in window

/** Look for the lesson's recording. Resolves to { src, seconds }, or null if there is none. */
export async function findRecording(lesson) {
    try {
        const src = `/audio/${await recordingPath(lesson)}`
        const response = await fetch(src, { method: 'HEAD' })
        if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/')) return null
        return { src, seconds: Math.round(Number(response.headers.get('content-length')) / BYTES_PER_SECOND) || 0 }
    } catch {
        return null
    }
}

const VOICE_HINTS = ['natural', 'online', 'premium', 'enhanced', 'google', 'neural', 'siri']

function pickBrowserVoice() {
    const voices = window.speechSynthesis.getVoices()
    const english = voices.filter((voice) => voice.lang?.toLowerCase().startsWith('en'))
    const score = (voice) => {
        const name = (voice.name || '').toLowerCase()
        let points = 0
        if (voice.lang === 'en-GB') points += 100
        else if (voice.lang?.toLowerCase().startsWith('en-gb')) points += 90
        if (VOICE_HINTS.some((hint) => name.includes(hint))) points += 20
        if (name.includes('compact') || name.includes('espeak')) points -= 50
        return points
    }
    return [...english].sort((a, b) => score(b) - score(a))[0] || null
}

// Resolves the sentence being spoken, so stopping never leaves readAloud() waiting on a
// browser that doesn't fire an end event after cancel().
let finishBrowserSentence = null

function speakSentenceInBrowser(sentence, voice) {
    return new Promise((resolve) => {
        finishBrowserSentence = resolve
        const utterance = new SpeechSynthesisUtterance(sentence)
        utterance.lang = voice?.lang || 'en-GB'
        if (voice) utterance.voice = voice
        utterance.rate = 0.95
        utterance.onend = () => resolve()
        utterance.onerror = () => resolve()
        window.speechSynthesis.speak(utterance)
    })
}

async function speakInBrowser(sentences, myToken) {
    if (!hasBrowserVoice()) {
        setState({ ...IDLE, problem: 'There is no recording of this lesson yet.' })
        return
    }
    setState({ status: 'speaking', engine: 'browser', index: 0, total: sentences.length })
    const voice = pickBrowserVoice()
    for (let i = 0; i < sentences.length; i++) {
        if (myToken !== token) return
        setState({ index: i })
        await speakSentenceInBrowser(sentences[i], voice)
    }
    if (myToken === token) setState(IDLE)
}

/** Play the recording. Resolves to false if it could not be started at all. */
function playRecording({ src, seconds }, title, myToken) {
    return new Promise((resolve) => {
        const player = new Audio(src)
        audio = player
        let started = false
        const mine = (action) => () => { if (myToken === token) action() }
        const end = (next) => {
            audio = null
            setState({ ...IDLE, ...next })
            resolve(true)
        }
        player.addEventListener('playing', mine(() => {
            started = true
            setState({ status: 'speaking', engine: 'recording' })
        }))
        // Also fires when a phone call or the headphones pause it.
        player.addEventListener('pause', mine(() => { if (started && !player.ended) setState({ status: 'paused' }) }))
        player.addEventListener('timeupdate', mine(() => setState({ time: player.currentTime })))
        player.addEventListener('loadedmetadata', mine(() => { if (Number.isFinite(player.duration)) setState({ duration: player.duration }) }))
        player.addEventListener('ended', mine(() => end()))
        const failed = mine(() => {
            if (started) return end({ problem: 'The recording stopped. Check your connection, then press Listen again.' })
            audio = null
            return resolve(false)
        })
        player.addEventListener('error', failed)
        setState({ status: 'speaking', engine: 'recording', time: 0, duration: seconds })
        if (navigator.mediaSession && window.MediaMetadata) {
            navigator.mediaSession.metadata = new window.MediaMetadata({ title, artist: 'AdultEdu' })
        }
        // A pause pressed before the sound starts also rejects play(); that is not a failure.
        player.play()?.catch((error) => { if (error?.name !== 'AbortError') failed() })
    })
}

/** Start reading. Replaces anything already being read. Resolves when finished or stopped. */
export async function readAloud(sentences, { recording = null, title = '' } = {}) {
    stopReadAloud()
    if (!sentences.length) return
    const myToken = token
    setState({ problem: '' })
    if (recording && await playRecording(recording, title, myToken)) return
    if (myToken === token) await speakInBrowser(sentences, myToken)
}

export function stopReadAloud() {
    token++
    if (audio) {
        audio.pause()
        audio.removeAttribute('src')
        audio.load()
        audio = null
    }
    if (hasBrowserVoice()) window.speechSynthesis.cancel()
    finishBrowserSentence?.()
    finishBrowserSentence = null
    if (state !== IDLE) setState(IDLE)
}

export function pauseReadAloud() {
    if (state.status !== 'speaking') return
    if (audio) audio.pause()
    else if (hasBrowserVoice()) window.speechSynthesis.pause()
    setState({ status: 'paused' })
}

export function resumeReadAloud() {
    if (state.status !== 'paused') return
    if (audio) audio.play()?.catch(() => setState({ status: 'paused' }))
    else if (hasBrowserVoice()) window.speechSynthesis.resume()
    setState({ status: 'speaking' })
}

/** Move to a place in the recording, in seconds. */
export function seekReadAloud(time) {
    if (!audio) return
    audio.currentTime = time
    setState({ time })
}

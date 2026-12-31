import { useEffect, useRef, useState } from 'react'
import { stopReadAloud } from './speech/readAloud'

const PROBLEMS = {
    NotAllowedError: 'Your browser is blocking the microphone. Allow it in the browser’s site settings, or practise aloud without recording.',
    NotFoundError: 'We could not find a microphone. Plug one in, or practise aloud without recording.',
    NotReadableError: 'Another app may be using your microphone. Close it and try again, or practise aloud without recording.',
}

const release = (stream) => stream?.getTracks().forEach((track) => track.stop())

/**
 * Records the learner's voice in the browser. Nothing is uploaded.
 * The microphone is let go when recording stops, when it fails, and when the learner leaves the
 * page, even if they leave while the browser is still asking for permission.
 */
export function useRecorder({ onStart, onRecorded } = {}) {
    const [status, setStatus] = useState('idle') // idle, asking or recording
    const [url, setUrl] = useState(null)
    const [recording, setRecording] = useState(null)
    const [error, setError] = useState(null)
    const now = useRef({ take: 0, busy: false, recorder: null, stream: null, url: null })

    useEffect(() => {
        const mine = now.current
        return () => {
            mine.take += 1
            mine.busy = false
            if (mine.recorder?.state === 'recording') mine.recorder.stop()
            release(mine.stream)
            if (mine.url) URL.revokeObjectURL(mine.url)
        }
    }, [])

    function keep(blob) {
        if (now.current.url) URL.revokeObjectURL(now.current.url)
        now.current.url = blob && URL.createObjectURL(blob)
        setUrl(now.current.url)
        setRecording(blob)
    }

    function finish(problem = null) {
        release(now.current.stream)
        now.current.busy = false
        now.current.stream = null
        setStatus('idle')
        setError(problem)
    }

    async function start() {
        if (now.current.busy) return
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
            setError('Recording is not supported by this browser. You can still say your response aloud and use the checklist.')
            return
        }
        now.current.busy = true
        now.current.take += 1
        const take = now.current.take
        const current = () => now.current.take === take
        stopReadAloud()
        setError(null)
        setStatus('asking')
        onStart?.()

        let stream
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true })
            if (!current()) {
                release(stream)
                return
            }
            const chunks = []
            const recorder = new MediaRecorder(stream)
            now.current.stream = stream
            now.current.recorder = recorder
            recorder.ondataavailable = (event) => {
                if (event.data.size > 0) chunks.push(event.data)
            }
            recorder.onerror = () => {
                if (!current()) return
                now.current.take += 1
                finish('The recording stopped because of a problem with the microphone. Please try again.')
            }
            recorder.onstop = () => {
                release(stream)
                if (!current()) return
                if (!chunks.length) {
                    finish('Nothing was recorded. Check your microphone, then try again.')
                    return
                }
                finish()
                const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })
                keep(blob)
                onRecorded?.(blob)
            }
            recorder.start()
            setStatus('recording')
        } catch (problem) {
            release(stream)
            if (current()) finish(PROBLEMS[problem?.name] || 'We could not use your microphone. Check your browser permission, or practise aloud without recording.')
        }
    }

    function stop() {
        if (now.current.recorder?.state === 'recording') now.current.recorder.stop()
    }

    return { status, url, recording, error, start, stop, remove: () => keep(null) }
}

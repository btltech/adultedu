import { useEffect, useState } from 'react'
import { Headphones, Pause, Play, Square } from 'lucide-react'
import {
    findRecording,
    getReadAloudState,
    pauseReadAloud,
    playRecording,
    resumeReadAloud,
    seekReadAloud,
    stopReadAloud,
    subscribeReadAloud,
} from '../lib/speech/readAloud'

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
const inWords = (seconds) => `${Math.floor(seconds / 60)} minutes ${Math.floor(seconds % 60)} seconds`

// "Listen to this lesson": plays the lesson's recording. The button cannot be pressed until the
// recording has been found, and a lesson without one says so.
export default function ListenButton({ lesson, className = 'mt-5' }) {
    const [state, setState] = useState(getReadAloudState())
    const [recording, setRecording] = useState(undefined) // undefined while looking, null if there is none

    useEffect(() => subscribeReadAloud(setState), [])
    // Stop when the learner leaves the lesson.
    useEffect(() => () => stopReadAloud(), [lesson?.id])
    // Looked up before the button is pressed: phones only allow sound that starts with the press.
    useEffect(() => {
        let current = true
        setRecording(undefined)
        if (lesson?.id) findRecording(lesson).then((found) => { if (current) setRecording(found) })
        return () => { current = false }
    }, [lesson])

    if (recording === null || recording?.unreachable) {
        return (
            <p className={`${className} text-sm text-dark-400`}>
                {recording ? 'To listen to this lesson, check your connection and reload the page.' : 'Listening is coming soon for this lesson.'}
            </p>
        )
    }

    const { status, time, duration, problem } = state
    const paused = status === 'paused'
    const minutes = recording?.seconds ? Math.max(1, Math.round(recording.seconds / 60)) : 0

    return (
        <div className={`${className} flex flex-wrap items-center gap-3`} role="group" aria-label="Listen to this lesson">
            {status === 'idle' ? (
                <button type="button" disabled={!recording} onClick={() => playRecording(recording, lesson.title)} className="btn-secondary inline-flex items-center gap-2">
                    <Headphones className="h-4 w-4" aria-hidden="true" />
                    Listen to this lesson{' '}
                    {minutes > 0 && <span className="font-normal text-dark-300">{`(${minutes} min)`}</span>}
                </button>
            ) : (
                <>
                    <button
                        type="button"
                        onClick={paused ? resumeReadAloud : pauseReadAloud}
                        className="btn-secondary inline-flex items-center gap-2"
                    >
                        {paused
                            ? <Play className="h-4 w-4" aria-hidden="true" />
                            : <Pause className="h-4 w-4" aria-hidden="true" />}
                        {paused ? 'Resume' : 'Pause'}
                    </button>
                    <button type="button" onClick={stopReadAloud} className="btn-secondary inline-flex items-center gap-2">
                        <Square className="h-4 w-4" aria-hidden="true" />
                        Stop
                    </button>
                    {duration > 0 && (
                        <span className="flex min-w-0 items-center gap-2 text-sm tabular-nums text-dark-300">
                            <input
                                type="range"
                                min="0"
                                max={Math.floor(duration)}
                                step="5"
                                value={Math.min(time, duration)}
                                onChange={(event) => seekReadAloud(Number(event.target.value))}
                                aria-label="Place in the recording"
                                aria-valuetext={`${inWords(time)} of ${inWords(duration)}`}
                                className="h-11 w-32 min-w-0 accent-primary-500 sm:w-48"
                            />
                            {clock(time)} / {clock(duration)}
                        </span>
                    )}
                </>
            )}
            <span className="text-sm text-dark-200" role="status" aria-live="polite">{problem}</span>
        </div>
    )
}

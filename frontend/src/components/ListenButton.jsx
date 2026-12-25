import { useEffect, useMemo, useState } from 'react'
import { Headphones, Pause, Play, Square } from 'lucide-react'
import {
    findRecording,
    getReadAloudState,
    pauseReadAloud,
    readAloud,
    resumeReadAloud,
    seekReadAloud,
    stopReadAloud,
    subscribeReadAloud,
} from '../lib/speech/readAloud'
import { lessonToSentences } from '../lib/speech/speakable'

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
const inWords = (seconds) => `${Math.floor(seconds / 60)} minutes ${Math.floor(seconds % 60)} seconds`

// "Listen to this lesson": plays the lesson's recording, or reads it with the browser's voice
// when there is no recording yet.
export default function ListenButton({ lesson, className = 'mt-5' }) {
    const [state, setState] = useState(getReadAloudState())
    const [recording, setRecording] = useState(null)
    const sentences = useMemo(() => lessonToSentences(lesson), [lesson])

    useEffect(() => subscribeReadAloud(setState), [])
    // Stop when the learner leaves the lesson.
    useEffect(() => () => stopReadAloud(), [lesson?.id])
    // Looked up before the button is pressed: phones only allow sound that starts with the press.
    useEffect(() => {
        let current = true
        setRecording(null)
        if (lesson?.id && sentences.length) findRecording(lesson).then((found) => { if (current) setRecording(found) })
        return () => { current = false }
    }, [lesson, sentences])

    if (!sentences.length) return null
    if (!recording && !('speechSynthesis' in window)) return null

    const { status, engine, index, total, time, duration, problem } = state
    const paused = status === 'paused'
    const minutes = recording?.seconds ? Math.max(1, Math.round(recording.seconds / 60)) : 0

    return (
        <div className={`${className} flex flex-wrap items-center gap-3`} role="group" aria-label="Listen to this lesson">
            {status === 'idle' ? (
                <button type="button" onClick={() => readAloud(sentences, { recording, title: lesson.title })} className="btn-secondary inline-flex items-center gap-2">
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
                    {engine === 'recording' && duration > 0 && (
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
            <span className={problem ? 'text-sm text-dark-200' : 'text-sm text-dark-400'} role="status" aria-live="polite">
                {problem}
                {engine === 'browser' && `${paused ? 'Paused' : 'Reading'}: ${Math.min(index + 1, total)} of ${total}`}
            </span>
        </div>
    )
}

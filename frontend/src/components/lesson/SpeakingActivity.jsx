import { useEffect, useRef, useState } from 'react'
import { Mic, Play, Square, Trash2 } from 'lucide-react'
import { measureSpeech, speechNotes } from '../../lib/speakingChecks'
import { Checklist, ExampleAnswer, MarkGuide, PracticeTimer } from './TaskParts'

export default function SpeakingActivity({ block }) {
    const [isRecording, setIsRecording] = useState(false)
    const [recordingUrl, setRecordingUrl] = useState(null)
    const [recordingError, setRecordingError] = useState(null)
    const [notes, setNotes] = useState([])
    const [listening, setListening] = useState(false)
    const latest = useRef(0)
    const recorderRef = useRef(null)
    const streamRef = useRef(null)
    const recordingUrlRef = useRef(null)
    const checklist = Array.isArray(block.checklist) ? block.checklist : []

    useEffect(() => () => {
        if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current)
        streamRef.current?.getTracks().forEach((track) => track.stop())
    }, [])

    function stopStream() {
        streamRef.current?.getTracks().forEach((track) => track.stop())
        streamRef.current = null
    }

    // Measured on this device. If the browser cannot read its own recording, the learner can still play it back.
    async function measure(blob) {
        const mine = ++latest.current
        const Context = window.AudioContext || window.webkitAudioContext
        if (!Context) return
        setListening(true)
        let context
        try {
            context = new Context()
            const audio = await context.decodeAudioData(await blob.arrayBuffer())
            if (latest.current === mine) setNotes(speechNotes(measureSpeech(audio.getChannelData(0), audio.sampleRate), block.timingGuide))
        } catch {
            // No notes, then.
        } finally {
            context?.close?.()
            if (latest.current === mine) setListening(false)
        }
    }

    async function startRecording() {
        setRecordingError(null)
        setNotes([])
        latest.current += 1
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
            setRecordingError('Recording is not supported by this browser. You can still say your response aloud and use the checklist.')
            return
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
            const chunks = []
            const recorder = new MediaRecorder(stream)
            streamRef.current = stream
            recorderRef.current = recorder
            recorder.ondataavailable = (event) => {
                if (event.data.size > 0) chunks.push(event.data)
            }
            recorder.onstop = () => {
                stopStream()
                if (chunks.length > 0) {
                    if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current)
                    const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })
                    const url = URL.createObjectURL(blob)
                    recordingUrlRef.current = url
                    setRecordingUrl(url)
                    measure(blob)
                }
                setIsRecording(false)
            }
            recorder.start()
            setIsRecording(true)
        } catch {
            stopStream()
            setRecordingError('We could not access your microphone. Check your browser permission, or practise aloud without recording.')
        }
    }

    function stopRecording() {
        if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
    }

    function deleteRecording() {
        if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current)
        recordingUrlRef.current = null
        latest.current += 1
        setRecordingUrl(null)
        setNotes([])
    }

    return (
        <section aria-label={block.title || 'Say it aloud'} className="mb-8 rounded-[1.5rem] border border-violet-500/30 bg-violet-500/5 p-5 sm:p-6">
            <div className="mb-4 flex items-start gap-3">
                <Mic className="mt-0.5 h-5 w-5 flex-shrink-0 text-violet-300" aria-hidden="true" />
                <div>
                    <h3 className="text-lg font-semibold text-dark-50">{block.title || 'Say it aloud'}</h3>
                    <p className="mt-1 text-sm text-dark-400">This is private practice. Your recording stays in this browser and is never uploaded or marked.</p>
                </div>
            </div>
            <p className="mb-3 whitespace-pre-line leading-7 text-dark-200">{block.prompt}</p>
            {block.timingGuide && <p className="mb-4 text-sm text-dark-300">Suggested speaking time: {block.timingGuide}</p>}
            {block.prepareMinutes && <PracticeTimer minutes={block.prepareMinutes} label="Time to prepare" />}
            <div className="flex flex-wrap gap-3">
                {!isRecording ? (
                    <button type="button" className="btn-primary" onClick={startRecording}><Mic className="mr-2 h-4 w-4" />Record practice</button>
                ) : (
                    <button type="button" className="btn-secondary" onClick={stopRecording}><Square className="mr-2 h-4 w-4" />Stop recording</button>
                )}
            </div>
            {recordingError && <p className="mt-3 text-sm leading-6 text-amber-300" role="status">{recordingError}</p>}
            {recordingUrl && (
                <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-dark-700 bg-dark-950/70 p-3">
                    <Play className="h-4 w-4 text-violet-300" aria-hidden="true" />
                    <audio className="min-w-0 flex-1" controls src={recordingUrl}>Your browser cannot play this recording.</audio>
                    <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={deleteRecording}><Trash2 className="mr-2 h-4 w-4" />Delete</button>
                </div>
            )}
            {listening && <p role="status" className="mt-3 text-sm text-dark-300">Listening back…</p>}
            {notes.length > 0 && (
                <div role="status" className="mt-4 rounded-2xl border border-dark-600 bg-dark-800/60 p-4">
                    {notes.map((note) => <p key={note} className="leading-7 text-dark-100">{note}</p>)}
                    <p className="mt-2 text-sm leading-6 text-dark-300">This measures time and pauses only. Play it back to judge how clear you were.</p>
                </div>
            )}
            <Checklist legend="Review your spoken response" items={checklist} done="You have completed your self-review." />
            <MarkGuide criteria={block.criteria} />
            <ExampleAnswer model={block.model} ready={!!recordingUrl} />
        </section>
    )
}

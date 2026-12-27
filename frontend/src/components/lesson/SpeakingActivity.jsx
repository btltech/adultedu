import { useRef, useState } from 'react'
import { Mic } from 'lucide-react'
import { measureSpeech, speechNotes } from '../../lib/speakingChecks'
import { useRecorder } from '../../lib/useRecorder'
import RecorderControls from './RecorderControls'
import { Checklist, ExampleAnswer, MarkGuide, PracticeTimer } from './TaskParts'

/** Levels that ask for different lengths of talk: [{ name, guide }]. */
function LevelTimes({ timings, chosen, onChoose, note }) {
    return (
        <fieldset className="mb-4">
            <legend className="mb-2 text-sm font-semibold text-dark-100">Which level are you taking?</legend>
            <div className="flex flex-wrap gap-3">
                {timings.map(({ name, guide }, index) => (
                    <label key={name} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-sm text-dark-100 ${chosen === index ? 'border-violet-400 bg-violet-500/15' : 'border-dark-700'}`}>
                        <input type="radio" name={`level-${timings.map((one) => one.guide).join()}`} checked={chosen === index} onChange={() => onChoose(index)} className="h-4 w-4 text-primary-500 focus:ring-primary-500" />
                        <span>{name}: {guide}</span>
                    </label>
                ))}
            </div>
            {note && <p className="mt-2 text-sm leading-6 text-dark-300">{note}</p>}
        </fieldset>
    )
}

export default function SpeakingActivity({ block }) {
    const timings = Array.isArray(block.timings) ? block.timings : []
    const [level, setLevel] = useState(0)
    const [notes, setNotes] = useState([])
    const [listening, setListening] = useState(false)
    const latest = useRef(0)
    const timingGuide = timings[level]?.guide || block.timingGuide
    const checklist = Array.isArray(block.checklist) ? block.checklist : []

    function forget() {
        latest.current += 1
        setNotes([])
        setListening(false)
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
            if (latest.current === mine) setNotes(speechNotes(measureSpeech(audio.getChannelData(0), audio.sampleRate), timingGuide))
        } catch {
            // No notes, then.
        } finally {
            context?.close?.()
            if (latest.current === mine) setListening(false)
        }
    }

    const recorder = useRecorder({ onStart: forget, onRecorded: measure })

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
            {timings.length > 0
                ? <LevelTimes timings={timings} chosen={level} onChoose={(index) => { setLevel(index); forget() }} note={block.timingNote} />
                : timingGuide && <p className="mb-4 text-sm text-dark-300">Suggested speaking time: {timingGuide}</p>}
            {block.prepareMinutes && <PracticeTimer minutes={block.prepareMinutes} label="Time to prepare" />}
            <RecorderControls recorder={recorder} onRemove={forget} />
            {listening && <p role="status" className="mt-3 text-sm text-dark-300">Listening back…</p>}
            {notes.length > 0 && (
                <div role="status" className="mt-4 rounded-2xl border border-dark-600 bg-dark-800/60 p-4">
                    {notes.map((note) => <p key={note} className="leading-7 text-dark-100">{note}</p>)}
                    <p className="mt-2 text-sm leading-6 text-dark-300">This measures time and pauses only. Play it back to judge how clear you were.</p>
                </div>
            )}
            <Checklist legend="Review your spoken response" items={checklist} done="You have completed your self-review." />
            <MarkGuide criteria={block.criteria} />
            <ExampleAnswer model={block.model} ready={!!recorder.url} />
        </section>
    )
}

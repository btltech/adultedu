import { useEffect, useRef, useState } from 'react'
import { ArrowRight, MessagesSquare, RotateCcw, Square, Volume2 } from 'lucide-react'
import { linePath } from '../../lib/speech/lineKey'
import { stopReadAloud } from '../../lib/speech/readAloud'
import { useRecorder } from '../../lib/useRecorder'
import RecorderControls from './RecorderControls'
import { Checklist, MarkGuide } from './TaskParts'

/** What the other person says: heard first, with the words there for anyone who wants them. */
function TheirWords({ lines, player }) {
    const [playing, setPlaying] = useState(false)
    const [played, setPlayed] = useState(false)
    const [shown, setShown] = useState(false)
    const [silent, setSilent] = useState(false)

    function hush() {
        player.current?.pause()
        player.current = null
        setPlaying(false)
    }

    async function play() {
        stopReadAloud()
        const audio = new Audio()
        player.current = audio
        const mine = () => player.current === audio
        setPlaying(true)
        try {
            for (const line of lines) {
                const src = `/audio/${await linePath(line)}`
                if (!mine()) return
                audio.src = src
                await new Promise((resolve, reject) => {
                    audio.onended = resolve
                    audio.onpause = () => { if (!audio.ended) resolve() }
                    audio.onerror = reject
                    audio.play().catch(reject)
                })
                if (!mine()) return
            }
            setPlayed(true)
        } catch {
            if (!mine()) return
            setSilent(true)
            setShown(true)
        }
        if (mine()) hush()
    }

    return (
        <div className="rounded-2xl border border-dark-700 bg-dark-950/60 p-4">
            <div className="flex flex-wrap gap-3">
                <button type="button" className="btn-secondary min-h-11 px-4 py-2 text-sm" onClick={playing ? hush : play}>
                    {playing ? <Square className="mr-2 h-4 w-4" aria-hidden="true" /> : <Volume2 className="mr-2 h-4 w-4" aria-hidden="true" />}
                    {playing ? 'Stop' : `${played ? 'Hear it again' : `Hear ${[...new Set(lines.map((line) => line.who))].join(' and ')}`}`}
                </button>
                <button type="button" aria-expanded={shown} className="min-h-11 px-2 text-sm text-primary-300 underline underline-offset-4" onClick={() => setShown(!shown)}>{shown ? 'Hide the words' : 'Show the words'}</button>
            </div>
            {silent && <p role="status" className="mt-3 text-sm leading-6 text-amber-300">The sound would not play, so here are the words.</p>}
            {shown && lines.map((line) => <p key={line.say} className="mt-3 leading-7 text-dark-100"><span className="font-semibold">{line.who}:</span> “{line.say}”</p>)}
        </div>
    )
}

function Turn({ turn, last, onNext }) {
    const player = useRef(null)
    const [example, setExample] = useState(false)
    const recorder = useRecorder({ onStart: () => player.current?.pause() })
    useEffect(() => () => {
        const audio = player.current
        player.current = null
        audio?.pause()
    }, [])

    return (
        <>
            <TheirWords lines={turn.lines} player={player} />
            <p className="mt-5 leading-7 text-dark-100"><span className="font-semibold">Your turn.</span> {turn.you}</p>
            <div className="mt-3"><RecorderControls recorder={recorder} label="Record my reply" /></div>
            {example && <p className="mt-4 rounded-2xl border border-dark-700 bg-dark-950/60 p-4 leading-7 text-dark-200"><span className="font-semibold text-dark-100">One way to say it:</span> “{turn.example}”</p>}
            <div className="mt-5 flex flex-wrap gap-3">
                <button type="button" aria-expanded={example} className="btn-secondary min-h-11 px-4 py-2 text-sm" onClick={() => setExample(!example)}>{example ? 'Hide the example' : 'Show one way to say it'}</button>
                <button type="button" className="btn-secondary min-h-11 px-4 py-2 text-sm" disabled={recorder.status !== 'idle'} onClick={onNext}>{last ? 'Finish' : 'Next'}<ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" /></button>
            </div>
        </>
    )
}

/** A conversation in steps: listen, then reply aloud. */
export default function ConversationActivity({ block }) {
    const turns = Array.isArray(block.turns) ? block.turns : []
    const [step, setStep] = useState(0)
    const place = useRef(null)
    const finished = step >= turns.length
    if (!turns.length) return null

    function go(next) {
        setStep(next)
        // The button just pressed has gone, so move to the new step for keyboard and screen reader users.
        place.current?.focus()
    }

    return (
        <section aria-label={block.title} className="mb-8 rounded-[1.5rem] border border-violet-500/30 bg-violet-500/5 p-5 sm:p-6">
            <div className="mb-4 flex items-start gap-3">
                <MessagesSquare className="mt-0.5 h-5 w-5 flex-shrink-0 text-violet-300" aria-hidden="true" />
                <div>
                    <p className="text-sm font-semibold text-violet-300">Listen and reply</p>
                    <h3 className="text-lg font-semibold text-dark-50">{block.title}</h3>
                </div>
            </div>
            <p className="mb-3 whitespace-pre-line leading-7 text-dark-200">{block.scene}</p>
            <p className="mb-5 text-sm leading-6 text-dark-300">Listen first, and read the words only if you need them. Then answer aloud. You can record your reply and play it back. It stays in this browser and is gone when you move on.</p>
            <h4 ref={place} tabIndex={-1} className="mb-3 font-semibold text-dark-50 outline-none">{finished ? 'You have finished the conversation' : `Part ${step + 1} of ${turns.length}`}</h4>
            {finished ? (
                <>
                    <p className="leading-7 text-dark-200">Try it again without the words or the examples. The voices always say the same thing, so they cannot react to you. Only a real person can do that.</p>
                    <button type="button" className="btn-secondary mt-4 min-h-11 px-4 py-2 text-sm" onClick={() => go(0)}><RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />Start again</button>
                    <Checklist legend="Think about your replies" items={block.checklist || []} done="You have completed your self-review." />
                    <MarkGuide criteria={block.criteria} />
                </>
            ) : <Turn key={step} turn={turns[step]} last={step === turns.length - 1} onNext={() => go(step + 1)} />}
            {(block.together || []).length > 0 && (
                <details className="mt-5 border-t border-dark-700/80 pt-4">
                    <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-dark-100">Practise with other people</summary>
                    <ul className="mt-2 list-disc space-y-2 pl-5 leading-7 text-dark-200">{block.together.map((one) => <li key={one}>{one}</li>)}</ul>
                </details>
            )}
        </section>
    )
}

import { useState } from 'react'
import { PenLine } from 'lucide-react'
import { countWords } from '../../lib/writingChecks'
import { draftKey, readDraft, storeDraft } from '../../lib/drafts'
import { ExampleAnswer } from './TaskParts'

const SIDES = { for: 'Points that agree', against: 'Points that disagree' }

function groupPoints(points) {
    const all = points.map((point, index) => ({ point, index }))
    if (!points.some(({ side }) => side)) return [{ items: all }]
    return Object.entries(SIDES).map(([side, title]) => ({ title, items: all.filter(({ point }) => point.side === side) }))
}

// What makes an explanation strong, whichever points are chosen.
const HABITS = {
    explain: ['Each point answers this question.', 'I explained why or how for each point, and did not only name it.', 'I used exact facts, such as a name, a date, a place or a figure.'],
}
HABITS.judge = [...HABITS.explain, 'I gave both sides.', 'I finished with my own judgement and the reason for it.']

function Tick({ checked, onChange, children }) {
    return (
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg py-2 leading-7 text-dark-100">
            <input type="checkbox" checked={checked} onChange={onChange} className="mt-1.5 h-5 w-5 shrink-0 rounded border-dark-600 bg-dark-900 text-primary-500 focus:ring-primary-500" />
            <span className="min-w-0">{children}</span>
        </label>
    )
}

/**
 * An explanation that the learner writes and then marks against a list of points.
 * No part of it is judged by the site. Finding the right words is not a safe test
 * of an explanation: the same words can say the opposite. Nothing is sent.
 */
export default function WrittenAnswer({ block, activityId, lessonId }) {
    const key = draftKey(lessonId, activityId)
    const [text, setText] = useState(() => readDraft(key) || '')
    const [kept, setKept] = useState(() => readDraft(key) !== null)
    const [marking, setMarking] = useState(false)
    const [ticked, setTicked] = useState(new Set())
    const words = countWords(text)
    const habits = HABITS[block.kind] || []
    const covered = block.points.filter((_, index) => ticked.has(index)).length

    function change(event) {
        setText(event.target.value)
        setMarking(false)
        if (kept) storeDraft(key, event.target.value)
    }

    function compare() {
        setTicked(new Set())
        setMarking(true)
    }

    function tick(item) {
        const next = new Set(ticked)
        if (!next.delete(item)) next.add(item)
        setTicked(next)
    }

    return (
        <section aria-label={block.title} className="mb-8 rounded-[1.5rem] border border-primary-500/30 bg-primary-500/5 p-5 sm:p-6">
            <div className="mb-4 flex items-start gap-3">
                <PenLine className="mt-1 h-5 w-5 flex-shrink-0 text-primary-300" aria-hidden="true" />
                <div>
                    <p className="text-sm font-semibold text-primary-300">Explain it in writing</p>
                    <h3 className="text-lg font-semibold text-dark-50">{block.title}</h3>
                </div>
            </div>
            <p id={`written-question-${activityId}`} className="mb-4 whitespace-pre-line leading-7 text-dark-100">{block.prompt}</p>
            <p className="mb-4 text-sm leading-6 text-dark-300">{block.note || `This has ${block.points.length} points to cover.`} You mark it yourself.</p>
            <label className="sr-only" htmlFor={`written-answer-${activityId}`}>Your answer</label>
            <textarea
                id={`written-answer-${activityId}`}
                aria-describedby={`written-question-${activityId}`}
                value={text}
                onChange={change}
                placeholder="Write in full sentences. Your answer stays on your device and is never sent to us."
                className={`w-full resize-y rounded-xl border border-dark-700 bg-dark-950/80 px-4 py-3 leading-7 text-dark-100 outline-none transition focus:border-primary-400 focus:ring-2 focus:ring-primary-500/30 ${block.kind ? 'min-h-64' : 'min-h-44'}`}
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                <button type="button" className="btn-primary min-h-11 px-4 py-2 text-sm" disabled={words < 3} onClick={compare}>Compare with the points</button>
                <p className="text-sm text-dark-300">{words} {words === 1 ? 'word' : 'words'}</p>
            </div>
            {!marking && (
                <details className="mt-3 text-dark-200">
                    <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-primary-300">Need a hint?</summary>
                    <ul className="list-disc space-y-1 pl-5 leading-7">
                        {block.points.map(({ say, hint }) => <li key={say}>{hint}</li>)}
                    </ul>
                </details>
            )}
            {key && (
                <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm leading-6 text-dark-300">
                    <input type="checkbox" checked={kept} onChange={() => setKept(kept ? !storeDraft(key, null) : storeDraft(key, text))} className="mt-1 h-4 w-4 rounded border-dark-600 bg-dark-900 text-primary-500 focus:ring-primary-500" />
                    <span>Keep my answer on this device, so I can come back to it. Leave this off on a shared computer.</span>
                </label>
            )}

            {marking && (
                <section aria-label="Mark your own answer" className="mt-5 rounded-2xl border border-dark-600 bg-dark-800/60 p-4">
                    <h4 className="text-lg font-semibold text-dark-50">Mark your own answer</h4>
                    <p className="mt-1 leading-7 text-dark-200">Read your answer again. Tick a point only if you said it and got it the right way round. Different words are fine.</p>

                    {groupPoints(block.points).map(({ title, items }) => (
                        <div key={title || 'points'} className="mt-4">
                            <h5 className="font-semibold text-dark-50">{title || (block.kind ? 'Points you could use' : 'The points')}</h5>
                            <ul className="mt-1">
                                {items.map(({ point, index }) => (
                                    <li key={point.say}>
                                        <Tick checked={ticked.has(index)} onChange={() => tick(index)}>{point.say}</Tick>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                    <p role="status" className="mt-2 font-semibold text-dark-50">You ticked {covered} of {block.points.length} points.</p>
                    {block.kind && <p className="mt-1 leading-7 text-dark-200">You do not need them all, and you may have a good point that is not listed.</p>}

                    {habits.length > 0 && (
                        <div className="mt-4">
                            <h5 className="font-semibold text-dark-50">How well did you explain it?</h5>
                            <ul className="mt-1">
                                {habits.map((say) => <li key={say}><Tick checked={ticked.has(say)} onChange={() => tick(say)}>{say}</Tick></li>)}
                            </ul>
                        </div>
                    )}

                    {block.watch?.length > 0 && (
                        <div className="mt-4">
                            <h5 className="font-semibold text-dark-50">Did you get these right?</h5>
                            <ul className="mt-1 list-disc space-y-1 pl-5 leading-7 text-dark-200">
                                {block.watch.map((say) => <li key={say}>{say}</li>)}
                            </ul>
                        </div>
                    )}
                    <p className="mt-4 border-t border-dark-700 pt-3 text-sm leading-6 text-dark-300">
                        This is your own check, not a mark. A computer cannot judge an explanation fairly, so we do not give a score. If you can, ask a teacher to read your answer too.
                    </p>
                </section>
            )}
            <ExampleAnswer model={block.model} ready={marking} />
        </section>
    )
}

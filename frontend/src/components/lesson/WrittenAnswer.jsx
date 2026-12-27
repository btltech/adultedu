import { useState } from 'react'
import { ArrowUp, CheckCircle2, CircleAlert, CircleDashed, PenLine } from 'lucide-react'
import { countWords } from '../../lib/writingChecks'
import { draftKey, readDraft, storeDraft } from '../../lib/drafts'
import { markAnswer, readAnswer } from '../../lib/writtenAnswers'
import { ExampleAnswer } from './TaskParts'

const SIDES = { for: 'Points that agree', against: 'Points that disagree' }

// Shows how the points in a judgement question divide, without giving them away.
function groupPoints(points) {
    const all = points.map((point, index) => ({ point, index }))
    if (!points.some(({ side }) => side)) return [{ items: all }]
    return Object.entries(SIDES).map(([side, title]) => ({ title, items: all.filter(({ point }) => point.side === side) }))
}

/** An exam-style explanation, checked for the ideas a marker looks for. Nothing is sent. */
export default function WrittenAnswer({ block, activityId, lessonId }) {
    const key = draftKey(lessonId, activityId)
    const [text, setText] = useState(() => readDraft(key) || '')
    const [kept, setKept] = useState(() => readDraft(key) !== null)
    const [result, setResult] = useState(null)
    const [claimed, setClaimed] = useState(new Set())
    const words = countWords(text)
    const mark = result && markAnswer(block, result, claimed)
    const levels = !!block.kind && block.kind !== 'points'

    function change(event) {
        setText(event.target.value)
        setResult(null)
        if (kept) storeDraft(key, event.target.value)
    }

    function check() {
        setClaimed(new Set())
        setResult(readAnswer(block, text))
    }

    function claim(index) {
        const next = new Set(claimed)
        if (!next.delete(index)) next.add(index)
        setClaimed(next)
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
            <p id={`written-question-${activityId}`} className="mb-4 whitespace-pre-line leading-7 text-dark-100">{block.prompt} <span className="whitespace-nowrap font-semibold">[{block.marks} marks]</span></p>
            <label className="sr-only" htmlFor={`written-answer-${activityId}`}>Your answer</label>
            <textarea
                id={`written-answer-${activityId}`}
                aria-describedby={`written-question-${activityId}`}
                value={text}
                onChange={change}
                placeholder="Write in full sentences. Your answer stays on your device and is never sent to us."
                className={`w-full resize-y rounded-xl border border-dark-700 bg-dark-950/80 px-4 py-3 leading-7 text-dark-100 outline-none transition focus:border-primary-400 focus:ring-2 focus:ring-primary-500/30 ${levels ? 'min-h-64' : 'min-h-44'}`}
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                <button type="button" className="btn-primary min-h-11 px-4 py-2 text-sm" disabled={words < 3} onClick={check}>Check my answer</button>
                <p className="text-sm text-dark-300">{words} {words === 1 ? 'word' : 'words'}</p>
            </div>
            {key && (
                <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm leading-6 text-dark-300">
                    <input type="checkbox" checked={kept} onChange={() => setKept(kept ? !storeDraft(key, null) : storeDraft(key, text))} className="mt-1 h-4 w-4 rounded border-dark-600 bg-dark-900 text-primary-500 focus:ring-primary-500" />
                    <span>Keep my answer on this device, so I can come back to it. Leave this off on a shared computer.</span>
                </label>
            )}

            {result && (
                <section aria-label="Your marks" className="mt-5 rounded-2xl border border-dark-600 bg-dark-800/60 p-4">
                    <p role="status" className="text-lg font-semibold text-dark-50">
                        {levels
                            ? (mark.level ? `About Level ${mark.level} of ${mark.levels}: ${mark.range[0] === mark.range[1] ? mark.range[0] : `${mark.range[0]} to ${mark.range[1]}`} out of ${mark.marks}` : `Not at Level 1 yet, out of ${mark.marks}`)
                            : `About ${mark.score} out of ${mark.marks}`}
                    </p>

                    {result.warnings.map((say) => (
                        <p key={say} className="mt-3 flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 leading-7 text-dark-100">
                            <CircleAlert className="mt-1.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                            <span><span className="font-semibold">Check this: </span>{say}</span>
                        </p>
                    ))}
                    {result.lists && <p className="mt-3 leading-7 text-dark-200">Part of your answer reads like a list of words. Put the ideas into sentences so that they can be marked.</p>}

                    {levels && mark.next.length > 0 && (
                        <div className="mt-4">
                            <h4 className="font-semibold text-dark-50">To move up</h4>
                            <ul className="mt-1 space-y-1">
                                {mark.next.map((say) => <li key={say} className="flex items-start gap-2 leading-7 text-dark-200"><ArrowUp className="mt-1.5 h-4 w-4 shrink-0 text-primary-300" aria-hidden="true" /><span>{say}</span></li>)}
                            </ul>
                        </div>
                    )}

                    {groupPoints(block.points).map(({ title, items }) => (
                        <div key={title || 'ideas'} className="mt-4">
                            <h4 className="font-semibold text-dark-50">{title || (levels ? 'Points you could use' : 'The ideas that earn marks')}</h4>
                            <ul className="mt-2 space-y-3">
                                {items.map(({ point, index }) => {
                                    const { ok, where, stopped } = result.points[index]
                                    return (
                                        <li key={point.say} className="flex items-start gap-2 leading-7 text-dark-100">
                                            {ok || claimed.has(index) ? <CheckCircle2 className="mt-1.5 h-4 w-4 shrink-0 text-accent-400" aria-hidden="true" /> : <CircleDashed className="mt-1.5 h-4 w-4 shrink-0 text-dark-400" aria-hidden="true" />}
                                            <div className="min-w-0">
                                                {ok ? (
                                                    <>
                                                        <p><span className="sr-only">Found: </span>{point.say}</p>
                                                        <p className="text-sm leading-6 text-dark-300">You wrote: “{where}”</p>
                                                    </>
                                                ) : (
                                                    <>
                                                        <p><span className="sr-only">Not found: </span>{stopped ? 'You are close, but another part of your answer says the opposite. ' : ''}{point.hint}</p>
                                                        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-dark-300">
                                                            <input type="checkbox" checked={claimed.has(index)} onChange={() => claim(index)} className="h-4 w-4 shrink-0 rounded border-dark-600 bg-dark-900 text-primary-500 focus:ring-primary-500" />
                                                            <span>I have answered this in other words</span>
                                                        </label>
                                                    </>
                                                )}
                                            </div>
                                        </li>
                                    )
                                })}
                            </ul>
                        </div>
                    ))}
                    <p className="mt-4 border-t border-dark-700 pt-3 text-sm leading-6 text-dark-300">
                        This looks for ideas in your sentences. It can miss a good point put in an unusual way, and it cannot tell how well you argue{levels ? '. You do not need every point to do well' : ''}. It is a guide for practice, not an exam board’s mark.
                    </p>
                </section>
            )}
            <ExampleAnswer model={block.model} ready={!!result} />
        </section>
    )
}

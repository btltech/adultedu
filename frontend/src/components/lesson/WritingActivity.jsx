import { useState } from 'react'
import { CheckCircle2, CircleAlert, NotebookPen } from 'lucide-react'
import { checkWriting, countWords } from '../../lib/writingChecks'
import { Checklist, ExampleAnswer, MarkGuide, PracticeTimer } from './TaskParts'

const ABOUT_CODE = /\b(program|python|code|c\+\+|sql|command)\b/i
const KEY = 'adultedu:draft:'

function readDraft(key) {
    try {
        const draft = JSON.parse(window.localStorage.getItem(key))
        return typeof draft === 'string' ? draft : null
    } catch { return null }
}

export default function WritingActivity({ block, activityId, lessonId }) {
    const key = lessonId ? `${KEY}${lessonId}:${activityId}` : null
    const [response, setResponse] = useState(() => (key && readDraft(key)) || '')
    const [kept, setKept] = useState(() => !!key && readDraft(key) !== null)
    const [notes, setNotes] = useState(null)
    const [plan, setPlan] = useState('')
    const checklist = Array.isArray(block.checklist) ? block.checklist : []
    const wordCount = countWords(response)
    // Spelling notes and a word count are no help with a maths solution.
    const isMaths = !!block.maths
    const canCheck = !isMaths && !ABOUT_CODE.test(block.prompt || '')

    // Drafts are kept only when the learner asks, because some people share a computer.
    function store(text) {
        try {
            if (text !== null) window.localStorage.setItem(key, JSON.stringify(text))
            else window.localStorage.removeItem(key)
            return true
        } catch { return false }
    }

    function change(event) {
        setResponse(event.target.value)
        setNotes(null)
        if (kept) store(event.target.value)
    }

    function toggleKept() {
        setKept(kept ? !store(null) : store(response))
    }

    return (
        <section aria-label={block.title || 'Try it yourself'} className="mb-8 rounded-[1.5rem] border border-primary-500/30 bg-primary-500/5 p-5 sm:p-6">
            <div className="mb-4 flex items-start gap-3">
                <NotebookPen className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary-300" aria-hidden="true" />
                <div>
                    <h3 className="text-lg font-semibold text-dark-50">{block.title || 'Try it yourself'}</h3>
                    {block.wordGuide && <p className="mt-1 text-sm text-dark-300">{isMaths ? '' : 'Suggested length: '}{block.wordGuide}</p>}
                </div>
            </div>
            <p className="mb-4 whitespace-pre-line leading-7 text-dark-200">{block.prompt}</p>
            {block.minutes && <PracticeTimer minutes={block.minutes} />}
            {block.plan && (
                <details className="mb-4">
                    <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-dark-100">Plan first (5 minutes well spent)</summary>
                    <p className="mb-2 leading-7 text-dark-200">{block.plan}</p>
                    <label className="sr-only" htmlFor={`writing-plan-${activityId}`}>Your plan</label>
                    <textarea id={`writing-plan-${activityId}`} rows={4} value={plan} onChange={(event) => setPlan(event.target.value)} className="w-full resize-y rounded-xl border border-dark-700 bg-dark-950/80 px-4 py-3 leading-7 text-dark-100 outline-none focus:border-primary-400 focus:ring-2 focus:ring-primary-500/30" />
                </details>
            )}
            <label className="sr-only" htmlFor={`writing-activity-${activityId}`}>{isMaths ? 'Your solution' : 'Your writing'}</label>
            <textarea
                id={`writing-activity-${activityId}`}
                value={response}
                onChange={change}
                placeholder={isMaths ? 'Work on paper, or type your solution here. It stays on your device and is never sent to us.' : 'Write here. It stays on your device and is never sent to us.'}
                className={`w-full resize-y rounded-xl border border-dark-700 bg-dark-950/80 px-4 py-3 leading-7 text-dark-100 outline-none transition focus:border-primary-400 focus:ring-2 focus:ring-primary-500/30 ${block.minutes ? 'min-h-80' : 'min-h-44'}`}
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                {canCheck
                    ? <button type="button" className="btn-primary min-h-11 px-4 py-2 text-sm" disabled={!wordCount} onClick={() => setNotes(checkWriting(response, block))}>Check my writing</button>
                    : <span />}
                {!isMaths && <p className="text-sm text-dark-300">{wordCount} {wordCount === 1 ? 'word' : 'words'}</p>}
            </div>
            {key && (
                <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm leading-6 text-dark-300">
                    <input type="checkbox" checked={kept} onChange={toggleKept} className="mt-1 h-4 w-4 rounded border-dark-600 bg-dark-900 text-primary-500 focus:ring-primary-500" />
                    <span>Keep my draft on this device, so I can come back to it. Leave this off on a shared computer.</span>
                </label>
            )}

            {notes && (
                <section role="status" aria-label="Notes on your writing" className="mt-4 rounded-2xl border border-dark-600 bg-dark-800/60 p-4">
                    <ul className="space-y-2">
                        {notes.map(({ ok, say }) => (
                            <li key={say} className="flex items-start gap-2 leading-7 text-dark-100">
                                {ok ? <CheckCircle2 className="mt-1.5 h-4 w-4 shrink-0 text-accent-400" aria-hidden="true" /> : <CircleAlert className="mt-1.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />}
                                <span className="min-w-0"><span className="sr-only">{ok ? 'Good: ' : 'Look at this: '}</span>{say}</span>
                            </li>
                        ))}
                    </ul>
                    <p className="mt-3 text-sm leading-6 text-dark-300">This looks at the basics only. It can miss mistakes, and it cannot judge your ideas.</p>
                </section>
            )}

            <Checklist legend={isMaths ? 'Check your own solution' : 'Review your own writing'} items={checklist} done="You have completed your self-review." />
            <MarkGuide criteria={block.criteria} />
            <ExampleAnswer model={block.model} ready={isMaths || wordCount >= 40} />
        </section>
    )
}

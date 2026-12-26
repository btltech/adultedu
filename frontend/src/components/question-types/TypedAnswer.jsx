import { useRef, useState } from 'react'
import { CheckCircle2, CircleX } from 'lucide-react'

/** Sent in front of a typed answer, because a bare "2" means the third choice. */
export const TYPED_PREFIX = 'typed:'

export function isTypedAnswer(answer) {
    return typeof answer === 'string' && answer.startsWith(TYPED_PREFIX)
}

// A phone's number pad has no minus or fraction line, so they get their own keys.
const EXTRA_KEYS = [['−', 'Type a minus sign'], ['/', 'Type a fraction line']]

/**
 * A box for a number, with the unit printed beside it. `onAnswer` may return a
 * hint, which means the answer was not counted and the learner can fix it.
 */
export default function TypedAnswer({ question, onAnswer, onShowChoices, showResult, result, startingText = '' }) {
    const [text, setText] = useState(startingText)
    const [hint, setHint] = useState('')
    const [checking, setChecking] = useState(false)
    const input = useRef(null)
    const { before, after } = question.typed
    // "The greatest value is" and "people per km²" need the whole width of a phone.
    const isLong = `${before}${after}`.length > 8
    const id = `typed-answer-${question.id}`

    const handleSubmit = async (event) => {
        event.preventDefault()
        if (showResult || checking || !text.trim()) return
        setChecking(true)
        const message = await onAnswer(`${TYPED_PREFIX}${text.trim()}`)
        setChecking(false)
        if (message) {
            setHint(message)
            input.current?.focus()
        }
    }

    const addKey = (key) => {
        const box = input.current
        const start = box?.selectionStart ?? text.length
        const end = box?.selectionEnd ?? text.length
        setText(`${text.slice(0, start)}${key}${text.slice(end)}`)
        setHint('')
        window.requestAnimationFrame(() => {
            box?.focus()
            box?.setSelectionRange(start + 1, start + 1)
        })
    }

    const tone = !showResult ? 'border-dark-600 focus-within:border-primary-400'
        : result?.isCorrect ? 'border-accent-500 bg-accent-500/10' : 'border-red-500 bg-red-500/10'

    return (
        <form onSubmit={handleSubmit} className="mb-6">
            <label htmlFor={id} className="mb-2 block text-sm font-semibold text-dark-100">
                {showResult ? 'Your answer' : 'Type your answer'}
            </label>
            <div className="flex flex-wrap items-center gap-2">
                <div className={`flex min-h-14 min-w-0 flex-1 items-center gap-2 rounded-2xl border bg-dark-800 px-4 ${isLong ? 'basis-full' : 'basis-36'} ${tone}`}>
                    {before && <span id={`${id}-before`} className="shrink-0 text-lg text-dark-200">{before}</span>}
                    <input
                        ref={input}
                        id={id}
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        autoCorrect="off"
                        spellCheck="false"
                        maxLength={40}
                        value={text}
                        onChange={(event) => { setText(event.target.value); setHint('') }}
                        disabled={showResult}
                        aria-describedby={[before && `${id}-before`, after && `${id}-after`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined}
                        className="min-w-0 flex-1 bg-transparent py-3 text-xl text-dark-50 outline-none"
                    />
                    {after && <span id={`${id}-after`} className="shrink-0 text-lg text-dark-200">{after}</span>}
                    {showResult && (result?.isCorrect
                        ? <CheckCircle2 className="h-5 w-5 shrink-0 text-accent-400" aria-hidden="true" />
                        : <CircleX className="h-5 w-5 shrink-0 text-red-300" aria-hidden="true" />)}
                </div>
                {!showResult && (
                    <div className="flex gap-2">
                        {EXTRA_KEYS.map(([key, label]) => (
                            <button key={key} type="button" onClick={() => addKey(key)} aria-label={label} className="flex h-14 w-12 items-center justify-center rounded-2xl border border-dark-600 bg-dark-800 text-xl text-dark-100 hover:border-dark-500">
                                {key}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            <div role="status" aria-live="polite">
                {hint && !showResult && (
                    <p id={`${id}-hint`} className="mt-3 rounded-2xl border border-primary-500/30 bg-primary-500/10 p-4 text-sm leading-6 text-dark-100">
                        {hint} <span className="text-dark-300">This try has not been counted.</span>
                    </p>
                )}
            </div>

            {showResult && !result?.isCorrect && result?.correctAnswer !== undefined && (
                <p className="mt-3 text-base text-dark-100">Correct answer: <strong>{String(result.correctAnswer)}</strong></p>
            )}

            {!showResult && (
                <>
                    <button type="submit" disabled={!text.trim() || checking} className="btn-primary mt-4 w-full justify-center disabled:cursor-not-allowed disabled:opacity-50">
                        {checking ? 'Checking…' : 'Check Answer'}
                    </button>
                    {onShowChoices && (
                        <button type="button" onClick={onShowChoices} className="btn-ghost mt-2 min-h-11 w-full justify-center text-sm">
                            Stuck? Show the choices
                        </button>
                    )}
                </>
            )}
        </form>
    )
}

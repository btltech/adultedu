import { CheckCircle2, CircleX } from 'lucide-react'

// A phone's number pad has no minus or fraction line, so they get their own keys.
const EXTRA_KEYS = [['−', 'Type a minus sign'], ['/', 'Type a fraction line']]

/** A box for a number, with the question's own unit printed beside it. */
export default function TypedBox({ question, value, onChange, inputRef, disabled, result, wrongClass = 'border-red-500 bg-red-500/10', describedBy, enterKeyHint }) {
    const { before, after } = question.typed
    // "The greatest value is" and "people per km²" need the whole width of a phone.
    const isLong = `${before}${after}`.length > 8
    const id = `typed-answer-${question.id}`

    const addKey = (key) => {
        const box = inputRef.current
        const start = box?.selectionStart ?? value.length
        const end = box?.selectionEnd ?? value.length
        onChange(`${value.slice(0, start)}${key}${value.slice(end)}`)
        window.requestAnimationFrame(() => {
            box?.focus()
            box?.setSelectionRange(start + 1, start + 1)
        })
    }

    const tone = !result ? 'border-dark-600 focus-within:border-primary-400 focus-within:ring-2 focus-within:ring-primary-300'
        : result.isCorrect ? 'border-accent-500 bg-accent-500/10' : wrongClass

    return (
        <>
            <label htmlFor={id} className="mb-2 block text-sm font-semibold text-dark-100">
                {result ? 'Your answer' : 'Type your answer'}
            </label>
            <div className="flex flex-wrap items-center gap-2">
                <div className={`flex min-h-14 min-w-0 flex-1 items-center gap-2 rounded-2xl border bg-dark-800 px-4 ${isLong ? 'basis-full' : 'basis-36'} ${tone}`}>
                    {before && <span id={`${id}-before`} className="shrink-0 text-lg text-dark-200">{before}</span>}
                    <input
                        ref={inputRef}
                        id={id}
                        type="text"
                        inputMode="decimal"
                        enterKeyHint={enterKeyHint}
                        autoComplete="off"
                        autoCorrect="off"
                        spellCheck="false"
                        maxLength={40}
                        value={value}
                        onChange={(event) => onChange(event.target.value)}
                        disabled={disabled || !!result}
                        data-typed-answer=""
                        aria-describedby={[before && `${id}-before`, after && `${id}-after`, describedBy].filter(Boolean).join(' ') || undefined}
                        className="min-w-0 flex-1 bg-transparent py-3 text-xl text-dark-50 outline-none"
                        // The whole box lights up instead, so the site-wide ring is not drawn inside it.
                        style={{ boxShadow: 'none' }}
                    />
                    {after && <span id={`${id}-after`} className="shrink-0 text-lg text-dark-200">{after}</span>}
                    {result && (result.isCorrect
                        ? <CheckCircle2 className="h-5 w-5 shrink-0 text-accent-400" aria-hidden="true" />
                        : <CircleX className="h-5 w-5 shrink-0 text-red-300" aria-hidden="true" />)}
                </div>
                {!result && !disabled && (
                    <div className="flex gap-2">
                        {EXTRA_KEYS.map(([key, label]) => (
                            <button key={key} type="button" onClick={() => addKey(key)} aria-label={label} className="flex h-14 w-12 items-center justify-center rounded-2xl border border-dark-600 bg-dark-800 text-xl text-dark-100 hover:border-dark-500">
                                {key}
                            </button>
                        ))}
                    </div>
                )}
            </div>
            {result && !result.isCorrect && result.correctAnswer !== undefined && (
                <p className="mt-3 text-base text-dark-100">Correct answer: <strong>{String(result.correctAnswer)}</strong></p>
            )}
        </>
    )
}

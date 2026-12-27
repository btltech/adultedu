import { useRef, useState } from 'react'
import { TYPED_PREFIX } from '../../lib/typedAnswers'
import TypedBox from './TypedBox'
import { WorkingBox, WorkingMarks } from './Working'

/**
 * A typed question in practice. `onAnswer` may return a hint, which means the
 * answer was not counted and the learner can fix it.
 */
export default function TypedAnswer({ question, onAnswer, onShowChoices, showResult, result, startingText = '' }) {
    const [text, setText] = useState(startingText)
    const [working, setWorking] = useState('')
    const [hint, setHint] = useState('')
    const [checking, setChecking] = useState(false)
    const input = useRef(null)
    const hintId = `typed-answer-${question.id}-hint`

    const handleSubmit = async (event) => {
        event.preventDefault()
        if (showResult || checking || !text.trim()) return
        setChecking(true)
        const message = await onAnswer(`${TYPED_PREFIX}${text.trim()}`, working.trim())
        setChecking(false)
        if (message) {
            setHint(message)
            input.current?.focus()
        }
    }

    return (
        <form onSubmit={handleSubmit} className="mb-6">
            {question.typed.marks > 1 && (!showResult || working.trim()) && (
                <WorkingBox question={question} value={working} onChange={setWorking} disabled={showResult} />
            )}
            <TypedBox
                question={question}
                value={text}
                onChange={(next) => { setText(next); setHint('') }}
                inputRef={input}
                disabled={showResult}
                result={showResult ? result || {} : null}
                describedBy={hint && hintId}
            />

            <div role="status" aria-live="polite">
                {hint && !showResult && (
                    <p id={hintId} className="mt-3 rounded-2xl border border-primary-500/30 bg-primary-500/10 p-4 text-sm leading-6 text-dark-100">
                        {hint} <span className="text-dark-300">This try has not been counted.</span>
                    </p>
                )}
            </div>

            {showResult && result?.marks && <WorkingMarks marks={result.marks} isCorrect={result.isCorrect} />}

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

import { useState } from 'react'
import { CheckCircle2, CircleX, Square, SquareCheck } from 'lucide-react'
import { chosenOnes, pickCount, toggleOne } from '../../lib/severalAnswers'

const WORDS = { 2: 'two', 3: 'three', 4: 'four' }

/** Options where more than one is right. Pressing a chosen one again takes it away. */
export default function ChooseSeveral({ question, value, onChange, showResult, result, locked }) {
    const [full, setFull] = useState(false)
    const chosen = chosenOnes(value)
    const pick = pickCount(question)
    const right = Array.isArray(result?.correctAnswer) ? result.correctAnswer : []

    function press(index) {
        const next = toggleOne(question, value, index)
        setFull(next === chosen.join(','))
        onChange(next)
    }

    return (
        <div>
            {!showResult && (
                <p role="status" className="mb-3 text-sm leading-6 text-dark-200">
                    {full ? `You already have ${WORDS[pick] || pick}. Press one of them again to take it away first.` : `Choose ${WORDS[pick] || pick} answers. You have chosen ${chosen.length}.`}
                </p>
            )}
            <div className="space-y-3" role="group" aria-label={`Answer options, choose ${WORDS[pick] || pick}`}>
                {(question.options || []).map((option, index) => {
                    const picked = chosen.includes(index)
                    const isRight = showResult && right.includes(option)
                    const Box = picked ? SquareCheck : Square
                    const look = isRight
                        ? 'border-accent-500 bg-accent-500/20 text-accent-200'
                        : showResult && picked
                            ? 'border-amber-500 bg-amber-500/20 text-amber-100'
                            : picked
                                ? 'border-primary-500 bg-primary-500/20 text-primary-200'
                                : 'border-dark-600 bg-dark-800 text-dark-200 hover:border-dark-500'
                    return (
                        <button
                            key={index}
                            type="button"
                            onClick={() => press(index)}
                            disabled={showResult || locked}
                            aria-pressed={picked}
                            data-answer-option=""
                            className={`w-full rounded-2xl border p-4 text-left transition-all ${look} ${locked && !showResult ? 'cursor-not-allowed opacity-60' : ''}`}
                        >
                            <span className="flex items-start gap-3">
                                <Box className="mt-1 h-5 w-5 flex-shrink-0" aria-hidden="true" />
                                <span className="min-w-0 flex-1 whitespace-pre-wrap break-words leading-7">{option}</span>
                                {showResult && (isRight || picked) && (
                                    <span className="flex flex-shrink-0 flex-wrap items-center justify-end gap-2">
                                        <span className={`badge ${isRight ? 'badge-success' : 'badge-warning'}`}>{isRight ? (picked ? 'You got this one' : 'Correct answer') : 'Your answer'}</span>
                                        {isRight ? <CheckCircle2 className="h-5 w-5" aria-hidden="true" /> : <CircleX className="h-5 w-5" aria-hidden="true" />}
                                    </span>
                                )}
                            </span>
                        </button>
                    )
                })}
            </div>
        </div>
    )
}

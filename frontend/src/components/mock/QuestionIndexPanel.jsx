import { CheckCircle2, CircleX, Flag } from 'lucide-react'

/** The numbered grid that shows every question in a mock and jumps to one. */
export default function QuestionIndexPanel({ questions, currentIndex, results, selectedAnswers, flagged = {}, onJump }) {
    const anyFlagged = questions.some(({ id }) => flagged[id])
    return (
        <div className="progress-panel">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-300">All questions</p>
            <div className="mt-5 grid grid-cols-4 gap-2 sm:grid-cols-6 xl:grid-cols-4">
                {questions.map((question, index) => {
                    const result = results[question.id]
                    const isCurrent = index === currentIndex
                    const hasSelection = selectedAnswers[question.id] !== undefined
                    const isFlagged = !result && !!flagged[question.id]
                    const statusLabel = result
                        ? result.isCorrect ? 'answered correctly' : 'answered incorrectly'
                        : hasSelection
                            ? 'answer chosen'
                            : 'not answered'

                    return (
                        <button
                            key={question.id}
                            type="button"
                            onClick={() => onJump(index)}
                            aria-current={isCurrent ? 'step' : undefined}
                            aria-label={`Jump to question ${index + 1}, ${statusLabel}${isFlagged ? ', marked to check' : ''}`}
                            className={`rounded-2xl border px-3 py-3 text-sm font-semibold transition-all ${isCurrent
                                ? 'border-primary-500 bg-primary-500/20 text-primary-200'
                                : result?.isCorrect
                                    ? 'border-accent-500/40 bg-accent-500/10 text-accent-200'
                                    : result
                                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-100'
                                        : hasSelection
                                            ? 'border-dark-500 bg-dark-800 text-dark-100'
                                            : 'border-dark-800/80 bg-dark-900/60 text-dark-300 hover:border-dark-600'
                                }`}
                        >
                            <span className="flex items-center justify-center gap-1">
                                <span>{index + 1}</span>
                                {result?.isCorrect && <CheckCircle2 className="h-3.5 w-3.5" />}
                                {result && !result.isCorrect && <CircleX className="h-3.5 w-3.5" />}
                                {isFlagged && <Flag className="h-3.5 w-3.5 text-amber-300" />}
                            </span>
                        </button>
                    )
                })}
            </div>

            <div className="mt-4 flex flex-wrap gap-2 text-xs text-dark-400">
                <span className="badge badge-primary">Current</span>
                <span className="badge badge-success">Correct</span>
                <span className="badge badge-warning">Incorrect</span>
                <span className="badge badge-neutral">Selected</span>
                {anyFlagged && <span className="badge badge-warning">To check</span>}
            </div>
        </div>
    )
}

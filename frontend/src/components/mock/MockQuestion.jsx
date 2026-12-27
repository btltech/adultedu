import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, CircleX } from 'lucide-react'
import QuestionPicture from '../QuestionPicture'
import QuestionReportButton from '../QuestionReportButton'
import ChooseSeveral from '../question-types/ChooseSeveral'
import TypedBox from '../question-types/TypedBox'
import { takesSeveral } from '../../lib/severalAnswers'
import { TYPED_PREFIX, typedProblem, typedText } from '../../lib/typedAnswers'

/** The answer is kept as it is typed, so nothing is lost when the time runs out. */
function TypedMockAnswer({ question, answer, onSelect, result, locked }) {
    const input = useRef(null)
    const text = typedText(answer)
    const problem = result ? '' : typedProblem(question.typed, text)
    const problemId = `typed-problem-${question.id}`
    return (
        <>
            <TypedBox
                question={question}
                value={text}
                onChange={(next) => onSelect(next.trim() ? `${TYPED_PREFIX}${next}` : null)}
                inputRef={input}
                disabled={locked}
                result={result}
                wrongClass="border-amber-500 bg-amber-500/20"
                describedBy={problem && problemId}
                enterKeyHint="next"
            />
            <p id={problemId} role="status" className={problem ? 'mt-3 text-sm leading-6 text-amber-100' : 'sr-only'}>{problem}</p>
        </>
    )
}

/** One question of a mock test. Its answer appears only once `showResult` is set. */
export default function MockQuestion({
    question,
    selectedIndex,
    onSelect,
    showResult,
    result,
    locked,
    showTopic = true,
    reportContext,
    children,
}) {
    return (
        <div className="progress-panel">
            <div className="mb-6">
                {(showTopic || children) && (
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                        {showTopic && <span className="badge badge-neutral">{question.topic?.title || 'Mixed topic'}</span>}
                        {children}
                    </div>
                )}
                <p className="whitespace-pre-wrap break-words text-xl leading-relaxed text-dark-100">{question.prompt}</p>
            </div>

            <QuestionPicture question={question} />

            {question.typed ? (
                <TypedMockAnswer question={question} answer={selectedIndex} onSelect={onSelect} result={showResult ? result : null} locked={locked} />
            ) : takesSeveral(question) ? (
                <ChooseSeveral question={question} value={selectedIndex} onChange={(next) => !showResult && !locked && onSelect(next || null)} showResult={showResult} result={result} locked={locked} />
            ) : <div className="space-y-3">
                {(question.options || []).map((option, index) => {
                    const isSelected = selectedIndex === index
                    const isCorrectSelection = showResult && result?.isCorrect && isSelected
                    const isWrongSelection = showResult && !result?.isCorrect && isSelected
                    const isActualCorrect = showResult && result?.correctAnswer === option

                    return (
                        <button
                            key={index}
                            type="button"
                            onClick={() => !showResult && !locked && onSelect(index)}
                            disabled={showResult || locked}
                            aria-pressed={isSelected}
                            data-answer-option=""
                            className={`w-full rounded-2xl border p-4 text-left transition-all ${isCorrectSelection
                                ? 'border-accent-500 bg-accent-500/20 text-accent-200'
                                : isWrongSelection
                                    ? 'border-amber-500 bg-amber-500/20 text-amber-100'
                                    : isActualCorrect
                                        ? 'border-accent-500 bg-accent-500/20 text-accent-200'
                                        : isSelected
                                            ? 'border-primary-500 bg-primary-500/20 text-primary-200'
                                            : 'border-dark-600 bg-dark-800 text-dark-200 hover:border-dark-500'
                                } ${locked && !showResult ? 'cursor-not-allowed opacity-60' : ''}`}
                        >
                            <span className="flex items-start gap-3">
                                <span className={`mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-sm font-medium ${isSelected || isActualCorrect ? 'bg-current/20' : 'bg-dark-700'}`}>
                                    {String.fromCharCode(65 + index)}
                                </span>
                                <span className="min-w-0 flex-1 whitespace-pre-wrap break-words leading-7">{option}</span>
                                <span className="flex flex-wrap items-center justify-end gap-2">
                                    {!showResult && isSelected && <span className="badge badge-primary">Selected</span>}
                                    {showResult && isWrongSelection && <span className="badge badge-warning">Your answer</span>}
                                    {showResult && isActualCorrect && <span className="badge badge-success">Correct answer</span>}
                                    {isCorrectSelection && <CheckCircle2 className="h-5 w-5 flex-shrink-0" />}
                                    {isWrongSelection && <CircleX className="h-5 w-5 flex-shrink-0" />}
                                </span>
                            </span>
                        </button>
                    )
                })}
            </div>}

            {showResult && (
                <div
                    role="status"
                    aria-live="polite"
                    className={`mt-6 rounded-2xl p-4 ${result?.isCorrect
                        ? 'border border-accent-500/30 bg-accent-500/10'
                        : 'border border-amber-500/30 bg-amber-500/10'
                        }`}
                >
                    <div className="mb-2 flex items-center gap-2">
                        {result?.isCorrect ? (
                            <>
                                <CheckCircle2 className="h-5 w-5 text-accent-400" />
                                <span className="font-medium text-accent-300">Correct</span>
                            </>
                        ) : (
                            <>
                                <CircleX className="h-5 w-5 text-amber-300" />
                                <span className="font-medium text-amber-200">{selectedIndex === null ? 'Not answered' : 'Incorrect'}</span>
                            </>
                        )}
                    </div>
                    {result?.note && <p className="mb-2 text-sm leading-7 text-dark-100">{result.note}</p>}
                    <p className="whitespace-pre-wrap text-sm leading-7 text-dark-300">{result?.explanation}</p>

                    {question.topic?.id && (
                        <Link to={`/topic/${question.topic.id}`} target="_blank" rel="noopener" className="btn-secondary mt-4 px-4 py-2 text-sm">
                            Review this topic (new tab)
                        </Link>
                    )}
                </div>
            )}

            <QuestionReportButton
                question={question}
                context={{ ...reportContext, topicId: question.topic?.id, selectedAnswerIndex: selectedIndex, answered: showResult }}
            />
        </div>
    )
}

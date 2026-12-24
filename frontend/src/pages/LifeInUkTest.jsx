import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    BookOpenCheck,
    CheckCircle2,
    CircleX,
    ClipboardCheck,
    RotateCcw,
    Timer,
    Trophy,
} from 'lucide-react'
import { api, getUserMessage } from '../lib/api'
import { enterShouldSubmit } from '../lib/keyboard'
import { createPracticeCounter } from '../lib/usage'
import QuestionReportButton from '../components/QuestionReportButton'

const TRACK_SLUG = 'life-in-the-uk-test'
const DEFAULT_LIMIT = 24
const EXAM_DURATION_SECONDS = 45 * 60
// Spoken once each. Reading out every second would drown the question.
const TIME_WARNINGS = [10, 5, 1]

const MODES = [
    { key: 'exam', title: 'Exam', text: '45 minutes. Answers are shown at the end.', icon: Timer },
    { key: 'practice', title: 'Practice', text: 'No time limit. See the answer after each question.', icon: BookOpenCheck },
]

function formatRemainingTime(totalSeconds) {
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    return `${minutes}:${String(seconds).padStart(2, '0')}`
}

function MockTestQuestion({
    question,
    selectedIndex,
    onSelect,
    showResult,
    result,
    locked,
}) {
    return (
        <div className="progress-panel">
            <div className="mb-6">
                <div className="mb-3 flex flex-wrap gap-2">
                    <span className="badge badge-neutral">{question.topic?.title || 'Mixed topic'}</span>
                </div>
                <p className="text-xl leading-relaxed text-dark-100">{question.prompt}</p>
            </div>

            <div className="space-y-3">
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
                                <span className="flex-1 leading-7">{option}</span>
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
            </div>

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
                    <p className="text-sm leading-7 text-dark-300">{result?.explanation}</p>

                    {question.topic?.id && (
                        <Link to={`/topic/${question.topic.id}`} target="_blank" rel="noopener" className="btn-secondary mt-4 px-4 py-2 text-sm">
                            Review this topic (new tab)
                        </Link>
                    )}
                </div>
            )}

            <QuestionReportButton
                question={question}
                context={{ surface: 'life-in-uk-mock-test', trackSlug: TRACK_SLUG, topicId: question.topic?.id, selectedAnswerIndex: selectedIndex, answered: showResult }}
            />
        </div>
    )
}

function QuestionIndexPanel({ questions, currentIndex, results, selectedAnswers, onJump }) {
    return (
        <div className="progress-panel">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-300">All questions</p>
            <div className="mt-5 grid grid-cols-4 gap-2 sm:grid-cols-6 xl:grid-cols-4">
                {questions.map((question, index) => {
                    const result = results[question.id]
                    const isCurrent = index === currentIndex
                    const hasSelection = selectedAnswers[question.id] !== undefined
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
                            aria-label={`Jump to question ${index + 1}, ${statusLabel}`}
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
            </div>
        </div>
    )
}

function StartScreen({ onStart, starting, error }) {
    const [mode, setMode] = useState('exam')

    return (
        <div className="py-8 sm:py-12">
            <div className="container-app max-w-3xl">
                <Breadcrumb />
                <section className="marketing-shell px-5 py-6 sm:px-8 sm:py-8">
                    <h1 className="text-2xl font-bold text-dark-50 sm:text-4xl">Free Life in the UK mock test</h1>
                    <p className="mt-3 text-dark-300">{DEFAULT_LIMIT} questions. Get {Math.ceil(DEFAULT_LIMIT * 0.75)} right to pass. No account needed.</p>

                    <fieldset className="mt-5">
                        <legend className="sr-only">Choose how to take the test</legend>
                        <div className="grid gap-3 sm:grid-cols-2">
                            {MODES.map(({ key, title, text, icon: Icon }) => (
                                <label
                                    key={key}
                                    className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 focus-within:ring-2 focus-within:ring-primary-300 ${mode === key ? 'border-primary-400 bg-primary-500/15' : 'border-dark-700 bg-dark-900/60 hover:border-dark-500'}`}
                                >
                                    <input type="radio" name="mode" value={key} checked={mode === key} onChange={() => setMode(key)} className="mt-1 h-4 w-4 accent-primary-500" />
                                    <span>
                                        <span className="flex items-center gap-2 font-semibold text-dark-50"><Icon className="h-4 w-4 text-accent-300" aria-hidden="true" />{title}</span>
                                        <span className="mt-1 block text-sm text-dark-300">{text}</span>
                                    </span>
                                </label>
                            ))}
                        </div>
                    </fieldset>

                    {error && (
                        <p role="alert" className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
                            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />{error}
                        </p>
                    )}

                    <button type="button" onClick={() => onStart(mode)} disabled={starting} className="btn-primary mt-5 w-full justify-center disabled:opacity-60 sm:w-auto sm:min-w-[220px]">
                        {starting ? 'Loading questions…' : 'Start the test'}
                        <ArrowRight className="h-4 w-4" />
                    </button>
                    <p className="mt-3 text-sm text-dark-400">In Exam mode the clock starts when you press Start.</p>
                </section>

                <p className="mt-6 text-sm leading-7 text-dark-400">
                    AdultEdu is independent and is not linked to GOV.UK or the official test provider. These are practice questions, not real test questions. Use the official handbook as your main study book.
                </p>
            </div>
        </div>
    )
}

function Breadcrumb() {
    return (
        <nav className="mb-4 text-sm" aria-label="Breadcrumb">
            <Link to="/tracks#pathway-finder" className="text-dark-400 hover:text-dark-200">Pathways</Link>
            <span className="mx-2 text-dark-600">/</span>
            <Link to="/track/life-in-the-uk-test" className="text-dark-400 hover:text-dark-200">Life in the UK</Link>
            <span className="mx-2 text-dark-600">/</span>
            <span className="text-dark-200">Mock test</span>
        </nav>
    )
}

export default function LifeInUkTest() {
    const [data, setData] = useState(null)
    const [mode, setMode] = useState('exam')
    const [starting, setStarting] = useState(false)
    const [error, setError] = useState(null)
    const [currentIndex, setCurrentIndex] = useState(0)
    const [results, setResults] = useState({})
    const [selectedAnswers, setSelectedAnswers] = useState({})
    const [remainingSeconds, setRemainingSeconds] = useState(EXAM_DURATION_SECONDS)
    const [timeExpired, setTimeExpired] = useState(false)
    const [finished, setFinished] = useState(false)
    const [marking, setMarking] = useState(false)
    const [confirmFinish, setConfirmFinish] = useState(false)
    const deadline = useRef(null)
    const summaryRef = useRef(null)
    const questionRef = useRef(null)
    const practiceCounter = useRef(null)

    const isExam = mode === 'exam'
    const questions = useMemo(() => data?.questions || [], [data])
    const currentQuestion = questions[currentIndex] || null
    const currentResult = currentQuestion ? results[currentQuestion.id] : null
    const currentSelection = currentQuestion ? selectedAnswers[currentQuestion.id] ?? null : null
    const chosenCount = questions.filter(({ id }) => selectedAnswers[id] !== undefined).length
    const doneCount = isExam ? chosenCount : Object.keys(results).length
    const correctCount = Object.values(results).filter((entry) => entry.isCorrect).length
    const passMark = data?.passMark ?? Math.ceil(DEFAULT_LIMIT * 0.75)
    const hasPassed = correctCount >= passMark
    const isLast = currentIndex === questions.length - 1
    // Time is up or Finish was pressed, but the marks have not arrived yet.
    const locked = timeExpired || marking

    const showQuestion = useCallback((index) => {
        setCurrentIndex(index)
        setConfirmFinish(false)
        window.requestAnimationFrame(() => {
            questionRef.current?.focus({ preventScroll: true })
            questionRef.current?.scrollIntoView?.({ block: 'start' })
        })
    }, [])

    const startTest = async (chosenMode) => {
        setStarting(true)
        setError(null)
        try {
            const response = await api(`/public/practice/tracks/${TRACK_SLUG}?limit=${DEFAULT_LIMIT}`)
            if (!response.questions?.length) throw new Error('No questions')
            practiceCounter.current = createPracticeCounter(TRACK_SLUG)
            deadline.current = Date.now() + (EXAM_DURATION_SECONDS * 1000)
            setMode(chosenMode)
            setResults({})
            setSelectedAnswers({})
            setRemainingSeconds(EXAM_DURATION_SECONDS)
            setTimeExpired(false)
            setFinished(false)
            setData(response)
            showQuestion(0)
        } catch (requestError) {
            setError(getUserMessage(requestError, "The mock test isn't available right now. Please try again shortly."))
        } finally {
            setStarting(false)
        }
    }

    const backToStart = () => {
        setData(null)
        setFinished(false)
        setTimeExpired(false)
        window.scrollTo(0, 0)
    }

    const finishTest = useCallback(async () => {
        setConfirmFinish(false)
        setMarking(true)
        try {
            const { results: marks } = await api(`/public/practice/tracks/${TRACK_SLUG}/mark`, {
                method: 'POST',
                body: {
                    answers: questions.map(({ id }) => ({
                        questionId: id,
                        answer: selectedAnswers[id] === undefined ? null : String(selectedAnswers[id]),
                    })),
                },
            })
            setResults(marks)
            setCurrentIndex(0)
            setFinished(true)
            practiceCounter.current?.(true)
        } catch {
            toast.error('Your answers are still here, but they could not be marked. Please try again.')
        } finally {
            setMarking(false)
        }
    }, [questions, selectedAnswers])

    // The clock runs from Start, and only in Exam mode.
    useEffect(() => {
        if (!data || !isExam || finished || timeExpired) return undefined
        const tick = () => {
            const next = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000))
            setRemainingSeconds(next)
            if (next === 0) setTimeExpired(true)
        }
        const interval = window.setInterval(tick, 1000)
        return () => window.clearInterval(interval)
    }, [data, isExam, finished, timeExpired])

    // Marks the test once when time runs out. A failure leaves a button to retry.
    const expiryHandled = useRef(false)
    useEffect(() => {
        if (!timeExpired) {
            expiryHandled.current = false
        } else if (!expiryHandled.current && !finished) {
            expiryHandled.current = true
            finishTest()
        }
    }, [timeExpired, finished, finishTest])

    useEffect(() => {
        if (!finished) return
        summaryRef.current?.focus({ preventScroll: true })
        summaryRef.current?.scrollIntoView?.({ block: 'start' })
    }, [finished])

    const topicBreakdown = useMemo(() => {
        const map = new Map()
        for (const question of questions) {
            const title = question.topic?.title || 'Mixed topic'
            const entry = map.get(title) || { id: question.topic?.id || null, title, total: 0, correct: 0 }
            entry.total += 1
            if (results[question.id]?.isCorrect) entry.correct += 1
            map.set(title, entry)
        }
        return [...map.values()].sort((left, right) => (left.correct / left.total) - (right.correct / right.total))
    }, [questions, results])

    const handleSelectAnswer = useCallback((index) => {
        if (!currentQuestion || currentResult || locked || finished) return
        setSelectedAnswers((previous) => ({ ...previous, [currentQuestion.id]: index }))
        if (isExam) practiceCounter.current?.(false)
    }, [currentQuestion, currentResult, locked, finished, isExam])

    const checkAnswer = async () => {
        if (!currentQuestion || currentResult || currentSelection === null || marking) return
        setMarking(true)
        try {
            const result = await api(`/public/practice/tracks/${TRACK_SLUG}/submit`, {
                method: 'POST',
                body: { questionId: currentQuestion.id, answer: String(currentSelection) },
            })
            setResults((previous) => ({ ...previous, [currentQuestion.id]: result }))
            practiceCounter.current?.(questions.every(({ id }) => id === currentQuestion.id || results[id]))
        } catch {
            toast.error('Failed to submit answer. Please try again.')
        } finally {
            setMarking(false)
        }
    }

    const firstOpen = questions.findIndex(({ id }) => (isExam ? selectedAnswers[id] === undefined : !results[id]))
    const askToFinish = () => (firstOpen >= 0 ? setConfirmFinish(true) : finishTest())

    let primary
    if (finished) {
        primary = isLast
            ? { label: 'See your result', run: () => summaryRef.current?.scrollIntoView?.({ block: 'start' }) }
            : { label: 'Next question', run: () => showQuestion(currentIndex + 1) }
    } else if (isExam) {
        if (timeExpired || marking) primary = { label: marking ? 'Marking…' : 'Mark my test', run: finishTest, disabled: marking }
        else primary = isLast ? { label: 'Finish test', run: askToFinish } : { label: 'Next question', run: () => showQuestion(currentIndex + 1) }
    } else if (!currentResult) {
        primary = { label: 'Check answer', run: checkAnswer, disabled: currentSelection === null || marking }
    } else if (firstOpen < 0) {
        primary = { label: 'See your result', run: () => { setCurrentIndex(0); setFinished(true) } }
    } else {
        primary = { label: 'Next question', run: () => showQuestion(isLast ? firstOpen : currentIndex + 1) }
    }

    useEffect(() => {
        if (!data) return undefined
        const handleKeyDown = (event) => {
            if (event.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)) return
            if (event.altKey || event.ctrlKey || event.metaKey) return

            if (['1', '2', '3', '4'].includes(event.key)) {
                const index = Number.parseInt(event.key, 10) - 1
                if (index < (currentQuestion?.options?.length || 0)) handleSelectAnswer(index)
            } else if (event.key === 'Enter' && !event.repeat && !primary.disabled && enterShouldSubmit(event)) {
                event.preventDefault()
                primary.run()
            } else if (event.key === 'ArrowRight' && !isLast) {
                showQuestion(currentIndex + 1)
            } else if (event.key === 'ArrowLeft' && currentIndex > 0) {
                showQuestion(currentIndex - 1)
            }
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    })

    if (!data) return <StartScreen onStart={startTest} starting={starting} error={error} />

    const minutesLeft = Math.ceil(remainingSeconds / 60)
    const warning = TIME_WARNINGS.find((minutes) => remainingSeconds <= minutes * 60 && remainingSeconds > minutes * 60 - 30)
    const unanswered = questions.length - chosenCount

    return (
        <div className="py-6 pb-52 sm:py-10 sm:pb-40">
            <div className="container-app max-w-6xl">
                <Breadcrumb />
                <h1 className="sr-only">Life in the UK mock test</h1>
                <p className="sr-only" role="status">
                    {isExam && !finished && (timeExpired ? 'Time is up.' : warning ? `${warning} minute${warning === 1 ? '' : 's'} left.` : '')}
                </p>

                {finished && (
                    <section ref={summaryRef} tabIndex={-1} aria-label="Your result" className="mb-8 grid scroll-mt-4 gap-6 focus:outline-none xl:grid-cols-[minmax(0,1.15fr)_minmax(260px,0.85fr)]">
                        <div className="progress-panel">
                            <div className="flex items-start gap-4">
                                <div className={`flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl ${hasPassed ? 'bg-accent-500/15 text-accent-300' : 'bg-amber-500/15 text-amber-300'}`}>
                                    {hasPassed ? <Trophy className="h-7 w-7" /> : <ClipboardCheck className="h-7 w-7" />}
                                </div>
                                <div>
                                    <h2 className="text-2xl font-semibold text-dark-50">{hasPassed ? 'You passed this practice test' : 'Not a pass yet'}</h2>
                                    <p className="mt-2 text-lg text-dark-100">{correctCount} out of {questions.length} right. You need {passMark}.</p>
                                    {isExam && unanswered > 0 && (
                                        <p className="mt-2 text-sm text-dark-300">
                                            {timeExpired ? 'Time ran out. ' : ''}{unanswered} {unanswered === 1 ? 'question was' : 'questions were'} not answered.
                                        </p>
                                    )}
                                    <p className="mt-2 text-sm text-dark-300">Look through the questions below to see every answer and why it is right.</p>
                                    <button type="button" onClick={backToStart} className="btn-primary mt-4">
                                        Take another test
                                        <RotateCcw className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="progress-panel">
                            <h3 className="font-semibold text-dark-50">Topics to revise first</h3>
                            <ul className="mt-3 space-y-3">
                                {topicBreakdown.map((topic) => (
                                    <li key={topic.title} className="flex items-center justify-between gap-3 text-sm">
                                        {topic.id
                                            ? <Link to={`/topic/${topic.id}`} target="_blank" rel="noopener" className="font-medium text-primary-300 underline-offset-4 hover:underline">{topic.title}<span className="sr-only"> (new tab)</span></Link>
                                            : <span className="text-dark-100">{topic.title}</span>}
                                        <span className="flex-shrink-0 tabular-nums text-dark-300">{topic.correct} of {topic.total}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </section>
                )}

                <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(260px,0.85fr)]">
                    <div ref={questionRef} tabIndex={-1} role="group" aria-label={`Question ${currentIndex + 1} of ${questions.length}`} className="scroll-mt-4 focus:outline-none">
                        <MockTestQuestion
                            key={currentQuestion.id}
                            question={currentQuestion}
                            selectedIndex={currentSelection}
                            onSelect={handleSelectAnswer}
                            showResult={!!currentResult}
                            result={currentResult}
                            locked={locked}
                        />
                        <p className="mt-4 hidden text-sm text-dark-400 md:block">Keyboard: 1 to 4 chooses an answer, Enter continues, and the arrow keys change question.</p>
                    </div>

                    <aside className="space-y-4">
                        <QuestionIndexPanel
                            questions={questions}
                            currentIndex={currentIndex}
                            results={results}
                            selectedAnswers={selectedAnswers}
                            onJump={showQuestion}
                        />
                        {!finished && !timeExpired && (isExam || doneCount > 0) && (
                            <button type="button" onClick={isExam ? askToFinish : backToStart} disabled={marking} className="btn-ghost w-full justify-center">
                                {isExam ? 'Finish test now' : 'Start again'}
                            </button>
                        )}
                    </aside>
                </div>
            </div>

            <div className="pointer-events-none fixed inset-x-0 bottom-20 z-30 px-3 md:bottom-4">
                <div className="container-app max-w-6xl px-0">
                    <div className="pointer-events-auto rounded-2xl border border-dark-700/80 bg-dark-950/95 p-3 shadow-2xl backdrop-blur-md">
                        {confirmFinish && (
                            <div role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-100">
                                <span>{unanswered} {unanswered === 1 ? 'question has' : 'questions have'} no answer yet.</span>
                                <span className="flex gap-2">
                                    <button type="button" onClick={() => showQuestion(firstOpen)} className="btn-secondary px-3 py-2 text-sm">Go to it</button>
                                    <button type="button" onClick={finishTest} className="btn-secondary px-3 py-2 text-sm">Finish anyway</button>
                                </span>
                            </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0 text-sm">
                                <p className="font-medium text-dark-100"><span className="hidden sm:inline">Question </span>{currentIndex + 1} of {questions.length}</p>
                                {isExam && !finished && (
                                    <p role="timer" className={`flex items-center gap-1 tabular-nums ${remainingSeconds <= 300 ? 'text-amber-300' : 'text-dark-300'}`}>
                                        <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                                        <span className="sr-only">{minutesLeft} minutes left</span>
                                        <span aria-hidden="true">{formatRemainingTime(remainingSeconds)}</span>
                                    </p>
                                )}
                                {(!isExam || finished) && <p className="text-dark-300">{correctCount} right</p>}
                            </div>
                            <div className="flex items-center gap-2">
                                <button type="button" onClick={() => showQuestion(currentIndex - 1)} disabled={currentIndex === 0} aria-label="Previous question" className="btn-secondary justify-center px-3 disabled:opacity-50">
                                    <ArrowLeft className="h-4 w-4" />
                                    <span className="hidden sm:inline">Previous</span>
                                </button>
                                <button type="button" onClick={primary.run} disabled={primary.disabled} className="btn-primary justify-center whitespace-nowrap px-4 disabled:cursor-not-allowed disabled:opacity-50 sm:min-w-[190px]">
                                    {primary.label}
                                    <ArrowRight className="h-4 w-4" />
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

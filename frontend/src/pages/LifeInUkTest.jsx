import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    BookOpenCheck,
    ClipboardCheck,
    RotateCcw,
    Timer,
    Trophy,
} from 'lucide-react'
import { api, getUserMessage } from '../lib/api'
import { enterShouldSubmit } from '../lib/keyboard'
import { isAnswered, takesSeveral, toggleOne } from '../lib/severalAnswers'
import { formatRemainingTime } from '../lib/mockExams'
import { useHoldRefresh } from '../lib/pageRefresh'
import { createPracticeCounter } from '../lib/usage'
import MockQuestion from '../components/mock/MockQuestion'
import QuestionIndexPanel from '../components/mock/QuestionIndexPanel'

const TRACK_SLUG = 'life-in-the-uk-test'
const DEFAULT_LIMIT = 24
const EXAM_DURATION_SECONDS = 45 * 60
// Spoken once each. Reading out every second would drown the question.
const TIME_WARNINGS = [10, 5, 1]

const MODES = [
    { key: 'exam', title: 'Exam', text: '45 minutes. Answers are shown at the end.', icon: Timer },
    { key: 'practice', title: 'Practice', text: 'No time limit. See the answer after each question.', icon: BookOpenCheck },
]

function StartScreen({ onStart, starting, error }) {
    const [mode, setMode] = useState('exam')

    return (
        <div className="py-8 sm:py-12">
            <div className="container-app max-w-3xl">
                <Breadcrumb />
                <section className="marketing-shell px-5 py-6 sm:px-8 sm:py-8">
                    <h1 className="text-2xl font-bold text-dark-50 sm:text-4xl">Free Life in the UK mock test</h1>
                    <p className="mt-3 text-dark-300">{DEFAULT_LIMIT} questions. Get {Math.ceil(DEFAULT_LIMIT * 0.75)} right to pass. When a question has two right answers, you need both. No account needed.</p>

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
            <Link to="/tracks#pathway-finder" className="text-dark-400 hover:text-dark-200">Courses</Link>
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
    useHoldRefresh(!!data)

    const isExam = mode === 'exam'
    const questions = useMemo(() => data?.questions || [], [data])
    const currentQuestion = questions[currentIndex] || null
    const currentResult = currentQuestion ? results[currentQuestion.id] : null
    const currentSelection = currentQuestion ? selectedAnswers[currentQuestion.id] ?? null : null
    // One of two answers chosen is not a full answer yet.
    const answered = useMemo(() => Object.fromEntries(questions.filter((question) => isAnswered(question, selectedAnswers[question.id])).map(({ id }) => [id, selectedAnswers[id]])), [questions, selectedAnswers])
    const chosenCount = Object.keys(answered).length
    const doneCount = isExam ? chosenCount : Object.keys(results).length
    const correctCount = Object.values(results).filter((entry) => entry.isCorrect).length
    // A question withdrawn during the test has no mark, so it does not count.
    const marked = useMemo(() => (finished ? questions.filter(({ id }) => results[id]) : questions), [finished, questions, results])
    const withdrawn = questions.length - marked.length
    const fullPassMark = data?.passMark ?? Math.ceil(DEFAULT_LIMIT * 0.75)
    const passMark = withdrawn ? Math.ceil((fullPassMark * marked.length) / questions.length) : fullPassMark
    const hasPassed = marked.length > 0 && correctCount >= passMark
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
        for (const question of marked) {
            const title = question.topic?.title || 'Mixed topic'
            const entry = map.get(title) || { id: question.topic?.id || null, title, total: 0, correct: 0 }
            entry.total += 1
            if (results[question.id]?.isCorrect) entry.correct += 1
            map.set(title, entry)
        }
        return [...map.values()].sort((left, right) => (left.correct / left.total) - (right.correct / right.total))
    }, [marked, results])

    const handleSelectAnswer = useCallback((index) => {
        if (!currentQuestion || currentResult || locked || finished) return
        setSelectedAnswers((previous) => {
            const next = { ...previous, [currentQuestion.id]: index }
            if (index === null) delete next[currentQuestion.id]
            return next
        })
        if (isExam) practiceCounter.current?.(false)
    }, [currentQuestion, currentResult, locked, finished, isExam])

    const checkAnswer = async () => {
        if (!currentQuestion || currentResult || !isAnswered(currentQuestion, currentSelection) || marking) return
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

    const firstOpen = questions.findIndex(({ id }) => (isExam ? answered[id] === undefined : !results[id]))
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
        primary = { label: 'Check answer', run: checkAnswer, disabled: !isAnswered(currentQuestion, currentSelection) || marking }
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
                if (index < (currentQuestion?.options?.length || 0)) handleSelectAnswer(takesSeveral(currentQuestion) ? toggleOne(currentQuestion, currentSelection, index) || null : index)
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
    const unanswered = marked.filter(({ id }) => answered[id] === undefined).length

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
                                    <p className="mt-2 text-lg text-dark-100">{correctCount} out of {marked.length} right. You need {passMark}.</p>
                                    {withdrawn > 0 && <p className="mt-2 text-sm text-dark-300">{withdrawn} {withdrawn === 1 ? 'question was' : 'questions were'} withdrawn during the test, so {withdrawn === 1 ? 'it does' : 'they do'} not count.</p>}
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
                        <MockQuestion
                            key={currentQuestion.id}
                            question={currentQuestion}
                            selectedIndex={currentSelection}
                            onSelect={handleSelectAnswer}
                            showResult={!!currentResult}
                            result={currentResult}
                            locked={locked}
                            reportContext={{ surface: 'life-in-uk-mock-test', trackSlug: TRACK_SLUG }}
                        >
                            {finished && !currentResult && <span className="text-sm text-dark-300">This question has been withdrawn, so it does not count.</span>}
                        </MockQuestion>
                        <p className="mt-4 hidden text-sm text-dark-400 md:block">Keyboard: 1 to 4 chooses an answer, Enter continues, and the arrow keys change question.</p>
                    </div>

                    <aside className="space-y-4">
                        <QuestionIndexPanel
                            questions={questions}
                            currentIndex={currentIndex}
                            results={results}
                            selectedAnswers={answered}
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

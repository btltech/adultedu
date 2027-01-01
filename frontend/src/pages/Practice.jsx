import { useCallback, useState, useEffect, useRef } from 'react'
import { useParams, Link, useSearchParams } from 'react-router-dom'
import { levelName, savedLevel, saveLevel } from '../lib/levels'
import toast from 'react-hot-toast'
import { AlertTriangle, ArrowLeft, ArrowRight, BookOpenCheck, CheckCircle2, CircleX, ClipboardCheck, PlayCircle, RotateCcw } from 'lucide-react'
import { api } from '../lib/api'
import { enterShouldSubmit } from '../lib/keyboard'
import { useHoldRefresh } from '../lib/pageRefresh'
import { createPracticeCounter } from '../lib/usage'
import OrderingQuestion from '../components/question-types/OrderingQuestion'
import SliderQuestion from '../components/question-types/SliderQuestion'
import MultiStepQuestion from '../components/question-types/MultiStepQuestion'
import ImageLabelQuestion from '../components/question-types/ImageLabelQuestion'
import TypedAnswer from '../components/question-types/TypedAnswer'
import ChooseSeveral from '../components/question-types/ChooseSeveral'
import { isAnswered, takesSeveral, toggleOne } from '../lib/severalAnswers'
import { isTypedAnswer, TYPED_PREFIX } from '../lib/typedAnswers'
import XPAnimation from '../components/gamification/XPAnimation'
import HintButton from '../components/hints/HintButton'
import QuestionReportButton from '../components/QuestionReportButton'
import { useAuth } from '../context/AuthContext'
import { localLearnerProgressStore, syncLocalProgressToCloud } from '../lib/learnerProgress'
import QuestionPicture from '../components/QuestionPicture'

/** What the card shows first: nothing, or the answer already given. */
function startingAnswer(submittedAnswer, isMultiChoice, options) {
    if (submittedAnswer === undefined || submittedAnswer === null) return { selected: null, text: '' }
    if (!isMultiChoice) return { selected: null, text: String(submittedAnswer) }

    const index = Number(submittedAnswer)
    if (Number.isInteger(index) && index >= 0 && index < options.length) return { selected: index, text: '' }

    const wanted = String(submittedAnswer).trim().toLowerCase()
    const match = options.findIndex((option) => String(option).trim().toLowerCase() === wanted)
    return { selected: match >= 0 ? match : null, text: '' }
}

function QuestionCard({ question, onAnswer, showResult, result, submittedAnswer }) {
    const options = question.options || []
    // A typed question starts with an empty box. Its choices are there for
    // anyone who is stuck, and for an answer that was picked before it was typed.
    const answeredByTyping = isTypedAnswer(submittedAnswer)
    const [showChoices, setShowChoices] = useState(() => submittedAnswer !== undefined && submittedAnswer !== null && !answeredByTyping)
    const isTyped = !!question.typed && !(showChoices && options.length > 0)
    const isMultiChoice = !isTyped && (
        question.type === 'mcq' ||
        question.type === 'true_false' ||
        (question.type === 'scenario' && options.length > 0) ||
        (question.type === 'multi_step' && options.length > 0)
    )

    const isSeveral = !isTyped && takesSeveral(question)

    // The page makes a new card for each question and each retry, so this is
    // only needed once. Setting it later could wipe an answer just given.
    const [starting] = useState(() => startingAnswer(submittedAnswer, isMultiChoice, options))
    const [selected, setSelected] = useState(starting.selected)
    const [textAnswer, setTextAnswer] = useState(starting.text)

    const canSubmit = isMultiChoice ? selected !== null : isSeveral ? isAnswered(question, textAnswer) : !!textAnswer.trim()

    const handleSubmit = () => {
        if (isMultiChoice && selected !== null) {
            onAnswer(String(selected))
        } else if (!isMultiChoice && canSubmit) {
            onAnswer(textAnswer.trim())
        }
    }

    useEffect(() => {
        if (showResult || isTyped) return

        const handleKeyDown = (event) => {
            if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') return

            if (isMultiChoice && ['1', '2', '3', '4'].includes(event.key)) {
                const index = parseInt(event.key, 10) - 1
                if (index < options.length) {
                    setSelected(index)
                }
            }

            if (isSeveral && ['1', '2', '3', '4', '5'].includes(event.key) && Number(event.key) <= options.length) {
                setTextAnswer(toggleOne(question, textAnswer, Number(event.key) - 1))
            }

            if (event.key === 'Enter' && enterShouldSubmit(event)) {
                event.preventDefault()
                if (isMultiChoice && selected !== null) {
                    onAnswer(String(selected))
                } else if (!isMultiChoice && canSubmit) {
                    onAnswer(textAnswer.trim())
                }
            }
        }

        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [showResult, isTyped, isMultiChoice, isSeveral, canSubmit, question, options, selected, textAnswer, onAnswer])

    return (
        <div className="progress-panel">
            <div className="mb-6">
                <span className="badge badge-neutral mb-3">
                    {isTyped ? 'Type the answer' : isSeveral ? 'More than one answer' : isMultiChoice ? 'Choose one answer' : 'Write your answer'} · {levelName(question.ukLevel) || 'Level 1'}
                </span>
                <p className="text-xl leading-relaxed text-dark-100 whitespace-pre-wrap break-words">{question.prompt}</p>
            </div>

            <QuestionPicture question={question} />

            {isTyped ? (
                <TypedAnswer
                    question={question}
                    onAnswer={onAnswer}
                    onShowChoices={options.length > 0 ? () => setShowChoices(true) : undefined}
                    showResult={showResult}
                    result={result}
                    startingText={submittedAnswer === undefined || submittedAnswer === null ? '' : String(submittedAnswer).replace(TYPED_PREFIX, '')}
                />
            ) : isSeveral ? (
                <div className="mb-6">
                    <ChooseSeveral question={question} value={textAnswer} onChange={setTextAnswer} showResult={showResult} result={result} />
                </div>
            ) : isMultiChoice ? (
                <div className="mb-6 space-y-3" role="group" aria-label="Answer options">
                    {options.map((option, index) => {
                        const isSelected = selected === index
                        const isCorrect = showResult && result?.isCorrect && isSelected
                        const isWrong = showResult && !result?.isCorrect && isSelected
                        const isActualCorrect = showResult && (
                            result?.correctAnswer === option ||
                            result?.correctAnswer === index
                        )

                        return (
                            <button
                                key={index}
                                type="button"
                                onClick={() => !showResult && setSelected(index)}
                                disabled={showResult}
                                aria-pressed={isSelected}
                                data-answer-option=""
                                className={`w-full rounded-2xl border p-4 text-left transition-all ${isCorrect
                                    ? 'border-accent-500 bg-accent-500/20 text-accent-300'
                                    : isWrong
                                        ? 'border-red-500 bg-red-500/20 text-red-300'
                                        : isActualCorrect
                                            ? 'border-accent-500 bg-accent-500/20 text-accent-300'
                                            : isSelected
                                                ? 'border-primary-500 bg-primary-500/20 text-primary-300'
                                                : 'border-dark-600 bg-dark-800 text-dark-200 hover:border-dark-500'
                                    }`}
                            >
                                <span className="flex items-center gap-3">
                                    <span className={`flex h-8 w-8 items-center justify-center rounded-lg text-sm font-medium ${isSelected || isActualCorrect ? 'bg-current/20' : 'bg-dark-700'}`}>
                                        {String.fromCharCode(65 + index)}
                                    </span>
                                    <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">{option}</span>
                                    {!showResult && (
                                        <span className="hidden rounded bg-dark-700 px-2 py-1 text-xs text-dark-500 sm:inline">
                                            {index + 1}
                                        </span>
                                    )}
                                    {!showResult && isSelected && (
                                        <span className="rounded bg-primary-500/20 px-2 py-1 text-xs text-primary-200">
                                            Selected
                                        </span>
                                    )}
                                    {isActualCorrect && !isCorrect && (
                                        <span className="rounded bg-accent-500/20 px-2 py-1 text-xs text-accent-100">
                                            Correct answer
                                        </span>
                                    )}
                                    {isWrong && (
                                        <span className="rounded bg-amber-500/20 px-2 py-1 text-xs text-amber-100">
                                            Your answer
                                        </span>
                                    )}
                                    {isCorrect && (
                                        <span className="rounded bg-accent-500/20 px-2 py-1 text-xs text-accent-100">
                                            Correct
                                        </span>
                                    )}
                                    {isCorrect && <CheckCircle2 className="h-5 w-5" />}
                                    {isWrong && <CircleX className="h-5 w-5" />}
                                </span>
                            </button>
                        )
                    })}
                </div>
            ) : (
                <div className="mb-6">
                    <label htmlFor={`practice-answer-${question.id || 'current'}`} className="sr-only">Your answer</label>
                    <input
                        id={`practice-answer-${question.id || 'current'}`}
                        type="text"
                        value={textAnswer}
                        onChange={(event) => setTextAnswer(event.target.value)}
                        disabled={showResult}
                        className="input"
                        placeholder="Type your answer..."
                    />
                </div>
            )}

            {showResult ? (
                <div className={`rounded-2xl p-4 ${result?.isCorrect
                    ? 'border border-accent-500/30 bg-accent-500/10'
                    : 'border border-amber-500/30 bg-amber-500/10'
                    }`} role="status" aria-live="polite">
                    <div className="mb-2 flex items-center gap-2">
                        {result?.isCorrect ? (
                            <>
                                <CheckCircle2 className="h-5 w-5 text-accent-400" />
                                <span className="font-medium text-accent-400">Correct</span>
                            </>
                        ) : (
                            <>
                                <CircleX className="h-5 w-5 text-amber-400" />
                                <span className="font-medium text-amber-400">Not quite yet</span>
                            </>
                        )}
                    </div>
                    <p className="text-sm text-dark-300">{result?.explanation}</p>
                </div>
            ) : (
                <>
                    {!isTyped && <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={!canSubmit}
                        className="btn-primary w-full justify-center disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Check Answer
                        <span className="ml-2 hidden text-xs opacity-70 sm:inline">↵</span>
                    </button>}

                    <div className={`mt-4 hidden items-center justify-center gap-4 text-xs text-dark-500 ${isTyped ? '' : 'sm:flex'}`}>
                        <span>Press <kbd className="rounded bg-dark-700 px-1.5 py-0.5">1-4</kbd> to select</span>
                        <span>Press <kbd className="rounded bg-dark-700 px-1.5 py-0.5">Enter</kbd> to submit</span>
                        <span><kbd className="rounded bg-dark-700 px-1.5 py-0.5">←</kbd> <kbd className="rounded bg-dark-700 px-1.5 py-0.5">→</kbd> to navigate</span>
                    </div>

                    <HintButton
                        hints={question.hints || []}
                        onHintUsed={(count) => console.log(`Hint ${count} revealed`)}
                    />
                </>
            )}
        </div>
    )
}

function QuestionRenderer({ question, onAnswer, showResult, result, submittedAnswer }) {
    let renderer
    switch (question.type) {
        case 'ordering':
            renderer = <OrderingQuestion question={question} onAnswer={onAnswer} showResult={showResult} result={result} />
            break
        case 'slider':
            renderer = <SliderQuestion question={question} onAnswer={onAnswer} showResult={showResult} result={result} />
            break
        case 'multi_step':
            try {
                if (question.assets) {
                    const assets = typeof question.assets === 'string' ? JSON.parse(question.assets) : question.assets
                    if (Array.isArray(assets?.steps) && assets.steps.length > 0) {
                        renderer = <MultiStepQuestion question={question} onAnswer={onAnswer} showResult={showResult} result={result} />
                    }
                }
            } catch {
                // Fall back to the standard card for malformed assets.
            }
            if (!renderer) renderer = <QuestionCard question={question} onAnswer={onAnswer} showResult={showResult} result={result} submittedAnswer={submittedAnswer} />
            break
        case 'image_label':
            renderer = <ImageLabelQuestion question={question} onAnswer={onAnswer} showResult={showResult} result={result} />
            break
        case 'mcq':
        case 'true_false':
        default:
            renderer = <QuestionCard question={question} onAnswer={onAnswer} showResult={showResult} result={result} submittedAnswer={submittedAnswer} />
            break
    }

    return <>
        {renderer}
        <QuestionReportButton
            question={question}
            context={{ surface: 'practice', topicId: question.topic?.id, answered: showResult }}
        />
    </>
}

const SET_SIZE = 10

/** Guests work through a topic in fixed sets, so a refresh brings back the same one. */
async function loadGuestSet(topicId, level) {
    const latest = new Map()
    const attempts = await localLearnerProgressStore.getQuizAttempts(topicId)
    attempts.forEach((attempt) => {
        const earlier = latest.get(attempt.questionId)
        if (!earlier || String(attempt.completedAt || attempt.updatedAt || '') >= String(earlier.completedAt || earlier.updatedAt || '')) {
            latest.set(attempt.questionId, attempt)
        }
    })

    const fetchSet = (set) => api(`/practice/${topicId}?limit=${SET_SIZE}&set=${set}${level}`)
    let set = Math.floor(latest.size / SET_SIZE)
    let response = await fetchSet(set)

    // Answers to questions that have since been replaced must not count, or new
    // questions would be skipped. Go to the first set that has one unanswered.
    if (response.order?.length) {
        const unanswered = response.order.findIndex((id) => !latest.has(id))
        const wanted = Math.floor(Math.max(0, unanswered) / SET_SIZE)
        if (wanted !== set) response = await fetchSet(wanted)
        return { response, set: wanted, restored: unanswered < 0 ? new Map() : latest }
    }
    const isDone = () => response.questions.length > 0 && response.questions.every(({ id }) => latest.has(id))
    if (isDone() && set + 1 < response.setCount) response = await fetchSet(++set)

    // Everything has been answered once, so start again with a clean first set.
    if (set >= (response.setCount || 1) || isDone()) {
        return { response: set === 0 ? response : await fetchSet(0), set: 0, restored: new Map() }
    }
    return { response, set, restored: latest }
}

function getPracticeQuestionStatus(questionId, results) {
    const result = results[questionId]
    if (!result) return 'pending'
    return result.isCorrect ? 'correct' : 'incorrect'
}

export default function Practice() {
    const { topicId } = useParams()
    const { isAuthenticated, loading: authLoading } = useAuth()
    useHoldRefresh()

    const [searchParams, setSearchParams] = useSearchParams()
    const wantedLevel = searchParams.get('level') ?? savedLevel()
    const levelQuery = /^[EL]\d$/.test(wantedLevel) ? `&level=${wantedLevel}` : ''

    const [data, setData] = useState(null)
    const [loading, setLoading] = useState(true)
    const [currentIndex, setCurrentIndex] = useState(0)
    const [results, setResults] = useState({})
    const [submittedAnswers, setSubmittedAnswers] = useState({})
    const [error, setError] = useState(null)
    const [showXPAnimation, setShowXPAnimation] = useState(false)
    const [lastXPResult, setLastXPResult] = useState(null)
    const [setNumber, setSetNumber] = useState(0)
    const [loadingNext, setLoadingNext] = useState(false)
    // A new round gives each question a clean card, so an old choice never lingers.
    const [attemptRound, setAttemptRound] = useState(0)
    const practiceCounter = useRef(null)
    const questionRef = useRef(null)

    const showSet = useCallback((response, set, restored = new Map()) => {
        const restoredResults = {}
        const restoredAnswers = {}
        response.questions.forEach(({ id }) => {
            const attempt = restored.get(id)
            if (!attempt) return
            restoredResults[id] = {
                attemptId: attempt.id,
                isCorrect: attempt.isCorrect,
                correctAnswer: attempt.correctAnswer,
                explanation: attempt.explanation,
            }
            restoredAnswers[id] = attempt.answer
        })
        setData(response)
        setSetNumber(set)
        setAttemptRound((round) => round + 1)
        setResults(restoredResults)
        setSubmittedAnswers(restoredAnswers)
        setCurrentIndex(Math.max(0, response.questions.findIndex(({ id }) => !restoredResults[id])))
        practiceCounter.current = createPracticeCounter(response.track.slug)
    }, [])

    useEffect(() => {
        // Guests and members get different sets, so wait to know which this is.
        if (authLoading) return undefined
        let cancelled = false
        async function fetchPractice() {
            setLoading(true)
            setError(null)
            try {
                // The server chooses for members, and brings back what they got
                // wrong. Those must open unanswered, or nobody could try again.
                const next = isAuthenticated
                    ? { response: await api(`/practice/${topicId}?limit=${SET_SIZE}${levelQuery}`), set: 0 }
                    : await loadGuestSet(topicId, levelQuery)
                if (!cancelled) showSet(next.response, next.set, next.restored)
            } catch (err) {
                if (cancelled) return
                toast.error(err.message || 'Failed to load questions')
                setError(err.message || 'Failed to load questions')
            } finally {
                if (!cancelled) setLoading(false)
            }
        }
        fetchPractice()
        return () => { cancelled = true }
    }, [topicId, levelQuery, authLoading, isAuthenticated, showSet])

    const chooseLevel = (level) => {
        saveLevel(level)
        setSearchParams({ level }, { replace: true })
    }

    const goToQuestions = () => {
        window.requestAnimationFrame(() => {
            questionRef.current?.focus({ preventScroll: true })
            questionRef.current?.scrollIntoView?.({ block: 'start' })
        })
    }

    const handleNextSet = async () => {
        if (loadingNext) return
        setLoadingNext(true)
        try {
            const set = isAuthenticated ? 0 : (setNumber + 1) % (data.setCount || 1)
            showSet(await api(`/practice/${topicId}?limit=${SET_SIZE}${isAuthenticated ? '' : `&set=${set}`}${levelQuery}`), set)
            goToQuestions()
        } catch (err) {
            toast.error(err.message || 'Failed to load questions')
        } finally {
            setLoadingNext(false)
        }
    }

    const handleRetryMissed = () => {
        const missed = data.questions.filter(({ id }) => results[id] && !results[id].isCorrect).map(({ id }) => id)
        const withoutMissed = (entries) => Object.fromEntries(Object.entries(entries).filter(([id]) => !missed.includes(id)))
        setAttemptRound((round) => round + 1)
        setResults(withoutMissed)
        setSubmittedAnswers(withoutMissed)
        setCurrentIndex(data.questions.findIndex(({ id }) => id === missed[0]))
        goToQuestions()
    }

    const handleAnswer = async (answer, working) => {
        if (!data?.questions[currentIndex]) return

        const question = data.questions[currentIndex]
        const attemptId = `attempt_${globalThis.crypto?.randomUUID?.() || `${Date.now()}_${Math.random().toString(36).slice(2)}`}`

        try {
            const result = await api('/practice/submit', {
                method: 'POST',
                body: { questionId: question.id, answer, attemptId, ...(working && { working }) },
            })
            // Not counted: the card shows the hint and keeps the box open.
            if (result.retry) return result.message

            await localLearnerProgressStore.saveQuizAttempt({
                id: result.attemptId || attemptId,
                quizId: topicId,
                questionId: question.id,
                topicId,
                topicTitle: data.topic.title,
                trackId: data.track.id,
                trackSlug: data.track.slug,
                trackTitle: data.track.title,
                answer,
                isCorrect: result.isCorrect,
                correctAnswer: result.correctAnswer,
                explanation: result.explanation,
            })

            if (isAuthenticated) {
                syncLocalProgressToCloud().catch((error) => {
                    console.error('Practice saved locally but cloud sync failed:', error)
                    toast('Answer saved on this device. Cross-device sync will retry later.')
                })
            }

            setResults((previous) => ({
                ...previous,
                [question.id]: result,
            }))
            practiceCounter.current?.(data.questions.every(({ id }) => id === question.id || results[id]))
            setSubmittedAnswers((previous) => ({
                ...previous,
                [question.id]: answer,
            }))

            if (result.isCorrect && result.xp) {
                setLastXPResult(result.xp)
                setShowXPAnimation(true)
            }
        } catch {
            toast.error('Failed to submit answer. Please try again.')
        }
    }

    const handleNext = () => {
        if (currentIndex < data.questions.length - 1) {
            setCurrentIndex((previous) => previous + 1)
            goToQuestions()
        }
    }

    const handlePrev = () => {
        if (currentIndex > 0) {
            setCurrentIndex((previous) => previous - 1)
            goToQuestions()
        }
    }

    useEffect(() => {
        const handleKeyDown = (event) => {
            if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') return

            if (event.key === 'ArrowRight' && data && currentIndex < data.questions.length - 1) {
                handleNext()
            } else if (event.key === 'ArrowLeft' && currentIndex > 0) {
                handlePrev()
            }
        }

        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [data, currentIndex])

    if (loading) {
        return (
            <div className="py-12">
                <div className="container-app max-w-4xl">
                    <div className="skeleton mb-8 h-40 w-full rounded-[2rem]" />
                    <div className="skeleton h-80 w-full rounded-[1.75rem]" />
                </div>
            </div>
        )
    }

    if (error) {
        return (
            <div className="py-12">
                <div className="container-app max-w-4xl">
                    <div className="editorial-panel p-12 text-center">
                        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-500/12 text-red-400">
                            <AlertTriangle className="h-7 w-7" />
                        </div>
                        <h1 className="mt-6 mb-4 text-2xl font-bold text-dark-50">Error Loading Questions</h1>
                        <p className="mb-6 text-dark-400">{error}</p>
                        <Link to={`/topic/${topicId}`} className="btn-secondary">
                            <ArrowLeft className="h-4 w-4" />
                            Back to topic
                        </Link>
                    </div>
                    {import.meta.env.DEV && (
                        <div className="mt-4 rounded border border-red-900 bg-red-900/10 p-4 font-mono text-xs text-red-400">
                            DEBUG: Topic={topicId}
                        </div>
                    )}
                </div>
            </div>
        )
    }

    if (!data || data.questions.length === 0) {
        return (
            <div className="py-12">
                <div className="container-app max-w-4xl">
                    <div className="editorial-panel p-12 text-center">
                        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary-500/12 text-primary-300">
                            <ClipboardCheck className="h-7 w-7" />
                        </div>
                        <h1 className="mt-6 mb-4 text-2xl font-bold text-dark-50">No Questions Yet</h1>
                        <p className="mb-6 text-dark-400">Practice questions for this topic are being developed. Check back soon.</p>
                        <Link to={`/topic/${topicId}`} className="btn-secondary">
                            <ArrowLeft className="h-4 w-4" />
                            Back to topic
                        </Link>
                    </div>
                    {import.meta.env.DEV && (
                        <div className="mt-4 rounded border border-red-900 bg-red-900/10 p-4 text-xs text-red-400">
                            DEBUG: Data is {data ? 'Empty Array' : 'NULL'}. Topic: {topicId}.
                        </div>
                    )}
                </div>
            </div>
        )
    }

    const currentQuestion = data.questions[currentIndex]
    const currentResult = results[currentQuestion.id]
    const answeredCount = Object.keys(results).length
    const correctCount = Object.values(results).filter((entry) => entry.isCorrect).length
    const incorrectCount = answeredCount - correctCount
    const remainingCount = data.questions.length - answeredCount
    const questionStatuses = data.questions.map((question, index) => ({
        id: question.id,
        number: index + 1,
        isCurrent: index === currentIndex,
        status: getPracticeQuestionStatus(question.id, results),
    }))

    return (
        <div className="py-6 sm:py-10">
            <XPAnimation
                xpData={lastXPResult}
                show={showXPAnimation}
                onComplete={() => setShowXPAnimation(false)}
            />

            <div className="container-app max-w-3xl">
                <nav className="mb-4 text-sm" aria-label="Breadcrumb">
                    <Link to={`/track/${data.track.slug}#topic-outline`} className="text-dark-400 hover:text-dark-200">{data.track.title}</Link>
                    <span className="mx-2 text-dark-600">/</span>
                    <Link to={`/topic/${topicId}`} className="text-dark-400 hover:text-dark-200">{data.topic.title}</Link>
                </nav>

                <header className="mb-4">
                    <h1 className="text-2xl font-bold text-dark-50 sm:text-3xl">{data.topic.title} practice</h1>
                    {data.topic.levels?.length > 1 && (
                        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Which level to practise">
                            {[...data.topic.levels, ''].map((level) => (
                                <button
                                    key={level || 'all'}
                                    type="button"
                                    onClick={() => chooseLevel(level)}
                                    aria-pressed={(data.level || '') === level}
                                    className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${(data.level || '') === level ? 'border-primary-400 bg-primary-500/20 text-dark-50' : 'border-dark-700 text-dark-300 hover:border-dark-500'}`}
                                >
                                    {level ? levelName(level) : 'All levels'}
                                </button>
                            ))}
                        </div>
                    )}
                    <p className="mt-2 text-sm text-dark-300">Question {currentIndex + 1} of {data.questions.length} · {correctCount} correct so far</p>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-dark-800" role="progressbar" aria-label="Questions answered" aria-valuemin={0} aria-valuemax={data.questions.length} aria-valuenow={answeredCount}>
                        <div className="h-full rounded-full bg-gradient-to-r from-primary-500 to-accent-500 transition-all" style={{ width: `${(answeredCount / data.questions.length) * 100}%` }} />
                    </div>
                </header>

                <div ref={questionRef} tabIndex={-1} aria-label={`Question ${currentIndex + 1} of ${data.questions.length}`} role="group" className="scroll-mt-28 focus:outline-none">
                    <QuestionRenderer
                        key={`${currentQuestion.id}-${attemptRound}`}
                        question={currentQuestion}
                        onAnswer={handleAnswer}
                        showResult={!!currentResult}
                        result={currentResult}
                        submittedAnswer={submittedAnswers[currentQuestion.id]}
                    />

                    {remainingCount === 0 && (
                        <section className="progress-panel mt-6" aria-label="Set finished">
                            <h2 className="text-lg font-semibold text-dark-50">You got {correctCount} of {data.questions.length} right.</h2>
                            <p className="mt-1 text-sm text-dark-300">
                                {incorrectCount > 0 ? 'Try the ones you missed again, or carry on with more questions.' : 'Carry on with more questions when you are ready.'}
                            </p>
                            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                                {incorrectCount > 0 && (
                                    <button type="button" onClick={handleRetryMissed} className="btn-secondary justify-center">
                                        <RotateCcw className="h-4 w-4" />
                                        {`Retry ${incorrectCount} missed`}
                                    </button>
                                )}
                                {(data.available || 0) > data.questions.length && (
                                    <button type="button" onClick={handleNextSet} disabled={loadingNext} className="btn-primary justify-center disabled:opacity-50">
                                        {loadingNext ? 'Loading…' : 'More questions'}
                                        <ArrowRight className="h-4 w-4" />
                                    </button>
                                )}
                            </div>
                        </section>
                    )}

                    <div className="mt-6 flex items-center justify-between gap-3">
                        <button type="button" onClick={handlePrev} disabled={currentIndex === 0} className="btn-secondary disabled:opacity-50">
                            <ArrowLeft className="h-4 w-4" />
                            Previous
                        </button>

                        {currentIndex < data.questions.length - 1 ? (
                            <button type="button" onClick={handleNext} className="btn-primary">
                                Next
                                <ArrowRight className="h-4 w-4" />
                            </button>
                        ) : (
                            <Link to={`/track/${data.track.slug}#topic-outline`} className="btn-primary">
                                Finish
                                <PlayCircle className="h-4 w-4" />
                            </Link>
                        )}
                    </div>
                </div>

                <div className="progress-panel mt-8">
                    <h2 className="text-base font-semibold text-dark-50">Jump to a question</h2>
                    <div className="mt-4 grid grid-cols-5 gap-2">
                        {questionStatuses.map((question) => {
                            const tone = question.status === 'correct'
                                ? 'border-accent-500/40 bg-accent-500/15 text-accent-100'
                                : question.status === 'incorrect'
                                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-100'
                                    : 'border-dark-700 bg-dark-900/60 text-dark-300 hover:border-dark-500'

                            return (
                                <button
                                    key={question.id}
                                    type="button"
                                    onClick={() => {
                                        setCurrentIndex(question.number - 1)
                                        goToQuestions()
                                    }}
                                    aria-current={question.isCurrent ? 'step' : undefined}
                                    className={`rounded-2xl border px-3 py-3 text-sm font-semibold transition-all ${tone} ${question.isCurrent ? 'ring-2 ring-primary-400/40' : ''}`}
                                    aria-label={`Open question ${question.number}`}
                                >
                                    {question.number}
                                </button>
                            )
                        })}
                    </div>
                    <p className="mt-3 text-sm text-dark-400">Green is correct, amber is one to revisit.</p>
                </div>

                <p className="mt-4 hidden text-sm text-dark-400 md:block">Keyboard: 1 to 4 picks an answer, Enter submits, arrow keys move between questions.</p>

                <Link to={`/topic/${topicId}`} className="btn-ghost mt-4 text-sm">
                    <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
                    Review topic notes
                </Link>

                {!isAuthenticated && answeredCount >= 3 && (
                    <section className="progress-panel mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between" aria-label="Protect your progress">
                        <div>
                            <p className="font-semibold text-dark-50">You have answered {answeredCount} questions.</p>
                            <p className="mt-1 text-sm text-dark-300">Your progress is saved on this device. Create a free account only if you want to protect it and continue on other devices.</p>
                        </div>
                        <Link to="/signup" state={{ from: { pathname: `/practice/${topicId}` } }} className="btn-secondary shrink-0">Save across devices</Link>
                    </section>
                )}
            </div>
        </div>
    )
}

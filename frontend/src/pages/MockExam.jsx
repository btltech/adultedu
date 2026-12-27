import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AlertTriangle, ArrowLeft, ArrowRight, BookOpen, Calculator, ClipboardCheck, Flag, RotateCcw, Timer } from 'lucide-react'
import { api, getUserMessage } from '../lib/api'
import { enterShouldSubmit } from '../lib/keyboard'
import { useHoldRefresh } from '../lib/pageRefresh'
import { createPracticeCounter } from '../lib/usage'
import { usePageSeo } from '../components/SEO'
import { EXTRA_TIME, clearSavedMock, formatMinutes, formatRemainingTime, loadSavedMock, mockSize, saveMock, withExtra } from '../lib/mockExams'
import MockQuestion from '../components/mock/MockQuestion'
import QuestionIndexPanel from '../components/mock/QuestionIndexPanel'
import ReadingText from '../components/mock/ReadingText'

// Spoken once each. Reading out every second would drown the question.
const TIME_WARNINGS = [10, 5, 1]

const secondsLeft = (deadline) => Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

function Breadcrumb({ title }) {
    return (
        <nav className="mb-4 text-sm" aria-label="Breadcrumb">
            <Link to="/mock-exams" className="text-dark-400 hover:text-dark-200">Mock exams</Link>
            <span className="mx-2 text-dark-600">/</span>
            <span className="text-dark-200">{title}</span>
        </nav>
    )
}

function Choice({ type, name, checked, onChange, disabled, title, text }) {
    return (
        <label className={`flex items-start gap-3 rounded-2xl border p-4 focus-within:ring-2 focus-within:ring-primary-300 ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'} ${checked ? 'border-primary-400 bg-primary-500/15' : 'border-dark-700 bg-dark-900/60 hover:border-dark-500'}`}>
            <input type={type} name={name} checked={checked} disabled={disabled} onChange={onChange} className="mt-1 h-4 w-4 accent-primary-500" />
            <span>
                <span className="block font-semibold text-dark-50">{title}</span>
                {text && <span className="mt-1 block text-sm text-dark-300">{text}</span>}
            </span>
        </label>
    )
}

function StartScreen({ mock, saved, other, starting, error, onStart, onResume }) {
    const [length, setLength] = useState(mock.halfLength ? 'half' : 'full')
    const [extra, setExtra] = useState(0)
    const [chosen, setChosen] = useState([])
    const { choose } = mock
    const missing = choose ? chosen.length < choose.min : false
    const size = mockSize(mock, length)
    const minutes = mock.sections.reduce((sum, section) => sum + withExtra(Math.ceil(section.minutes * (length === 'half' ? 0.5 : 1)), extra), 0)
    const pickOne = choose?.max === 1

    const toggle = (id) => setChosen((previous) => {
        if (pickOne) return [id]
        return previous.includes(id) ? previous.filter((entry) => entry !== id) : [...previous, id]
    })

    return (
        <div className="py-8 sm:py-12">
            <div className="container-app max-w-3xl">
                <Breadcrumb title={mock.subject} />
                <section className="marketing-shell px-5 py-6 sm:px-8 sm:py-8">
                    <h1 className="text-2xl font-bold text-dark-50 sm:text-4xl">{mock.subject}: {mock.title}</h1>
                    {mock.grades && <p className="mt-2 text-dark-300">{mock.grades}</p>}

                    {saved && (
                        <div className="mt-5 rounded-2xl border border-accent-500/30 bg-accent-500/10 p-4">
                            <p className="text-dark-100">You have already started this mock. {saved.between ? 'The next section has not started.' : 'The clock has kept running.'}</p>
                            <button type="button" onClick={onResume} className="btn-primary mt-3">Carry on<ArrowRight className="h-4 w-4" /></button>
                            <p className="mt-3 text-sm text-dark-300">Or start a new one below. Your answers so far will be lost.</p>
                        </div>
                    )}

                    {other && (
                        <div className="mt-5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
                            <p className="text-dark-100">You have another mock under way: {other.mock.subject}: {other.mock.title}. If you start this one, those answers will be lost.</p>
                            <Link to={`/mock-exams/${other.mock.id}`} className="btn-secondary mt-3">Go back to it<ArrowRight className="h-4 w-4" /></Link>
                        </div>
                    )}

                    {choose && (
                        <fieldset className="mt-6">
                            <legend className="font-semibold text-dark-50">{choose.label}</legend>
                            <p className="mt-1 text-sm text-dark-300">{pickOne ? 'Choose one.' : `Choose up to ${choose.max}.`}</p>
                            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                {choose.options.map(({ id, title }) => (
                                    <Choice key={id} type={pickOne ? 'radio' : 'checkbox'} name="choose" title={title} checked={chosen.includes(id)} disabled={!pickOne && !chosen.includes(id) && chosen.length >= choose.max} onChange={() => toggle(id)} />
                                ))}
                            </div>
                        </fieldset>
                    )}

                    {mock.halfLength && (
                        <fieldset className="mt-6">
                            <legend className="font-semibold text-dark-50">How long do you have?</legend>
                            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                {[['half', 'Half length'], ['full', 'Full length']].map(([key, title]) => {
                                    const { minutes: time, questions } = mockSize(mock, key)
                                    return <Choice key={key} type="radio" name="length" title={title} text={`${questions} questions in ${formatMinutes(time)}`} checked={length === key} onChange={() => setLength(key)} />
                                })}
                            </div>
                        </fieldset>
                    )}

                    <label className="mt-6 block">
                        <span className="font-semibold text-dark-50">Extra time</span>
                        <span className="mt-1 block text-sm text-dark-300">Use this if you have extra time agreed for your real exam, or if you want a gentler start.</span>
                        <select value={extra} onChange={(event) => setExtra(Number(event.target.value))} className="input mt-3 w-full sm:w-64">
                            {EXTRA_TIME.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                        </select>
                    </label>

                    {mock.answering && <p className="mt-6 leading-7 text-dark-200"><strong className="text-dark-50">Answering:</strong> {mock.answering}</p>}
                    {mock.haveReady && <p className="mt-6 leading-7 text-dark-200"><strong className="text-dark-50">Have ready:</strong> {mock.haveReady}</p>}

                    {error && (
                        <p role="alert" className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
                            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />{error}
                        </p>
                    )}

                    <button type="button" onClick={() => onStart({ length, extra, chosen })} disabled={starting || missing} className="btn-primary mt-6 w-full justify-center disabled:opacity-60 sm:w-auto sm:min-w-[220px]">
                        {starting ? 'Loading questions…' : 'Start the mock'}
                        <ArrowRight className="h-4 w-4" />
                    </button>
                    <p className="mt-3 text-sm text-dark-300" role="status">
                        {missing ? 'Choose what you are studying first.' : `Up to ${size.questions} questions, ${formatMinutes(minutes)}. The clock starts when you press Start.`}
                    </p>
                </section>

                <section className="mt-6 space-y-4 text-sm leading-7 text-dark-300">
                    <div>
                        <h2 className="!text-base font-semibold text-dark-50">How the real exam compares</h2>
                        <p className="mt-1">{mock.realPaper}</p>
                    </div>
                    <div>
                        <h2 className="!text-base font-semibold text-dark-50">What this mock leaves out</h2>
                        <p className="mt-1">{mock.notTested}</p>
                    </div>
                    <p className="text-dark-400">These are our own questions, not real exam questions. While you take the mock, your answers are kept on this device only, so you can come back if the page closes.</p>
                </section>
            </div>
        </div>
    )
}

function BetweenSections({ mock, section, extra, timeRanOut, onContinue }) {
    const heading = useRef(null)
    useEffect(() => { heading.current?.focus() }, [])
    return (
        <div className="py-8 sm:py-12">
            <div className="container-app max-w-2xl">
                <section className="marketing-shell px-5 py-6 sm:px-8 sm:py-8">
                    <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold text-dark-50 focus:outline-none">{timeRanOut ? 'Time is up for that section' : 'Section finished'}</h1>
                    <p className="mt-3 leading-7 text-dark-300">Next: {section.title}. {plural(section.questions.length, 'question')} in {formatMinutes(withExtra(section.minutes, extra))}. The clock is stopped until you press Start, so take a short break if you need one.</p>
                    {section.calculator && <p className="mt-3 flex items-center gap-2 text-dark-100"><Calculator className="h-5 w-5 text-accent-300" aria-hidden="true" />You can use your calculator now.</p>}
                    <p className="mt-3 text-sm text-dark-400">You cannot go back to the last section. {mock.subject} is marked as one test at the end.</p>
                    <button type="button" onClick={onContinue} className="btn-primary mt-5">Start the next section<ArrowRight className="h-4 w-4" /></button>
                </section>
            </div>
        </div>
    )
}

function Result({ mock, questions: asked, results, answers, timeRanOut, onAgain, panelRef }) {
    // A question withdrawn while the mock was under way has no mark, so it does not count.
    const questions = useMemo(() => asked.filter(({ id }) => results[id]), [asked, results])
    const withdrawn = asked.length - questions.length
    const correct = questions.filter(({ id }) => results[id]?.isCorrect).length
    const unanswered = questions.filter(({ id }) => answers[id] === undefined).length
    const percent = questions.length ? Math.round((correct / questions.length) * 100) : 0
    const groups = useMemo(() => {
        const map = new Map()
        for (const question of questions) {
            const title = question.skill || question.topic?.title || 'Mixed topic'
            const entry = map.get(title) || { title, id: question.skill ? null : question.topic?.id, total: 0, correct: 0 }
            entry.total += 1
            if (results[question.id]?.isCorrect) entry.correct += 1
            map.set(title, entry)
        }
        return [...map.values()].sort((left, right) => (left.correct / left.total) - (right.correct / right.total))
    }, [questions, results])

    return (
        <section ref={panelRef} tabIndex={-1} aria-label="Your result" className="mb-8 grid scroll-mt-4 gap-6 focus:outline-none xl:grid-cols-[minmax(0,1.15fr)_minmax(260px,0.85fr)]">
            <div className="progress-panel">
                <div className="flex items-start gap-4">
                    <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl bg-accent-500/15 text-accent-300"><ClipboardCheck className="h-7 w-7" aria-hidden="true" /></div>
                    <div>
                        <h2 className="text-2xl font-semibold text-dark-50">{correct} out of {questions.length} right</h2>
                        <p className="mt-1 text-lg text-dark-100">That is {percent}%.</p>
                        {withdrawn > 0 && <p className="mt-2 text-sm text-dark-300">{plural(withdrawn, 'question was', 'questions were')} withdrawn while you were taking this mock, so {withdrawn === 1 ? 'it does' : 'they do'} not count.</p>}
                        {unanswered > 0 && <p className="mt-2 text-sm text-dark-300">{timeRanOut ? 'Time ran out. ' : ''}{plural(unanswered, 'question was', 'questions were')} not answered.</p>}
                        <p className="mt-3 text-sm leading-7 text-dark-300">
                            {mock.passNote || (mock.kind === 'exam'
                                ? 'We do not turn this into a grade. Grade boundaries change every year, and most of the real marks come from written answers.'
                                : 'This is a check of what you know, not a grade. The real exam is marked on written answers.')}
                        </p>
                        <p className="mt-2 text-sm leading-7 text-dark-300">Look through the questions below to see every answer and why it is right.</p>
                        <div className="mt-4 flex flex-wrap gap-3">
                            <button type="button" onClick={onAgain} className="btn-primary">Take it again<RotateCcw className="h-4 w-4" /></button>
                            <Link to="/mock-exams" className="btn-secondary">All mock exams</Link>
                        </div>
                    </div>
                </div>
            </div>

            <div className="progress-panel">
                <h3 className="font-semibold text-dark-50">What to work on first</h3>
                <ul className="mt-3 space-y-3">
                    {groups.map((group) => (
                        <li key={group.title} className="flex items-center justify-between gap-3 text-sm">
                            {group.id
                                ? <Link to={`/topic/${group.id}`} target="_blank" rel="noopener" className="font-medium text-primary-300 underline-offset-4 hover:underline">{group.title}<span className="sr-only"> (new tab)</span></Link>
                                : <span className="text-dark-100 first-letter:uppercase">{group.title}</span>}
                            <span className="flex-shrink-0 tabular-nums text-dark-300">{group.correct} of {group.total}</span>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    )
}

/** True when there is room for a text and its question side by side. */
function useWideScreen() {
    const [wide, setWide] = useState(false)
    useEffect(() => {
        const query = window.matchMedia?.('(min-width: 1024px)')
        if (!query) return undefined
        const update = () => setWide(query.matches)
        update()
        query.addEventListener?.('change', update)
        return () => query.removeEventListener?.('change', update)
    }, [])
    return wide
}

/** A mock that has been started: its sections, the clock, and the result. */
function Sitting({ initial, onLeave }) {
    const { mock, extra, startedAt } = initial
    useHoldRefresh()
    const [sectionIndex, setSectionIndex] = useState(initial.sectionIndex)
    const [between, setBetween] = useState(initial.between)
    const [deadline, setDeadline] = useState(initial.deadline)
    const [remaining, setRemaining] = useState(() => secondsLeft(initial.deadline))
    const [answers, setAnswers] = useState(initial.answers)
    const [flagged, setFlagged] = useState(initial.flagged)
    const [index, setIndex] = useState(initial.index)
    const [results, setResults] = useState(null)
    const [marking, setMarking] = useState(false)
    const [timeRanOut, setTimeRanOut] = useState(false)
    const [confirming, setConfirming] = useState(false)
    const [showText, setShowText] = useState(initial.index === 0)
    const wide = useWideScreen()
    const [count] = useState(() => createPracticeCounter(mock.track))
    const questionRef = useRef(null)
    const resultRef = useRef(null)

    const allQuestions = useMemo(() => mock.sections.flatMap(({ questions }) => questions), [mock])
    const section = mock.sections[sectionIndex]
    const isLastSection = sectionIndex === mock.sections.length - 1
    const finished = results !== null
    const questions = finished ? allQuestions : section.questions
    const question = questions[index]
    const isLast = index === questions.length - 1
    const expired = !finished && !between && remaining === 0
    const locked = expired || marking
    const selection = answers[question.id] ?? null
    const open = section.questions.filter(({ id }) => answers[id] === undefined)
    const toCheck = section.questions.filter(({ id }) => flagged[id])
    const allTexts = useMemo(() => mock.sections.flatMap(({ texts }) => texts || []), [mock])
    const texts = question.texts ? allTexts.filter(({ n }) => question.texts.includes(n)) : []
    const sideBySide = wide && texts.length > 0
    const textOnly = showText && texts.length > 0 && !sideBySide

    // Keep the place on this device until it is marked.
    useEffect(() => {
        if (finished) clearSavedMock()
        else saveMock({ startedAt, mock, extra, sectionIndex, between, deadline, answers, flagged, index })
    }, [startedAt, mock, extra, sectionIndex, between, deadline, answers, flagged, index, finished])

    const goTo = useCallback((next, { text = false } = {}) => {
        setIndex(next)
        setConfirming(false)
        setShowText(text)
        window.requestAnimationFrame(() => {
            questionRef.current?.focus({ preventScroll: true })
            questionRef.current?.scrollIntoView?.({ block: 'start' })
        })
    }, [])

    // Opens on the text the first time a question uses a new one.
    const goNext = (next) => {
        const from = question.texts || []
        const isNew = !finished && next > index && (questions[next].texts || []).some((n) => !from.includes(n)) && answers[questions[next].id] === undefined
        goTo(next, { text: isNew })
    }

    const mark = useCallback(async () => {
        setConfirming(false)
        setMarking(true)
        try {
            const { results: marks } = await api(`/public/practice/tracks/${mock.track}/mark`, {
                method: 'POST',
                body: { answers: allQuestions.map(({ id }) => ({ questionId: id, answer: answers[id] === undefined ? null : String(answers[id]) })) },
            })
            setIndex(0)
            setShowText(false)
            setResults(marks)
            count(true)
        } catch {
            toast.error('Your answers are still here, but they could not be marked. Please try again.')
        } finally {
            setMarking(false)
        }
    }, [mock.track, allQuestions, answers, count])

    const endSection = useCallback(() => {
        setConfirming(false)
        if (isLastSection) {
            mark()
            return
        }
        setBetween(true)
        setSectionIndex((current) => current + 1)
        setIndex(0)
        window.scrollTo(0, 0)
    }, [isLastSection, mark])

    const startNextSection = () => {
        const next = Date.now() + withExtra(section.minutes, extra) * 60 * 1000
        setDeadline(next)
        setRemaining(secondsLeft(next))
        setTimeRanOut(false)
        setBetween(false)
        goTo(0, { text: true })
    }

    useEffect(() => {
        if (finished || between || remaining === 0) return undefined
        const interval = window.setInterval(() => setRemaining(secondsLeft(deadline)), 1000)
        return () => window.clearInterval(interval)
    }, [finished, between, deadline, remaining])

    // Ends the section once when time runs out. If marking fails, a button is left to try again.
    const handled = useRef(false)
    useEffect(() => {
        if (!expired) {
            handled.current = false
        } else if (!handled.current) {
            handled.current = true
            setTimeRanOut(true)
            endSection()
        }
    }, [expired, endSection])

    useEffect(() => {
        if (!finished) return
        resultRef.current?.focus({ preventScroll: true })
        resultRef.current?.scrollIntoView?.({ block: 'start' })
    }, [finished])

    const choose = (option) => {
        if (locked || finished) return
        setAnswers((previous) => {
            // An emptied box is a question with no answer.
            const { [question.id]: _removed, ...others } = previous
            return option === null ? others : { ...others, [question.id]: option }
        })
        if (option !== null) count(false)
    }

    const askToFinish = () => (open.length || toCheck.length ? setConfirming(true) : endSection())
    const finishLabel = isLastSection ? 'Finish mock' : 'Finish section'

    let primary
    if (finished) primary = isLast ? { label: 'See your result', run: () => resultRef.current?.scrollIntoView?.({ block: 'start' }) } : { label: 'Next question', run: () => goTo(index + 1) }
    else if (locked) primary = { label: marking ? 'Marking…' : 'Mark my mock', run: mark, disabled: marking }
    else if (textOnly) primary = { label: 'Go to the question', run: () => goTo(index) }
    else primary = isLast ? { label: finishLabel, run: askToFinish } : { label: 'Next question', run: () => goNext(index + 1) }

    useEffect(() => {
        if (between) return undefined
        const handleKeyDown = (event) => {
            const box = event.target instanceof HTMLElement && event.target.dataset.typedAnswer !== undefined
            if (event.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName) && !(box && event.key === 'Enter')) return
            if (event.altKey || event.ctrlKey || event.metaKey) return
            if (question.typed && /^[\d.-]$/.test(event.key)) {
                // Moving to the box before the key is typed puts the character in it.
                if (!textOnly) questionRef.current?.querySelector('[data-typed-answer]')?.focus()
            } else if (/^[1-9]$/.test(event.key)) {
                const option = Number(event.key) - 1
                // Nothing can be chosen while the text covers the question.
                if (!textOnly && option < question.options.length) choose(option)
            } else if (event.key === 'Enter' && !event.repeat && !primary.disabled && (box || enterShouldSubmit(event))) {
                event.preventDefault()
                primary.run()
            } else if (event.key === 'ArrowRight' && !isLast) {
                goNext(index + 1)
            } else if (event.key === 'ArrowLeft' && index > 0) {
                goTo(index - 1)
            }
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    })

    if (between) return <BetweenSections mock={mock} section={section} extra={extra} timeRanOut={timeRanOut} onContinue={startNextSection} />

    const minutesLeft = Math.ceil(remaining / 60)
    const warning = TIME_WARNINGS.find((minutes) => remaining <= minutes * 60 && remaining > minutes * 60 - 30)
    const result = results?.[question.id]

    return (
        <div className="py-6 pb-52 sm:py-10 sm:pb-40">
            <div className="container-app max-w-6xl">
                <Breadcrumb title={mock.subject} />
                <h1 className="mb-4 text-lg font-semibold text-dark-50">{mock.subject}: {mock.title}</h1>
                <p className="sr-only" role="status">
                    {!finished && (expired ? 'Time is up.' : warning ? `${plural(warning, 'minute')} left.` : '')}
                </p>

                {finished && <Result mock={mock} questions={allQuestions} results={results} answers={answers} timeRanOut={timeRanOut} onAgain={onLeave} panelRef={resultRef} />}

                {!finished && (section.title || section.calculator !== null) && (
                    <p className="mb-4 flex flex-wrap items-center gap-2 text-sm text-dark-300">
                        {section.title
                            ? <span className="font-semibold text-dark-100">{section.title}</span>
                            : <span className="flex items-center gap-2"><Calculator className="h-4 w-4 text-accent-300" aria-hidden="true" />{section.calculator ? 'Calculator allowed' : 'No calculator'}</span>}
                    </p>
                )}

                <div className={`grid gap-6 ${sideBySide ? 'grid-cols-2 items-start' : 'xl:grid-cols-[minmax(0,1.15fr)_minmax(260px,0.85fr)]'}`}>
                    {sideBySide && (
                        <section tabIndex={0} aria-label={texts.length > 1 ? 'Texts' : 'Text'} className="sticky top-20 row-span-2 max-h-[calc(100vh-12rem)] overflow-y-auto rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-300">
                            <ReadingText texts={texts} />
                        </section>
                    )}
                    <div ref={questionRef} tabIndex={-1} role="group" aria-label={`Question ${index + 1} of ${questions.length}`} className="min-w-0 scroll-mt-4 focus:outline-none">
                        {texts.length > 0 && !sideBySide && (
                            <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-dark-700 bg-dark-900/60 p-1">
                                {[[true, texts.length > 1 ? 'Texts' : 'Text'], [false, 'Question']].map(([value, label]) => (
                                    <button key={label} type="button" aria-pressed={showText === value} onClick={() => setShowText(value)} className={`flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold ${showText === value ? 'bg-primary-500/25 text-primary-100' : 'text-dark-300 hover:text-dark-100'}`}>
                                        {value && <BookOpen className="h-4 w-4" aria-hidden="true" />}{label}
                                    </button>
                                ))}
                            </div>
                        )}
                        {textOnly
                            ? <ReadingText texts={texts} />
                            : (
                                <MockQuestion
                                    key={question.id}
                                    question={question}
                                    selectedIndex={selection}
                                    onSelect={choose}
                                    showResult={finished && !!result}
                                    result={result}
                                    locked={locked || finished}
                                    showTopic={finished}
                                    reportContext={{ surface: 'mock-exam', trackSlug: mock.track, mockId: mock.id }}
                                >
                                    {finished && !result && <p className="text-sm text-dark-300">This question has been withdrawn, so it does not count.</p>}
                                    {!finished && (
                                        <button type="button" aria-pressed={!!flagged[question.id]} onClick={() => setFlagged((previous) => ({ ...previous, [question.id]: !previous[question.id] }))} className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm ${flagged[question.id] ? 'border-amber-500/50 bg-amber-500/10 text-amber-100' : 'border-dark-700 text-dark-300 hover:text-dark-100'}`}>
                                            <Flag className="h-4 w-4" aria-hidden="true" />{flagged[question.id] ? 'Marked to check' : 'Mark to check later'}
                                        </button>
                                    )}
                                </MockQuestion>
                            )}
                        <p className="mt-4 hidden text-sm text-dark-400 md:block">Keyboard: {question.typed ? 'type your answer' : 'number keys choose an answer'}, Enter continues, and the arrow keys change question.</p>
                    </div>

                    <aside className="space-y-4">
                        <QuestionIndexPanel questions={questions} currentIndex={index} results={results || {}} selectedAnswers={answers} flagged={flagged} onJump={(next) => goTo(next)} />
                        {!finished && !locked && <button type="button" onClick={askToFinish} className="btn-ghost w-full justify-center">{finishLabel} now</button>}
                    </aside>
                </div>
            </div>

            <div className="pointer-events-none fixed inset-x-0 bottom-20 z-30 px-3 md:bottom-4">
                <div className="container-app max-w-6xl px-0">
                    <div className="pointer-events-auto rounded-2xl border border-dark-700/80 bg-dark-950/95 p-3 shadow-2xl backdrop-blur-md">
                        {confirming && (
                            <div role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-100">
                                <span>
                                    {open.length > 0 && `${plural(open.length, 'question has', 'questions have')} no answer yet. `}
                                    {toCheck.length > 0 && `${plural(toCheck.length, 'question is', 'questions are')} marked to check.`}
                                </span>
                                <span className="flex gap-2">
                                    <button type="button" onClick={() => goTo(section.questions.indexOf(open[0] || toCheck[0]))} className="btn-secondary px-3 py-2 text-sm">Go to it</button>
                                    <button type="button" onClick={endSection} className="btn-secondary px-3 py-2 text-sm">Finish anyway</button>
                                </span>
                            </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0 text-sm">
                                <p className="font-medium text-dark-100"><span className="hidden sm:inline">Question </span>{index + 1} of {questions.length}</p>
                                {!finished && (
                                    <p role="timer" className={`flex items-center gap-1 tabular-nums ${remaining <= 300 ? 'text-amber-300' : 'text-dark-300'}`}>
                                        <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                                        <span className="sr-only">{plural(minutesLeft, 'minute')} left</span>
                                        <span aria-hidden="true">{formatRemainingTime(remaining)}</span>
                                    </p>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                <button type="button" onClick={() => goTo(index - 1)} disabled={index === 0} aria-label="Previous question" className="btn-secondary justify-center px-3 disabled:opacity-50">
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

export default function MockExam() {
    const { id } = useParams()
    const [mock, setMock] = useState(undefined)
    const [error, setError] = useState(null)
    const [starting, setStarting] = useState(false)
    const [sitting, setSitting] = useState(null)
    const [saved, setSaved] = useState(null)

    usePageSeo(mock ? { title: `${mock.subject} mock exam: ${mock.title} - AdultEdu` } : {})

    useEffect(() => {
        let current = true
        const kept = loadSavedMock()
        setSitting(null)
        setMock(undefined)
        setError(null)
        setSaved(kept)
        api('/public/mocks')
            .then(({ mocks }) => current && setMock(mocks.find((entry) => entry.id === id) || null))
            .catch((requestError) => current && setError(getUserMessage(requestError, "The mock exam isn't available right now. Please try again shortly.")))
        return () => { current = false }
    }, [id])

    const start = async ({ length, extra, chosen }) => {
        setStarting(true)
        setError(null)
        try {
            const query = new URLSearchParams({ length })
            if (chosen.length) query.set('choose', chosen.join(','))
            const paper = await api(`/public/mocks/${id}?${query}`)
            window.scrollTo(0, 0)
            setSitting({
                key: Date.now(), startedAt: new Date().toISOString(), mock: paper, extra, sectionIndex: 0, between: false, index: 0, answers: {}, flagged: {},
                deadline: Date.now() + withExtra(paper.sections[0].minutes, extra) * 60 * 1000,
            })
        } catch (requestError) {
            setError(getUserMessage(requestError, "The mock exam isn't available right now. Please try again shortly."))
        } finally {
            setStarting(false)
        }
    }

    const leave = () => {
        setSaved(null)
        setSitting(null)
        window.scrollTo(0, 0)
    }

    if (sitting) return <Sitting key={sitting.key} initial={sitting} onLeave={leave} />
    const own = saved?.mock.id === id ? saved : null
    if (mock) return <StartScreen mock={mock} saved={own} other={own ? null : saved} starting={starting} error={error} onStart={start} onResume={() => setSitting({ ...saved, key: Date.now() })} />

    return (
        <div className="py-12">
            <div className="container-app max-w-3xl">
                <Breadcrumb title="Mock exam" />
                {error && <p role="alert" className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-amber-100">{error}</p>}
                {error && own && <button type="button" onClick={() => setSitting({ ...saved, key: Date.now() })} className="btn-primary mt-4">Carry on with your mock</button>}
                {!error && mock === undefined && <p role="status" className="text-dark-300">Loading the mock exam…</p>}
                {mock === null && <p className="text-dark-300">That mock exam is not available. <Link to="/mock-exams" className="text-primary-300 underline underline-offset-4">See all mock exams</Link>.</p>}
            </div>
        </div>
    )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, ExternalLink, Flag, Pencil, SkipForward } from 'lucide-react'
import toast from 'react-hot-toast'
import { apiGet, apiPost, apiPut, getUserMessage } from '../lib/api'
import CourseList from '../components/review/CourseList'
import FlagForm from '../components/review/FlagForm'
import LessonCheck from '../components/review/LessonCheck'

const REPORT_REASONS = {
    incorrect_answer: 'the answer may be wrong',
    unclear_question: 'the question is unclear',
    typo_or_formatting: 'there is a typo or layout problem',
    out_of_date: 'it may be out of date',
    other: 'something else is wrong',
}

const letter = (index) => String.fromCharCode(65 + index)

function NameForm({ initialName, onSaved, onCancel }) {
    const [name, setName] = useState(initialName)
    const [saving, setSaving] = useState(false)

    const submit = async (event) => {
        event.preventDefault()
        setSaving(true)
        try {
            const data = await apiPut('/content-review/name', { name })
            onSaved(data.reviewerName)
        } catch (error) {
            toast.error(getUserMessage(error))
        } finally {
            setSaving(false)
        }
    }

    return (
        <form onSubmit={submit} className="solid-card max-w-xl p-6">
            <label htmlFor="reviewer-name" className="text-lg font-semibold text-dark-50">Your name</label>
            <p id="reviewer-name-help" className="mt-2 text-sm leading-6 text-dark-400">
                Every question you approve is recorded under this name, so use your real one. It is also the name on your AdultEdu account.
            </p>
            <input id="reviewer-name" aria-describedby="reviewer-name-help" className="input mt-4" value={name} minLength={2} maxLength={50} required autoComplete="name" onChange={(event) => setName(event.target.value)} />
            <div className="mt-4 flex gap-3">
                <button type="submit" disabled={saving} className="btn-primary">Save name</button>
                {onCancel && <button type="button" onClick={onCancel} className="btn-secondary">Cancel</button>}
            </div>
        </form>
    )
}

function ReadingTextNote({ question }) {
    if (!question.readingText) return null
    return (
        <details open className="mb-5 rounded-xl border border-dark-700 p-4">
            <summary className="cursor-pointer text-sm font-semibold text-dark-300">Reading text for this question</summary>
            <p className="mt-3 text-sm leading-6 text-dark-400">Several questions in a mock exam share this text, so it cannot be changed here. If something in it is wrong, pass the question to the admin.</p>
            <p className="mt-3 max-h-96 overflow-y-auto whitespace-pre-wrap break-words leading-7 text-dark-200">{question.readingText}</p>
        </details>
    )
}

function QuestionView({ question }) {
    return (
        <>
            <ReadingTextNote question={question} />
            <p className="whitespace-pre-wrap break-words text-xl leading-8 text-dark-50">{question.prompt}</p>
            {question.options && (
                <ol className="mt-5 space-y-2">
                    {question.options.map((option, index) => {
                        const correct = index === question.correctIndex
                        return (
                            <li key={index} className={`flex items-start gap-3 rounded-xl border p-3 ${correct ? 'border-emerald-500/50 bg-emerald-500/10' : 'border-dark-700'}`}>
                                <span className="font-semibold text-dark-400">{letter(index)}</span>
                                <span className="min-w-0 flex-1 whitespace-pre-wrap break-words text-dark-100">{option}</span>
                                {correct && <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-emerald-300"><Check className="h-4 w-4" aria-hidden="true" /> Marked correct</span>}
                            </li>
                        )
                    })}
                </ol>
            )}
            {question.options && question.correctIndex < 0 && <p className="mt-3 text-amber-200">No answer is marked correct. Choose Edit to set one.</p>}
            {question.answerText !== null && <p className="mt-5 text-dark-100"><span className="text-dark-400">Correct answer:</span> {question.answerText}</p>}
            {question.fixedAnswer && (
                <div className="mt-5">
                    <p className="text-sm text-dark-400">Correct answer</p>
                    <ol className="mt-2 list-inside list-decimal space-y-1 text-dark-100">{question.fixedAnswer.map((line, index) => <li key={index}>{line}</li>)}</ol>
                </div>
            )}
            <h3 className="mt-6 text-sm font-semibold text-dark-300">Explanation shown after answering</h3>
            <p className="mt-2 whitespace-pre-wrap break-words leading-7 text-dark-200">{question.explanation}</p>
        </>
    )
}

function QuestionEdit({ question, draft, setDraft }) {
    const set = (changes) => setDraft((current) => ({ ...current, ...changes }))
    return (
        <div className="space-y-5">
            <ReadingTextNote question={question} />
            <div>
                <label htmlFor="edit-prompt" className="text-sm font-semibold text-dark-300">Question</label>
                <textarea id="edit-prompt" rows={4} className="input mt-2" value={draft.prompt} onChange={(event) => set({ prompt: event.target.value })} />
            </div>
            {draft.options && (
                <fieldset>
                    <legend className="text-sm font-semibold text-dark-300">Answers: select the correct one</legend>
                    <div className="mt-2 space-y-2">
                        {draft.options.map((option, index) => (
                            <div key={index} className="flex items-center gap-3">
                                <input type="radio" name="correct-answer" aria-label={`Answer ${letter(index)} is correct`} checked={draft.correctIndex === index} onChange={() => set({ correctIndex: index })} className="h-5 w-5 shrink-0" />
                                <input type="text" aria-label={`Answer ${letter(index)}`} className="input" value={option} disabled={question.type === 'true_false'} onChange={(event) => set({ options: draft.options.map((item, position) => (position === index ? event.target.value : item)) })} />
                            </div>
                        ))}
                    </div>
                </fieldset>
            )}
            {question.answerMode === 'text' && (
                <div>
                    <label htmlFor="edit-answer" className="text-sm font-semibold text-dark-300">Correct answer</label>
                    <input id="edit-answer" className="input mt-2" value={draft.answerText} onChange={(event) => set({ answerText: event.target.value })} />
                </div>
            )}
            {question.answerMode === 'fixed' && <p className="text-sm leading-6 text-dark-400">The answer to this kind of activity cannot be changed here. If it is wrong, pass it to the admin.</p>}
            <div>
                <label htmlFor="edit-explanation" className="text-sm font-semibold text-dark-300">Explanation</label>
                <textarea id="edit-explanation" rows={5} className="input mt-2" value={draft.explanation} onChange={(event) => set({ explanation: event.target.value })} />
            </div>
        </div>
    )
}

export default function TeacherReview() {
    const [params, setParams] = useSearchParams()
    const courseId = params.get('course') || ''
    const topicId = params.get('topic') || ''
    // Set when an admin opens one question from the reports page.
    const singleId = params.get('question') || ''
    const lessonId = params.get('lesson') || ''
    const kind = lessonId || params.get('kind') === 'lessons' ? 'lessons' : 'questions'

    const [summary, setSummary] = useState(null)
    const [loadError, setLoadError] = useState('')
    const [editingName, setEditingName] = useState(false)
    const [question, setQuestion] = useState(null)
    const [remaining, setRemaining] = useState(0)
    const [previousId, setPreviousId] = useState(null)
    const [draft, setDraft] = useState(null)
    const [note, setNote] = useState(null)
    const [busy, setBusy] = useState(false)
    const skipped = useRef([])
    const requestNumber = useRef(0)
    const headingRef = useRef(null)

    const loadSummary = useCallback(async () => {
        setLoadError('')
        try {
            setSummary(await apiGet('/content-review/summary'))
        } catch (error) {
            setLoadError(getUserMessage(error))
        }
    }, [])

    useEffect(() => { loadSummary() }, [loadSummary])

    const show = useCallback((next) => {
        setQuestion(next)
        setDraft(null)
        setNote(null)
        window.requestAnimationFrame(() => headingRef.current?.focus())
    }, [])

    const queue = useCallback(() => ({ trackId: courseId, topicId, skip: skipped.current }), [courseId, topicId])

    // Only the newest request may change the page, so a slow reply for one
    // course cannot appear under another.
    const run = useCallback(async (request, onDone) => {
        const number = ++requestNumber.current
        setBusy(true)
        try {
            const data = await request()
            if (number === requestNumber.current) onDone(data)
        } catch (error) {
            if (number === requestNumber.current) toast.error(getUserMessage(error), { duration: 7000 })
        } finally {
            if (number === requestNumber.current) setBusy(false)
        }
    }, [])

    const showNext = useCallback((data) => {
        setRemaining(data.remaining)
        show(data.question)
    }, [show])

    const loadNext = useCallback(() => run(() => apiPost('/content-review/next', queue()), showNext), [queue, run, showNext])

    const ready = Boolean(summary?.reviewerName)
    useEffect(() => {
        if (kind !== 'questions' || !courseId || !ready) return
        skipped.current = []
        setPreviousId(null)
        setQuestion(null)
        loadNext()
    }, [kind, courseId, topicId, ready, loadNext])

    const openQuestion = useCallback((id) => run(() => apiGet(`/content-review/questions/${id}`), (data) => {
        setPreviousId(null)
        show(data.question)
    }), [run, show])

    useEffect(() => {
        if (singleId && ready) openQuestion(singleId)
    }, [singleId, ready, openQuestion])

    const skip = () => {
        skipped.current = [...skipped.current, question.id].slice(-50)
        setPreviousId(question.id)
        loadNext()
    }

    const decide = (body) => run(
        () => apiPost(`/content-review/questions/${question.id}`, { version: question.version, queue: queue(), ...body }),
        (data) => {
            const messages = { approved: 'Approved', corrected: 'Correction saved and approved', flagged: 'Passed to the admin' }
            toast.success(messages[data.action])
            setSummary((current) => ({ ...current, checkedByMe: current.checkedByMe + 1 }))
            if (singleId) {
                backToCourses()
                return
            }
            setPreviousId(question.id)
            showNext(data.next)
        }
    )

    const startEditing = () => {
        setNote(null)
        setDraft({
            prompt: question.prompt,
            explanation: question.explanation,
            ...(question.options && { options: question.options, ...(question.correctIndex >= 0 && { correctIndex: question.correctIndex }) }),
            ...(question.answerMode === 'text' && { answerText: question.answerText }),
        })
    }

    const chooseCourse = (id) => setParams(id ? { course: id } : {})
    const backToCourses = () => {
        requestNumber.current += 1
        setBusy(false)
        setQuestion(null)
        chooseCourse('')
        loadSummary()
    }

    if (loadError) {
        return (
            <div className="container-app py-12">
                <p role="alert" className="text-dark-200">{loadError}</p>
                <button type="button" onClick={loadSummary} className="btn-primary mt-4">Try again</button>
            </div>
        )
    }
    if (!summary) return <div className="container-app py-12 text-dark-300">Loading…</div>

    const course = summary.courses.find((item) => item.id === courseId)

    return (
        <div className="container-app max-w-5xl py-10">
            <h1 className="text-3xl font-bold text-dark-50">Check content</h1>
            <p className="mt-2 max-w-2xl leading-7 text-dark-300">
                Read each question or lesson. Approve it if everything is right, or correct it first. Changes go live straight away.
            </p>
            {ready && !editingName && (
                <p className="mt-3 text-sm text-dark-400">
                    Checking as <strong className="text-dark-100">{summary.reviewerName}</strong>{' '}
                    <button type="button" onClick={() => setEditingName(true)} className="ml-1 text-primary-300 underline">Change name</button>
                    <span className="ml-3">Checked by you: {summary.checkedByMe.toLocaleString()}</span>
                </p>
            )}

            <div className="mt-8">
                {!ready || editingName ? (
                    <NameForm
                        initialName={summary.reviewerName}
                        onSaved={(reviewerName) => { setSummary((current) => ({ ...current, reviewerName })); setEditingName(false) }}
                        onCancel={ready ? () => setEditingName(false) : null}
                    />
                ) : !courseId && !singleId && !lessonId ? (
                    <>
                        <div role="group" aria-label="What to check" className="mb-6 flex gap-2">
                            {[['questions', 'Questions'], ['lessons', 'Lessons']].map(([value, label]) => (
                                <button key={value} type="button" aria-pressed={kind === value} onClick={() => setParams(value === 'lessons' ? { kind: 'lessons' } : {})} className={`rounded-xl px-4 py-2 text-sm font-medium ${kind === value ? 'bg-primary-500/20 text-primary-200' : 'bg-dark-900 text-dark-400 hover:text-dark-100'}`}>{label}</button>
                            ))}
                        </div>
                        <CourseList courses={summary.courses} kind={kind} onChoose={(id) => setParams({ ...(kind === 'lessons' && { kind }), course: id })} />
                    </>
                ) : kind === 'lessons' ? (
                    <LessonCheck
                        course={course}
                        lessonId={lessonId}
                        onOpen={(id) => setParams({ kind, ...(courseId && { course: courseId }), lesson: id })}
                        onList={() => setParams({ kind, ...(courseId && { course: courseId }) })}
                        onCourses={() => { setParams({ kind }); loadSummary() }}
                        onChecked={() => setSummary((current) => ({ ...current, checkedByMe: current.checkedByMe + 1 }))}
                    />
                ) : (
                    <>
                        <div className="flex flex-wrap items-end justify-between gap-4">
                            <div>
                                <button type="button" onClick={backToCourses} className="flex items-center gap-2 text-sm text-primary-300"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> All courses</button>
                                <h2 className="mt-2 text-xl font-semibold text-dark-50">{course ? course.title : question?.course || 'One question'}</h2>
                            </div>
                            {course && <div className="w-full sm:w-72">
                                <label htmlFor="review-topic" className="text-sm text-dark-400">Topic</label>
                                <select id="review-topic" className="input mt-1" value={topicId} onChange={(event) => setParams({ course: courseId, ...(event.target.value && { topic: event.target.value }) })}>
                                    <option value="">All topics</option>
                                    {course.topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.title}</option>)}
                                </select>
                            </div>}
                        </div>

                        <div className="mt-5 flex min-h-6 items-center justify-between gap-4 text-sm text-dark-400">
                            <span aria-live="polite">{busy && !question ? 'Loading…' : course ? `${remaining.toLocaleString()} left to check here` : ''}</span>
                            {previousId && <button type="button" disabled={busy} onClick={() => openQuestion(previousId)} className="text-primary-300 underline">Back to the last question</button>}
                        </div>

                        {question ? (
                            <article className="solid-card mt-3 p-5 sm:p-7" aria-busy={busy}>
                                <h2 ref={headingRef} tabIndex="-1" className="mb-4 text-sm text-dark-400 outline-none">
                                    {question.topic}{question.level && ` · ${question.level}`}
                                </h2>
                                {question.reportReasons.length > 0 && (
                                    <p className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-100">
                                        This question has been reported: {question.reportReasons.map((reason) => REPORT_REASONS[reason] || REPORT_REASONS.other).join('; ')}.
                                    </p>
                                )}
                                {question.imageUrl && <img src={question.imageUrl} alt={question.imageAlt || 'Picture used in this question'} className="mb-5 max-h-96 max-w-full rounded-xl bg-white" />}

                                {draft ? <QuestionEdit question={question} draft={draft} setDraft={setDraft} /> : <QuestionView question={question} />}

                                {question.source && (
                                    <a href={question.source.url} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 text-sm text-primary-300 underline">
                                        Source: {question.source.title} <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span>
                                    </a>
                                )}

                                {note !== null ? (
                                    <FlagForm note={note} setNote={setNote} busy={busy} onSend={() => decide({ decision: 'flag', note })} />
                                ) : (
                                    <div className="mt-7 flex flex-wrap gap-3 border-t border-dark-700 pt-5">
                                        {draft ? (
                                            <>
                                                <button type="button" disabled={busy} onClick={() => decide({ decision: 'approve', edits: draft })} className="btn-primary"><Check className="h-4 w-4" aria-hidden="true" /> Save and approve</button>
                                                <button type="button" disabled={busy} onClick={() => setDraft(null)} className="btn-secondary">Cancel</button>
                                            </>
                                        ) : (
                                            <>
                                                <button type="button" disabled={busy || (question.options !== null && question.correctIndex < 0)} onClick={() => decide({ decision: 'approve' })} className="btn-primary"><Check className="h-4 w-4" aria-hidden="true" /> Approve</button>
                                                <button type="button" disabled={busy} onClick={startEditing} className="btn-secondary"><Pencil className="h-4 w-4" aria-hidden="true" /> Edit</button>
                                                <button type="button" disabled={busy} onClick={() => setNote('')} className="btn-secondary"><Flag className="h-4 w-4" aria-hidden="true" /> Pass to the admin</button>
                                                {course && <button type="button" disabled={busy} onClick={skip} className="btn-secondary"><SkipForward className="h-4 w-4" aria-hidden="true" /> Skip</button>}
                                            </>
                                        )}
                                    </div>
                                )}
                            </article>
                        ) : !busy && course && (
                            <div className="solid-card mt-3 p-8 text-center">
                                <p className="text-lg text-dark-100">{remaining > 0 ? 'You have skipped the questions that are left.' : 'Everything here has been checked.'}</p>
                                {remaining > 0
                                    ? <button type="button" onClick={() => { skipped.current = []; loadNext() }} className="btn-primary mt-4">Go through them again</button>
                                    : <button type="button" onClick={backToCourses} className="btn-primary mt-4">Choose another course</button>}
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    )
}

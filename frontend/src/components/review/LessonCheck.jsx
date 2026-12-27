import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, Flag, Pencil, Plus, Trash2, Undo2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { apiGet, apiPost, getUserMessage } from '../../lib/api'
import LessonBlock from '../lesson/LessonBlock'
import FlagForm from './FlagForm'

const STATUS = {
    waiting: { label: 'To check', className: 'text-amber-200' },
    approved: { label: 'Approved', className: 'text-emerald-300' },
    flagged: { label: 'Passed to the admin', className: 'text-dark-400' },
}

function LessonList({ course, onOpen, onCourses }) {
    const [lessons, setLessons] = useState(null)
    const [error, setError] = useState('')
    const courseId = course?.id

    useEffect(() => {
        if (!courseId) return undefined
        let current = true
        apiGet(`/content-review/lessons?trackId=${encodeURIComponent(courseId)}`)
            .then((data) => { if (current) setLessons(data.lessons) })
            .catch((failure) => { if (current) setError(getUserMessage(failure)) })
        return () => { current = false }
    }, [courseId])

    const topics = []
    for (const lesson of lessons || []) {
        const last = topics[topics.length - 1]
        if (last?.id === lesson.topic.id) last.lessons.push(lesson)
        else topics.push({ ...lesson.topic, lessons: [lesson] })
    }

    return (
        <>
            <button type="button" onClick={onCourses} className="flex items-center gap-2 text-sm text-primary-300"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> All courses</button>
            <h2 className="mt-2 text-xl font-semibold text-dark-50">{course?.title || 'Course not found'}</h2>
            {error ? <p role="alert" className="mt-6 text-dark-200">{error}</p> : course && !lessons ? <p className="mt-6 text-dark-400">Loading…</p> : topics.map((topic) => (
                <section key={topic.id} className="mt-7">
                    <h3 className="font-semibold text-dark-200">{topic.title}</h3>
                    <ul className="mt-3 space-y-2">
                        {topic.lessons.map((lesson) => (
                            <li key={lesson.id}>
                                <button type="button" onClick={() => onOpen(lesson.id)} className="solid-card flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 p-4 text-left transition-colors hover:border-primary-500/50">
                                    <span className="text-dark-50">{lesson.title}</span>
                                    <span className={`text-sm ${STATUS[lesson.status].className}`}>
                                        {STATUS[lesson.status].label}{lesson.reviewedBy && ` by ${lesson.reviewedBy}`}
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </>
    )
}

const isList = (kind) => kind === 'lines' || kind === 'fixed'

// A name such as "model.text" is a part inside another part.
const read = (block, name) => name.split('.').reduce((value, key) => value?.[key], block)
function write(block, name, value) {
    const [outer, inner] = name.split('.')
    return { ...block, [outer]: inner ? { ...block[outer], [inner]: value } : value }
}

function BlockEditor({ id, part, fields, onChange, onDone, onRemove, onAdd }) {
    const set = (name, value) => onChange(write(part.block, name, value))
    return (
        <div className="mb-6 space-y-4 rounded-xl border border-primary-500/50 bg-dark-900/60 p-4">
            {fields.map(({ name, kind, label }, position) => {
                const fieldId = `${id}-${name}`
                const value = read(part.block, name)
                if (kind === 'choice') {
                    return (
                        <div key={name}>
                            <label htmlFor={fieldId} className="text-sm font-semibold text-dark-300">{label}</label>
                            <select id={fieldId} className="input mt-2" value={value} onChange={(event) => set(name, Number(event.target.value))}>
                                {part.block.options.map((option, index) => <option key={index} value={index}>{option}</option>)}
                            </select>
                        </div>
                    )
                }
                const text = isList(kind) ? (value || []).join('\n') : value || ''
                return (
                    <div key={name}>
                        <label htmlFor={fieldId} className="text-sm font-semibold text-dark-300">{label}</label>
                        <textarea
                            id={fieldId}
                            autoFocus={position === 0}
                            rows={Math.min(16, Math.max(2, Math.ceil(text.length / 80) + text.split('\n').length))}
                            spellCheck={kind !== 'code'}
                            className={`input mt-2 ${kind === 'code' ? 'overflow-x-auto whitespace-pre font-mono text-sm' : ''}`}
                            value={text}
                            onChange={(event) => set(name, isList(kind) ? event.target.value.split('\n') : event.target.value)}
                        />
                    </div>
                )
            })}
            <div className="flex flex-wrap gap-2">
                <button type="button" onClick={onDone} className="btn-primary px-3 py-2 text-sm">Done</button>
                <button type="button" onClick={onAdd} className="btn-secondary px-3 py-2 text-sm"><Plus className="h-4 w-4" aria-hidden="true" /> Add a paragraph below</button>
                <button type="button" onClick={onRemove} className="btn-secondary px-3 py-2 text-sm"><Trash2 className="h-4 w-4" aria-hidden="true" /> Remove this part</button>
            </div>
        </div>
    )
}

const toParts = (lesson) => lesson.blocks.map((block, from) => ({ key: `stored-${from}`, from, block, removed: false }))
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function LessonEditor({ lessonId, courseId, onOpen, onList, onChecked }) {
    const [lesson, setLesson] = useState(null)
    const [error, setError] = useState('')
    const [title, setTitle] = useState('')
    const [summary, setSummary] = useState('')
    const [parts, setParts] = useState([])
    const [editing, setEditing] = useState(null)
    const [note, setNote] = useState(null)
    const [busy, setBusy] = useState(false)
    const added = useRef(0)
    const headingRef = useRef(null)

    const show = useCallback((next) => {
        setLesson(next)
        setTitle(next.title)
        setSummary(next.summary)
        setParts(toParts(next))
        setEditing(null)
        setNote(null)
    }, [])

    useEffect(() => {
        let current = true
        setLesson(null)
        setError('')
        apiGet(`/content-review/lessons/${lessonId}`)
            .then((data) => {
                if (!current) return
                show(data.lesson)
                window.scrollTo?.({ top: 0 })
                window.requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }))
            })
            .catch((failure) => { if (current) setError(getUserMessage(failure)) })
        return () => { current = false }
    }, [lessonId, show])

    const blocksChanged = Boolean(lesson) && parts.some((part) => part.removed || part.from === null || !same(part.block, lesson.blocks[part.from]))
    const changed = Boolean(lesson) && (blocksChanged || title !== lesson.title || summary !== lesson.summary)

    useEffect(() => {
        if (!changed) return undefined
        const warn = (event) => { event.preventDefault() }
        window.addEventListener('beforeunload', warn)
        return () => window.removeEventListener('beforeunload', warn)
    }, [changed])

    const back = () => {
        if (changed && !window.confirm('Leave without saving your changes?')) return
        onList()
    }

    if (error) {
        return (
            <>
                <p role="alert" className="text-dark-200">{error}</p>
                <button type="button" onClick={onList} className="btn-secondary mt-4">Back</button>
            </>
        )
    }
    if (!lesson) return <p className="text-dark-400">Loading…</p>

    const update = (key, changes) => setParts((current) => current.map((part) => (part.key === key ? { ...part, ...changes } : part)))
    const addAfter = (key) => {
        const part = { key: `new-${added.current++}`, from: null, block: { type: 'paragraph', content: '' }, removed: false }
        setParts((current) => current.flatMap((item) => (item.key === key ? [item, part] : [item])))
        setEditing(part.key)
    }
    const remove = (part) => {
        setEditing(null)
        if (part.from === null) setParts((current) => current.filter((item) => item.key !== part.key))
        else update(part.key, { removed: true })
    }

    const edits = () => ({
        ...(title !== lesson.title && { title }),
        ...(summary !== lesson.summary && { summary }),
        ...(blocksChanged && {
            blocks: parts.filter((part) => !part.removed).map((part) => {
                if (part.from === null) return { from: null, fields: { content: part.block.content } }
                const stored = lesson.blocks[part.from]
                const fields = Object.fromEntries((lesson.editableFields[stored.type] || [])
                    .filter(({ name }) => !same(read(part.block, name), read(stored, name)))
                    .map(({ name }) => [name, read(part.block, name)]))
                return Object.keys(fields).length ? { from: part.from, fields } : { from: part.from }
            }),
        }),
    })

    const decide = async (body) => {
        setBusy(true)
        try {
            const data = await apiPost(`/content-review/lessons/${lesson.id}`, { version: lesson.version, ...body })
            const messages = { approved: 'Lesson approved', corrected: 'Corrections saved and lesson approved', saved: 'Changes saved', flagged: 'Passed to the admin' }
            toast.success(messages[data.action])
            if (data.action === 'saved') {
                show(data.lesson)
                return
            }
            onChecked()
            // Opened on its own (from a report), so go back instead of on.
            if (courseId && data.nextLessonId) onOpen(data.nextLessonId)
            else onList()
        } catch (failure) {
            toast.error(getUserMessage(failure), { duration: 7000 })
        } finally {
            setBusy(false)
        }
    }

    return (
        <>
            <button type="button" onClick={back} className="flex items-center gap-2 text-sm text-primary-300"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> {courseId ? 'All lessons in this course' : 'Back'}</button>
            <p className="mt-4 text-sm text-dark-400">
                {lesson.course} · {lesson.topic}{lesson.level && ` · ${lesson.level}`}{lesson.reviewedBy && ` · Approved by ${lesson.reviewedBy}`}
            </p>

            {editing === 'title' ? (
                <div className="mt-3 space-y-4 rounded-xl border border-primary-500/50 bg-dark-900/60 p-4">
                    <div>
                        <label htmlFor="lesson-title" className="text-sm font-semibold text-dark-300">Lesson title</label>
                        <input id="lesson-title" className="input mt-2" maxLength={200} autoFocus value={title} onChange={(event) => setTitle(event.target.value)} />
                    </div>
                    <div>
                        <label htmlFor="lesson-summary" className="text-sm font-semibold text-dark-300">Summary</label>
                        <textarea id="lesson-summary" rows={3} className="input mt-2" maxLength={1000} value={summary} onChange={(event) => setSummary(event.target.value)} />
                    </div>
                    <button type="button" onClick={() => setEditing(null)} className="btn-primary px-3 py-2 text-sm">Done</button>
                </div>
            ) : (
                <div className="mt-1 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                        <h2 ref={headingRef} tabIndex="-1" className="text-2xl font-bold text-dark-50 outline-none">{title}</h2>
                        {summary && <p className="mt-2 leading-7 text-dark-300">{summary}</p>}
                    </div>
                    <button type="button" onClick={() => setEditing('title')} aria-label="Edit the title and summary" className="btn-secondary shrink-0 px-3 py-2 text-sm"><Pencil className="h-4 w-4" aria-hidden="true" /> Edit</button>
                </div>
            )}

            <article className="solid-card mt-6 p-4 sm:p-7">
                {parts.map((part, index) => {
                    const fields = lesson.editableFields[part.block.type] || []
                    if (part.removed) {
                        return (
                            <p key={part.key} className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-dark-600 p-3 text-sm text-dark-400">
                                This part will be removed.
                                <button type="button" onClick={() => update(part.key, { removed: false })} className="text-primary-300 underline">Keep it</button>
                            </p>
                        )
                    }
                    if (editing === part.key) {
                        return (
                            <BlockEditor
                                key={part.key}
                                id={part.key}
                                part={part}
                                fields={fields}
                                onChange={(block) => update(part.key, { block })}
                                onDone={() => setEditing(null)}
                                onRemove={() => remove(part)}
                                onAdd={() => addAfter(part.key)}
                            />
                        )
                    }
                    const partChanged = part.from === null || !same(part.block, lesson.blocks[part.from])
                    return (
                        <div key={part.key} className={`flex items-start gap-2 ${partChanged ? 'border-l-2 border-primary-400 pl-3' : ''}`}>
                            <div className="min-w-0 flex-1 [&_figure]:mx-0"><LessonBlock block={part.block} index={index} /></div>
                            {fields.length > 0 && (
                                <button type="button" onClick={() => setEditing(part.key)} aria-label={`Edit part ${index + 1}`} title="Edit this part" className="shrink-0 rounded-lg p-2 text-dark-400 hover:bg-dark-700 hover:text-dark-50">
                                    <Pencil className="h-4 w-4" aria-hidden="true" />
                                </button>
                            )}
                        </div>
                    )
                })}
            </article>

            {note !== null ? <FlagForm note={note} setNote={setNote} busy={busy} onSend={() => decide({ decision: 'flag', note })} /> : (
                <div className="mt-6 flex flex-wrap gap-3">
                    {changed ? (
                        <>
                            <button type="button" disabled={busy} onClick={() => decide({ decision: 'approve', edits: edits() })} className="btn-primary"><Check className="h-4 w-4" aria-hidden="true" /> Save and approve</button>
                            <button type="button" disabled={busy} onClick={() => decide({ decision: 'save', edits: edits() })} className="btn-secondary">Save and finish later</button>
                            <button type="button" disabled={busy} onClick={() => show(lesson)} className="btn-secondary"><Undo2 className="h-4 w-4" aria-hidden="true" /> Undo my changes</button>
                        </>
                    ) : (
                        <>
                            <button type="button" disabled={busy} onClick={() => decide({ decision: 'approve' })} className="btn-primary"><Check className="h-4 w-4" aria-hidden="true" /> Approve lesson</button>
                            <button type="button" disabled={busy} onClick={() => setNote('')} className="btn-secondary"><Flag className="h-4 w-4" aria-hidden="true" /> Pass to the admin</button>
                        </>
                    )}
                </div>
            )}
        </>
    )
}

export default function LessonCheck({ course, lessonId, onOpen, onList, onCourses, onChecked }) {
    return lessonId
        ? <LessonEditor lessonId={lessonId} courseId={course?.id} onOpen={onOpen} onList={onList} onChecked={onChecked} />
        : <LessonList course={course} onOpen={onOpen} onCourses={onCourses} />
}

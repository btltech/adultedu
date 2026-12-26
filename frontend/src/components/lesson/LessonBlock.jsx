import ZoomPicture from '../ZoomPicture'
import { useEffect, useRef, useState } from 'react'
import { BookOpenCheck, CheckCircle2, FileDown, Lightbulb, Mic, NotebookPen, Play, Square, Trash2, TriangleAlert } from 'lucide-react'
import { getLessonWidget } from './widgets'
import PythonProgram from './PythonProgram'
import { canRunPython } from '../../lib/python/pythonClient'

function WritingActivity({ block, activityId }) {
    const [response, setResponse] = useState('')
    const [checkedItems, setCheckedItems] = useState([])
    const checklist = Array.isArray(block.checklist) ? block.checklist : []
    const wordCount = response.trim() ? response.trim().split(/\s+/).length : 0

    function toggleChecklistItem(index) {
        setCheckedItems((current) => current.includes(index)
            ? current.filter((item) => item !== index)
            : [...current, index])
    }

    return (
        <section className="mb-8 rounded-[1.5rem] border border-primary-500/30 bg-primary-500/5 p-5 sm:p-6">
            <div className="mb-4 flex items-start gap-3">
                <NotebookPen className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary-300" aria-hidden="true" />
                <div>
                    <h3 className="text-lg font-semibold text-dark-50">{block.title || 'Try it yourself'}</h3>
                    {block.wordGuide && <p className="mt-1 text-sm text-dark-400">Suggested length: {block.wordGuide}</p>}
                </div>
            </div>
            <p className="mb-4 whitespace-pre-line leading-7 text-dark-200">{block.prompt}</p>
            <label className="sr-only" htmlFor={`writing-activity-${activityId}`}>Your writing</label>
            <textarea
                id={`writing-activity-${activityId}`}
                value={response}
                onChange={(event) => setResponse(event.target.value)}
                placeholder="Write your response here. It stays on this page and is not submitted or marked."
                className="min-h-44 w-full resize-y rounded-xl border border-dark-700 bg-dark-950/80 px-4 py-3 leading-7 text-dark-100 outline-none transition focus:border-primary-400 focus:ring-2 focus:ring-primary-500/30"
            />
            <p className="mt-2 text-right text-xs text-dark-500">{wordCount} words</p>
            {checklist.length > 0 && (
                <fieldset className="mt-5 border-t border-dark-700/80 pt-4">
                    <legend className="mb-3 text-sm font-semibold text-dark-100">Review your own writing</legend>
                    <div className="space-y-3">
                        {checklist.map((item, index) => (
                            <label key={item} className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-dark-300">
                                <input
                                    type="checkbox"
                                    checked={checkedItems.includes(index)}
                                    onChange={() => toggleChecklistItem(index)}
                                    className="mt-1 h-4 w-4 rounded border-dark-600 bg-dark-900 text-primary-500 focus:ring-primary-500"
                                />
                                <span>{item}</span>
                            </label>
                        ))}
                    </div>
                    {checkedItems.length === checklist.length && (
                        <p className="mt-4 flex items-center gap-2 text-sm text-accent-300"><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> You have completed your self-review.</p>
                    )}
                </fieldset>
            )}
        </section>
    )
}

function ImageInferenceActivity({ block, activityId }) {
    const [selected, setSelected] = useState(null)
    const [checked, setChecked] = useState(false)
    const options = Array.isArray(block.options) ? block.options : []
    const correctIndex = Number.isInteger(block.correctIndex) ? block.correctIndex : null
    const isCorrect = checked && selected === correctIndex

    return (
        <section className="mb-8 rounded-[1.5rem] border border-accent-500/30 bg-accent-500/5 p-5 sm:p-6">
            <div className="mb-4 flex items-start gap-3">
                <BookOpenCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-accent-300" aria-hidden="true" />
                <div>
                    <h3 className="text-lg font-semibold text-dark-50">{block.title || 'Read the image'}</h3>
                    <p className="mt-1 text-sm text-dark-400">Use the visual and the accompanying text.</p>
                </div>
            </div>
            <figure className="mb-5 overflow-hidden rounded-xl border border-dark-700 bg-dark-950/80 p-3">
                <img src={block.imageSrc} alt={block.imageAlt || ''} className="mx-auto max-h-96 w-full rounded-lg object-contain" />
                {block.imageAlt && <figcaption className="mt-3 text-sm leading-6 text-dark-400">Image description: {block.imageAlt}</figcaption>}
            </figure>
            {block.supportingText && <p className="mb-4 rounded-xl bg-dark-900/70 p-4 leading-7 text-dark-200">{block.supportingText}</p>}
            <p className="mb-4 font-medium leading-7 text-dark-100">{block.prompt}</p>
            <div className="space-y-3" role="radiogroup" aria-label={block.prompt}>
                {options.map((option, index) => (
                    <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={selected === index}
                        disabled={checked}
                        onClick={() => setSelected(index)}
                        className={`w-full rounded-xl border p-4 text-left text-sm leading-6 transition ${selected === index
                            ? 'border-accent-400 bg-accent-500/15 text-dark-50'
                            : 'border-dark-700 bg-dark-900/60 text-dark-200 hover:border-dark-500'} ${checked && index === correctIndex ? 'border-accent-400 bg-accent-500/15' : ''}`}
                    >
                        <span className="mr-3 font-semibold text-accent-300">{String.fromCharCode(65 + index)}.</span>{option}
                    </button>
                ))}
            </div>
            {!checked ? (
                <button type="button" className="btn-primary mt-5" disabled={selected === null} onClick={() => setChecked(true)}>Check answer</button>
            ) : (
                <div className={`mt-5 rounded-xl border p-4 ${isCorrect ? 'border-accent-500/30 bg-accent-500/10' : 'border-amber-500/30 bg-amber-500/10'}`} aria-live="polite">
                    <p className="font-semibold text-dark-50">{isCorrect ? 'Correct' : `The best answer is ${String.fromCharCode(65 + correctIndex)}.`}</p>
                    {block.explanation && <p className="mt-2 text-sm leading-6 text-dark-200">{block.explanation}</p>}
                </div>
            )}
        </section>
    )
}

function SpeakingActivity({ block, activityId }) {
    const [isRecording, setIsRecording] = useState(false)
    const [recordingUrl, setRecordingUrl] = useState(null)
    const [recordingError, setRecordingError] = useState(null)
    const [checkedItems, setCheckedItems] = useState([])
    const recorderRef = useRef(null)
    const streamRef = useRef(null)
    const recordingUrlRef = useRef(null)
    const checklist = Array.isArray(block.checklist) ? block.checklist : []

    useEffect(() => () => {
        if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current)
        streamRef.current?.getTracks().forEach((track) => track.stop())
    }, [])

    function stopStream() {
        streamRef.current?.getTracks().forEach((track) => track.stop())
        streamRef.current = null
    }

    async function startRecording() {
        setRecordingError(null)
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
            setRecordingError('Recording is not supported by this browser. You can still say your response aloud and use the checklist.')
            return
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
            const chunks = []
            const recorder = new MediaRecorder(stream)
            streamRef.current = stream
            recorderRef.current = recorder
            recorder.ondataavailable = (event) => {
                if (event.data.size > 0) chunks.push(event.data)
            }
            recorder.onstop = () => {
                stopStream()
                if (chunks.length > 0) {
                    if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current)
                    const url = URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }))
                    recordingUrlRef.current = url
                    setRecordingUrl(url)
                }
                setIsRecording(false)
            }
            recorder.start()
            setIsRecording(true)
        } catch {
            stopStream()
            setRecordingError('We could not access your microphone. Check your browser permission, or practise aloud without recording.')
        }
    }

    function stopRecording() {
        if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
    }

    function deleteRecording() {
        if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current)
        recordingUrlRef.current = null
        setRecordingUrl(null)
    }

    function toggleChecklistItem(index) {
        setCheckedItems((current) => current.includes(index)
            ? current.filter((item) => item !== index)
            : [...current, index])
    }

    return (
        <section className="mb-8 rounded-[1.5rem] border border-violet-500/30 bg-violet-500/5 p-5 sm:p-6">
            <div className="mb-4 flex items-start gap-3">
                <Mic className="mt-0.5 h-5 w-5 flex-shrink-0 text-violet-300" aria-hidden="true" />
                <div>
                    <h3 className="text-lg font-semibold text-dark-50">{block.title || 'Say it aloud'}</h3>
                    <p className="mt-1 text-sm text-dark-400">This is private practice. Your recording stays in this browser and is never uploaded or marked.</p>
                </div>
            </div>
            <p className="mb-3 whitespace-pre-line leading-7 text-dark-200">{block.prompt}</p>
            {block.timingGuide && <p className="mb-4 text-sm text-dark-400">Suggested speaking time: {block.timingGuide}</p>}
            <div className="flex flex-wrap gap-3">
                {!isRecording ? (
                    <button type="button" className="btn-primary" onClick={startRecording}><Mic className="mr-2 h-4 w-4" />Record practice</button>
                ) : (
                    <button type="button" className="btn-secondary" onClick={stopRecording}><Square className="mr-2 h-4 w-4" />Stop recording</button>
                )}
            </div>
            {recordingError && <p className="mt-3 text-sm leading-6 text-amber-300" role="status">{recordingError}</p>}
            {recordingUrl && (
                <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-dark-700 bg-dark-950/70 p-3">
                    <Play className="h-4 w-4 text-violet-300" aria-hidden="true" />
                    <audio className="min-w-0 flex-1" controls src={recordingUrl}>Your browser cannot play this recording.</audio>
                    <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={deleteRecording}><Trash2 className="mr-2 h-4 w-4" />Delete</button>
                </div>
            )}
            {checklist.length > 0 && (
                <fieldset className="mt-5 border-t border-dark-700/80 pt-4">
                    <legend className="mb-3 text-sm font-semibold text-dark-100">Review your spoken response</legend>
                    <div className="space-y-3">
                        {checklist.map((item, index) => (
                            <label key={item} className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-dark-300">
                                <input type="checkbox" checked={checkedItems.includes(index)} onChange={() => toggleChecklistItem(index)} className="mt-1 h-4 w-4 rounded border-dark-600 bg-dark-900 text-violet-500 focus:ring-violet-500" />
                                <span>{item}</span>
                            </label>
                        ))}
                    </div>
                </fieldset>
            )}
        </section>
    )
}

// Diagrams are drawn in dark ink on white, so they keep their white background on the dark page.
// On a phone they run edge to edge, to make the labels as big as possible.
function Figure({ block }) {
    return (
        <figure className="-mx-4 mb-6 border-y border-dark-800/80 bg-white px-1 py-3 sm:mx-0 sm:rounded-[1.5rem] sm:border sm:p-4">
            <ZoomPicture src={block.src} alt={block.alt || ''} width={block.width} height={block.height} lazy maxHeight="sm:max-h-[30rem]" />
            {block.caption && <figcaption className="mt-2 px-3 text-center text-sm leading-6 text-slate-700">{block.caption}</figcaption>}
        </figure>
    )
}

// Verse and quoted paragraphs: long lines wrap on a phone, and the wrapped part is set in so a line of verse still reads as one line.
function Passage({ content }) {
    const lines = content.split('\n')
    const hang = lines.length > 1 ? 1.5 : 0
    return (
        <div className="mb-6 rounded-[1.5rem] border border-dark-800/80 bg-dark-950/95 p-5 text-base leading-relaxed text-dark-200 shadow-lg">
            {lines.map((line, index) => {
                const indent = Math.min(line.length - line.trimStart().length, 8) / 2
                return line.trim()
                    ? <p key={index} style={{ paddingLeft: `${indent + hang}em`, textIndent: `-${hang}em` }}>{line.trim()}</p>
                    : <div key={index} className="h-4" />
            })}
        </div>
    )
}

const PRACTICE_FILES = '/practice-files/'

// A file to download and work on, such as a spreadsheet with some figures in it.
function PracticeFile({ block }) {
    const path = String(block.file || '')
    const name = path.slice(PRACTICE_FILES.length)
    // Only our own files, so a lesson can never send a learner to download something from elsewhere.
    if (!path.startsWith(PRACTICE_FILES) || !/^[a-z0-9-]+\.(xlsx|docx|csv)$/.test(name)) return <p className="mb-5 text-base leading-8 text-dark-300">{block.content}</p>
    return (
        <div className="mb-6 rounded-[1.5rem] border border-accent-500/30 bg-accent-500/10 p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-dark-100">
                <FileDown className="h-4 w-4 text-accent-300" aria-hidden="true" />
                Practice file
            </div>
            <p className="leading-7 text-dark-200">{block.content}</p>
            <a href={path} download={name} className="btn-secondary mt-4 inline-flex items-center gap-2">
                Download {name}
            </a>
        </div>
    )
}

// Where a lesson's money, law or immigration facts come from, and when they were last checked.
// It is not read aloud, so the date can be updated without recording the lesson again.
function Sources({ block }) {
    return (
        <section aria-label="Sources for this lesson" className="mb-6 border-t border-dark-800 pt-5 text-sm leading-6 text-dark-300">
            <p><span className="font-semibold text-dark-100">Main facts last checked: {block.checked}.</span> {block.note}</p>
            <ul className="mt-2">
                {(block.items || []).map((item) => (
                    <li key={item.url}>
                        <a href={item.url} target="_blank" rel="noopener noreferrer" className="inline-block py-2.5 text-primary-300 underline underline-offset-4 hover:text-primary-200">
                            {item.title}<span className="sr-only"> (opens in a new tab)</span>
                        </a>
                    </li>
                ))}
            </ul>
        </section>
    )
}

export default function LessonBlock({ block, index }) {
    switch (block.type) {
        case 'heading':
            return <h2 className="lesson-block-heading">{block.content}</h2>
        case 'subheading':
            return <h3 className="lesson-block-subheading">{block.content}</h3>
        case 'paragraph':
            return <p className="mb-5 text-base leading-8 text-dark-300">{block.content}</p>
        case 'list':
            return (
                <ul className="mb-6 ml-1 space-y-3 text-dark-300">
                    {(block.items || []).map((item, i) => (
                        <li key={i} className="flex gap-3 leading-7">
                            <span className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-accent-300" />
                            <span>{item}</span>
                        </li>
                    ))}
                </ul>
            )
        case 'code':
            if (block.run && canRunPython()) return <PythonProgram key={block.content} code={block.content} />
            if (block.wrap) return <Passage content={block.content} />
            return (
                <pre className="mb-6 overflow-x-auto rounded-[1.5rem] border border-dark-800/80 bg-dark-950/95 p-5 text-sm shadow-lg">
                    <code className="text-sm text-dark-200">{block.content}</code>
                </pre>
            )
        case 'callout':
            {
                const calloutStyles = block.variant === 'tip'
                    ? {
                        className: 'lesson-callout border-accent-500/30 bg-accent-500/10',
                        icon: <Lightbulb className="h-4 w-4 text-accent-300" />,
                        label: 'Tip',
                    }
                    : block.variant === 'warning'
                        ? {
                            className: 'lesson-callout border-amber-500/30 bg-amber-500/10',
                            icon: <TriangleAlert className="h-4 w-4 text-amber-300" />,
                            label: 'Watch for this',
                        }
                        : {
                            className: 'lesson-callout border-primary-500/30 bg-primary-500/10',
                            icon: <NotebookPen className="h-4 w-4 text-primary-300" />,
                            label: 'Key idea',
                        }

                return (
                    <div className={calloutStyles.className}>
                        <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-dark-100">
                            {calloutStyles.icon}
                            {calloutStyles.label}
                        </div>
                        <p className="text-dark-200 leading-7">{block.content}</p>
                    </div>
                )
            }
        case 'figure':
            return <Figure block={block} />
        case 'file':
            return <PracticeFile block={block} />
        case 'sources':
            return <Sources block={block} />
        case 'interactive': {
            const Widget = getLessonWidget(block.widget)
            // An unrecognised widget name should cost the learner nothing.
            // Widgets come from a fixed list, so this is the same component each time.
            // eslint-disable-next-line react-hooks/static-components
            return Widget ? <Widget block={block} /> : null
        }
        case 'writing_activity':
            return <WritingActivity block={block} activityId={index} />
        case 'image_inference_activity':
            return <ImageInferenceActivity block={block} activityId={index} />
        case 'speaking_activity':
            return <SpeakingActivity block={block} activityId={index} />
        default:
            return <p className="mb-5 text-base leading-8 text-dark-300">{block.content || JSON.stringify(block)}</p>
    }
}

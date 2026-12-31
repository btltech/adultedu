import ZoomPicture from '../ZoomPicture'
import { useState } from 'react'
import { BookOpenCheck, FileDown, Lightbulb, NotebookPen, TriangleAlert } from 'lucide-react'
import { getLessonWidget } from './widgets'
import CodeExercise from './CodeExercise'
import ConversationActivity from './ConversationActivity'
import DigitalTask from './DigitalTask'
import Program from './Program'
import SpeakingActivity from './SpeakingActivity'
import WritingActivity from './WritingActivity'
import WrittenAnswer from './WrittenAnswer'
import { languageOf } from '../../lib/languages'
import { levelName } from '../../lib/levels'

/** What a lesson that serves two levels asks of each. */
function LevelGuide({ block }) {
    return (
        <section className="mb-8 rounded-[1.5rem] border border-primary-500/30 bg-primary-500/5 p-5" aria-label="What each level needs">
            <h2 className="text-base font-semibold text-dark-50">What each level needs</h2>
            <dl className="mt-3 space-y-3">
                {Object.entries(block.text || {}).map(([level, text]) => (
                    <div key={level} className="sm:flex sm:gap-4">
                        <dt className="w-20 shrink-0 font-semibold text-primary-300">{levelName(level)}</dt>
                        <dd className="leading-7 text-dark-200">{text}</dd>
                    </div>
                ))}
            </dl>
        </section>
    )
}

function LevelBadge({ level }) {
    return level ? <span className="ml-3 inline-block whitespace-nowrap rounded-full border border-primary-500/40 px-3 py-0.5 align-middle text-xs font-semibold text-primary-300">{levelName(level)}</span> : null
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

// Where the quotations in a lesson come from. Not read aloud, so it can be corrected without a new recording.
function QuoteSources({ block }) {
    return (
        <details className="mb-6 border-t border-dark-800 pt-4">
            <summary className="min-h-11 cursor-pointer py-2 font-semibold text-dark-100">Where to find the quotations</summary>
            <dl className="mt-2 space-y-3 leading-7">
                {(block.items || []).map(([place, quotes]) => (
                    <div key={place}>
                        <dt className="font-semibold text-dark-100">{place}</dt>
                        {quotes.map((quote) => <dd key={quote} className="text-dark-300">“{quote}”</dd>)}
                    </div>
                ))}
            </dl>
            {block.note && <p className="mt-3 text-sm leading-6 text-dark-300">{block.note}</p>}
        </details>
    )
}

export default function LessonBlock({ block, index, lessonId }) {
    switch (block.type) {
        case 'heading':
            return <h2 className="lesson-block-heading">{block.content}<LevelBadge level={block.level} /></h2>
        case 'levels':
            return <LevelGuide block={block} />
        case 'subheading':
            return <h3 className="lesson-block-subheading">{block.content}<LevelBadge level={block.level} /></h3>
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
            if (block.run && languageOf(block.language).canRun()) return <Program key={block.content} code={block.content} language={block.language} />
            if (block.wrap) return <Passage content={block.content} />
            return (
                <pre tabIndex={0} className="mb-6 overflow-x-auto rounded-[1.5rem] border border-dark-800/80 bg-dark-950/95 p-5 text-sm shadow-lg">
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
        case 'code_exercise':
            return <CodeExercise block={block} />
        case 'digital_task':
            return <DigitalTask block={block} taskId={index} lessonId={lessonId} />
        case 'written_answer':
            return <WrittenAnswer block={block} activityId={block.key || index} lessonId={lessonId} />
        case 'writing_activity':
            return <WritingActivity block={block} activityId={block.key || index} lessonId={lessonId} />
        case 'image_inference_activity':
            return <ImageInferenceActivity block={block} activityId={index} />
        case 'conversation_activity':
            return <ConversationActivity block={block} />
        case 'quote_sources':
            return <QuoteSources block={block} />
        case 'speaking_activity':
            return <SpeakingActivity block={block} activityId={index} />
        default:
            return <p className="mb-5 text-base leading-8 text-dark-300">{block.content || JSON.stringify(block)}</p>
    }
}

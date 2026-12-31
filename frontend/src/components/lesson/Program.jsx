import { useEffect, useId, useRef, useState } from 'react'
import { CheckCheck, Pencil, Play, RotateCcw, Square } from 'lucide-react'
import ExerciseResults from './ExerciseResults'
import { languageOf } from '../../lib/languages'

const BUTTON = 'min-h-11 px-4 py-2 text-sm'
const BOX = 'overflow-x-auto rounded-[1.5rem] border bg-dark-950/95 p-5 font-mono leading-5 text-dark-200 shadow-lg'

// Phones like to type curly quotes, which programs do not accept.
const straightQuotes = (text) => text.replace(/[“”]/g, '"').replace(/[‘’]/g, "'")

/** A program to run and change. With `checks`, it is an exercise to finish and check. */
export default function Program({ code: original, language, checks = null, onPass }) {
    const id = useId()
    const { run: runCode, stop: stopCode, messages, indentAfter, canEnd } = languageOf(language)
    const [code, setCode] = useState(original)
    const [editing, setEditing] = useState(!!checks)
    const [results, setResults] = useState(null)
    const [status, setStatus] = useState(null)
    const [output, setOutput] = useState('')
    const [typed, setTyped] = useState('')
    const [percent, setPercent] = useState(0)
    const [note, setNote] = useState('')
    const attempt = useRef(null)
    const answerRef = useRef(null)
    const editorRef = useRef(null)
    const busy = status === 'loading' || status === 'building' || status === 'running' || status === 'checking'

    // Leaving the lesson ends the program.
    useEffect(() => () => {
        if (attempt.current?.active) stopCode()
        attempt.current = null
    }, [stopCode])
    useEffect(() => { if (status === 'asking') answerRef.current?.focus() }, [status])
    useEffect(() => { if (editing && !checks) editorRef.current?.focus() }, [editing, checks])

    // Asking for an answer works by running the program again with every answer so far. The seed
    // stays the same, so the learner sees one program that carries on.
    async function run(answers = [], seed = Math.floor(Math.random() * 1e9), ended = false) {
        const mine = { active: true, answers, seed }
        attempt.current = mine
        let text = ''
        if (answers.length === 0) setOutput('')
        setTyped('')
        setNote('')
        setResults(null)
        setPercent(0)
        setStatus('loading')
        const result = await runCode({
            code,
            answers,
            seed,
            ...(ended && { ended }),
            ...progress(mine),
            onNote: (text) => { if (attempt.current === mine) setNote(text) },
            onStart: () => { if (attempt.current === mine) setStatus('running') },
            onOutput: (piece) => {
                text += piece
                if (attempt.current === mine) setOutput((shown) => (text.length > shown.length ? text : shown))
            },
        })
        mine.active = false
        if (attempt.current !== mine) return
        setOutput(text)
        setStatus(result)
    }

    const progress = (mine) => ({
        onProgress: (value) => { if (attempt.current === mine) setPercent(value) },
        onBuild: () => { if (attempt.current === mine) setStatus('building') },
    })

    async function check() {
        const mine = { active: true }
        attempt.current = mine
        setOutput('')
        setNote('')
        setResults(null)
        setPercent(0)
        setStatus('loading')
        const result = await runCode({ code, checks, ...progress(mine), onStart: () => { if (attempt.current === mine) setStatus('checking') } })
        mine.active = false
        if (attempt.current !== mine) return
        // A word here means that it stopped before it could check anything.
        if (!Array.isArray(result)) { setStatus(result); return }
        setResults(result)
        setStatus('checked')
        if (result.every((one) => one.ok)) onPass?.()
    }

    function answer(event) {
        event.preventDefault()
        run([...attempt.current.answers, typed], attempt.current.seed)
    }

    function change(event) {
        const { value } = event.target
        setCode(/[“”‘’]/.test(original) ? value : straightQuotes(value))
        setResults(null)
    }

    // Enter keeps the indent, and adds a step after a line that opens a block.
    function keepIndent(event) {
        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
        event.preventDefault()
        const { selectionStart: from, selectionEnd: to, value } = event.target
        const line = value.slice(value.lastIndexOf('\n', from - 1) + 1, from)
        const indent = line.match(/^ */)[0] + (line.trimEnd().endsWith(indentAfter) ? '    ' : '')
        event.target.setRangeText(`\n${indent}`, from, to, 'end')
        setCode(event.target.value)
    }

    function putBack() {
        setCode(original)
        setEditing(!!checks)
        setResults(null)
    }

    return (
        <div className="mb-6">
            {editing ? (
                <textarea
                    ref={editorRef}
                    aria-label={checks ? 'Your code' : 'Your version of the program'}
                    className={`${BOX} block w-full resize-y whitespace-pre border-primary-500/50 text-base sm:text-sm focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-500/30`}
                    rows={Math.max(4, code.split('\n').length + 1)}
                    value={code}
                    onChange={change}
                    onKeyDown={keepIndent}
                    spellCheck={false}
                    autoCapitalize="off"
                    autoCorrect="off"
                    autoComplete="off"
                />
            ) : (
                <pre tabIndex={0} className={`${BOX} border-dark-800/80 text-sm`}><code>{code}</code></pre>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
                {busy ? (
                    <button type="button" onClick={stopCode} className={`btn-secondary ${BUTTON}`}><Square className="h-4 w-4" aria-hidden="true" /> Stop</button>
                ) : (
                    <>
                        <button type="button" onClick={() => run()} className={`${checks ? 'btn-secondary' : 'btn-primary'} ${BUTTON}`}><Play className="h-4 w-4" aria-hidden="true" /> Run</button>
                        {checks && <button type="button" onClick={check} className={`btn-primary ${BUTTON}`}><CheckCheck className="h-4 w-4" aria-hidden="true" /> Check my code</button>}
                    </>
                )}
                {!editing && <button type="button" onClick={() => setEditing(true)} className={`btn-secondary ${BUTTON}`}><Pencil className="h-4 w-4" aria-hidden="true" /> Change it</button>}
                {((editing && !checks) || code !== original) && <button type="button" onClick={putBack} className={`btn-secondary ${BUTTON}`}><RotateCcw className="h-4 w-4" aria-hidden="true" /> {checks ? 'Start again' : 'Put it back'}</button>}
                <p role="status" className="min-w-0 flex-1 basis-48 text-sm text-dark-300">{messages[status]}{status === 'loading' && percent > 0 ? ` ${percent}%` : ''}</p>
            </div>

            {results && <ExerciseResults checks={checks} results={results} language={language} />}
            {output && (
                <section className="mt-3" aria-labelledby={`${id}-output`}>
                    <h4 id={`${id}-output`} className="mb-2 text-sm font-semibold text-accent-300">{status === 'mistake' ? 'The compiler found a mistake' : 'What your program printed'}</h4>
                    <pre tabIndex={0} aria-labelledby={`${id}-output`} className={`${BOX} max-h-96 text-sm overflow-y-auto border-accent-500/60`}>{output}</pre>
                </section>
            )}
            {note && (
                <section className="mt-3" aria-labelledby={`${id}-note`}>
                    <h4 id={`${id}-note`} className="mb-2 text-sm font-semibold text-amber-300">The compiler also noticed</h4>
                    <pre tabIndex={0} aria-labelledby={`${id}-note`} className={`${BOX} text-sm border-amber-500/40`}>{note}</pre>
                </section>
            )}
            {status === 'asking' && (
                <form onSubmit={answer} className="mt-3 flex flex-wrap items-end gap-2">
                    <div className="min-w-0 flex-1 basis-48">
                        <label htmlFor={`${id}-answer`} className="text-sm font-semibold text-dark-300">Type your answer</label>
                        <input
                            id={`${id}-answer`}
                            ref={answerRef}
                            className="input mt-2 font-mono"
                            value={typed}
                            onChange={(event) => setTyped(event.target.value)}
                            autoCapitalize="off"
                            autoCorrect="off"
                            autoComplete="off"
                            spellCheck={false}
                        />
                    </div>
                    <button type="submit" className="btn-primary px-4 py-3 text-sm">Enter</button>
                    {canEnd && <button type="button" onClick={() => run(attempt.current.answers, attempt.current.seed, true)} className="btn-secondary px-4 py-3 text-sm">No more to type</button>}
                </form>
            )}
        </div>
    )
}

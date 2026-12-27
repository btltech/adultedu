import { useEffect, useId, useRef, useState } from 'react'
import { CheckCheck, Pencil, Play, RotateCcw, Square } from 'lucide-react'
import ExerciseResults from './ExerciseResults'
import { runPython, stopPython } from '../../lib/python/pythonClient'

const MESSAGES = {
    loading: 'Getting Python ready…',
    running: 'Running…',
    asking: 'The program is waiting for you to type something.',
    done: 'Finished.',
    error: 'Python stopped at an error. The last line says what went wrong.',
    checking: 'Checking your code…',
    checked: '',
    'no-module': 'This page has only the modules that come with Python. Run this program on your own computer to use others.',
    offline: 'Programs on this page cannot reach the internet. Run this one on your own computer.',
    'too-much': 'Stopped, because the program printed too much. Check for a loop that never ends.',
    'too-long': 'Stopped after 10 seconds. Check for a loop that never ends.',
    stopped: 'Stopped.',
    failed: 'Python could not start. Check your connection, then press Run again. An up-to-date browser may also help.',
}

const BUTTON = 'min-h-11 px-4 py-2 text-sm'
const BOX = 'overflow-x-auto rounded-[1.5rem] border bg-dark-950/95 p-5 font-mono leading-5 text-dark-200 shadow-lg'

// Phones like to type curly quotes, which Python does not accept.
const straightQuotes = (text) => text.replace(/[“”]/g, '"').replace(/[‘’]/g, "'")

/** A program to run and change. With `checks`, it is an exercise to finish and check. */
export default function PythonProgram({ code: original, checks = null, onPass }) {
    const id = useId()
    const [code, setCode] = useState(original)
    const [editing, setEditing] = useState(!!checks)
    const [results, setResults] = useState(null)
    const [status, setStatus] = useState(null)
    const [output, setOutput] = useState('')
    const [typed, setTyped] = useState('')
    const attempt = useRef(null)
    const answerRef = useRef(null)
    const editorRef = useRef(null)
    const busy = status === 'loading' || status === 'running' || status === 'checking'

    // Leaving the lesson ends the program.
    useEffect(() => () => {
        if (attempt.current?.active) stopPython()
        attempt.current = null
    }, [])
    useEffect(() => { if (status === 'asking') answerRef.current?.focus() }, [status])
    useEffect(() => { if (editing && !checks) editorRef.current?.focus() }, [editing, checks])

    // input() works by running the program again with every answer so far. The seed
    // stays the same, so the learner sees one program that carries on.
    async function run(answers = [], seed = Math.floor(Math.random() * 1e9)) {
        const mine = { active: true, answers, seed }
        attempt.current = mine
        let text = ''
        if (answers.length === 0) setOutput('')
        setTyped('')
        setResults(null)
        setStatus('loading')
        const result = await runPython({
            code,
            answers,
            seed,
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

    async function check() {
        const mine = { active: true }
        attempt.current = mine
        setOutput('')
        setResults(null)
        setStatus('loading')
        const result = await runPython({ code, checks, onStart: () => { if (attempt.current === mine) setStatus('checking') } })
        mine.active = false
        if (attempt.current !== mine) return
        // A word here means that Python stopped before it could check anything.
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

    // Enter keeps the indent, and adds a step after a line that ends in a colon.
    function keepIndent(event) {
        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
        event.preventDefault()
        const { selectionStart: from, selectionEnd: to, value } = event.target
        const line = value.slice(value.lastIndexOf('\n', from - 1) + 1, from)
        const indent = line.match(/^ */)[0] + (line.trimEnd().endsWith(':') ? '    ' : '')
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
                <pre className={`${BOX} border-dark-800/80 text-sm`}><code>{code}</code></pre>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
                {busy ? (
                    <button type="button" onClick={stopPython} className={`btn-secondary ${BUTTON}`}><Square className="h-4 w-4" aria-hidden="true" /> Stop</button>
                ) : (
                    <>
                        <button type="button" onClick={() => run()} className={`${checks ? 'btn-secondary' : 'btn-primary'} ${BUTTON}`}><Play className="h-4 w-4" aria-hidden="true" /> Run</button>
                        {checks && <button type="button" onClick={check} className={`btn-primary ${BUTTON}`}><CheckCheck className="h-4 w-4" aria-hidden="true" /> Check my code</button>}
                    </>
                )}
                {!editing && <button type="button" onClick={() => setEditing(true)} className={`btn-secondary ${BUTTON}`}><Pencil className="h-4 w-4" aria-hidden="true" /> Change it</button>}
                {((editing && !checks) || code !== original) && <button type="button" onClick={putBack} className={`btn-secondary ${BUTTON}`}><RotateCcw className="h-4 w-4" aria-hidden="true" /> {checks ? 'Start again' : 'Put it back'}</button>}
                <p role="status" className="min-w-0 flex-1 basis-48 text-sm text-dark-300">{MESSAGES[status]}</p>
            </div>

            {results && <ExerciseResults checks={checks} results={results} />}
            {output && (
                <section className="mt-3" aria-labelledby={`${id}-output`}>
                    <h4 id={`${id}-output`} className="mb-2 text-sm font-semibold text-accent-300">What your program printed</h4>
                    <pre tabIndex={0} aria-labelledby={`${id}-output`} className={`${BOX} max-h-96 text-sm overflow-y-auto border-accent-500/60`}>{output}</pre>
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
                </form>
            )}
        </div>
    )
}

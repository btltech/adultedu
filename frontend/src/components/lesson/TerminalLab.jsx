import { useMemo, useRef, useState } from 'react'
import { createShell } from '../../lib/terminal/shell'

const tidy = (text) => String(text).trim().toLowerCase().replace(/\s+/g, ' ')

/**
 * A pretend command line with tasks. Learners explore made-up files and type
 * what they found, so any set of commands that reaches the answer is fine.
 */
export default function TerminalLab({ block = {} }) {
    const tasks = Array.isArray(block.tasks) ? block.tasks : []
    const shell = useMemo(() => createShell({ files: block.files, modes: block.modes, home: block.home, user: block.user, cloud: block.cloud }), [block])
    const [cwd, setCwd] = useState(block.start || shell.home)
    const [history, setHistory] = useState([])
    const [line, setLine] = useState('')
    const [back, setBack] = useState(0)
    const [answers, setAnswers] = useState({})
    const [results, setResults] = useState({})
    const [hints, setHints] = useState([])
    const screen = useRef(null)

    if (!block.files || !tasks.length) return null

    const prompt = (path) => `${shell.user}:${path === shell.home ? '~' : path.startsWith(`${shell.home}/`) ? `~${path.slice(shell.home.length)}` : path}$`
    const typed = history.map((entry) => entry.line).filter(Boolean)
    const solved = tasks.filter((task, i) => results[i] === true).length

    function submit(event) {
        event.preventDefault()
        const result = shell.run(line, cwd)
        setHistory(result.clear ? [] : [...history, { at: prompt(cwd), line, output: result.output }].slice(-60))
        setCwd(result.cwd)
        setLine('')
        setBack(0)
        requestAnimationFrame(() => { if (screen.current) screen.current.scrollTop = screen.current.scrollHeight })
    }

    function recall(event) {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
        event.preventDefault()
        const next = Math.max(0, Math.min(typed.length, back + (event.key === 'ArrowUp' ? 1 : -1)))
        setBack(next)
        setLine(next ? typed[typed.length - next] : '')
    }

    function check(event, i) {
        event.preventDefault()
        const accepted = [].concat(tasks[i].answer).map(tidy)
        setResults((all) => ({ ...all, [i]: accepted.includes(tidy(answers[i] || '')) }))
    }

    return (
        <section className="my-8 rounded-3xl border border-dark-700 bg-dark-900/40 p-5" aria-label={block.title || 'Practice command line'}>
            <span className="badge badge-primary">Try it</span>
            <h3 className="mt-3 text-lg font-semibold text-dark-50">{block.title || 'Practice command line'}</h3>
            {block.intro && <p className="mt-1 leading-7 text-dark-300">{block.intro}</p>}
            <p className="mt-1 text-sm leading-6 text-dark-300">This is a pretend computer. Nothing you type can harm your own device. Type help to see the commands.</p>

            <div className="mt-4 rounded-2xl border border-dark-700 bg-dark-950 p-3 font-mono text-sm">
                <div ref={screen} role="log" aria-label="Command line output" tabIndex={0} className="max-h-72 min-h-24 overflow-auto">
                    {history.map((entry, i) => (
                        <div key={i} className="mb-2">
                            <p className="whitespace-pre-wrap break-words text-dark-100"><span className="text-accent-300">{entry.at}</span> {entry.line}</p>
                            {entry.output && <pre className="whitespace-pre-wrap text-dark-200 [overflow-wrap:anywhere]">{entry.output}</pre>}
                        </div>
                    ))}
                </div>
                <form onSubmit={submit} className="mt-2 border-t border-dark-700 pt-3">
                    <label className="block break-words text-accent-300" htmlFor={`command-${block.title}`}>{prompt(cwd)}<span className="sr-only"> Type a command</span></label>
                    <div className="mt-2 flex gap-2">
                        <input
                            id={`command-${block.title}`}
                            value={line}
                            onChange={(event) => setLine(event.target.value)}
                            onKeyDown={recall}
                            autoCapitalize="none"
                            autoComplete="off"
                            autoCorrect="off"
                            spellCheck="false"
                            className="min-h-11 min-w-0 flex-1 rounded-xl border border-dark-700 bg-dark-900 px-3 text-base text-dark-50"
                        />
                        <button type="submit" className="btn-primary min-h-11">Run</button>
                    </div>
                </form>
            </div>

            <ol className="mt-5 space-y-4">
                {tasks.map((task, i) => (
                    <li key={i} className="rounded-2xl border border-dark-700 p-4">
                        <form onSubmit={(event) => check(event, i)}>
                            <label className="block leading-7 text-dark-100" htmlFor={`task-${block.title}-${i}`}>{i + 1}. {task.ask}</label>
                            <div className="mt-2 flex flex-wrap gap-2">
                                <input
                                    id={`task-${block.title}-${i}`}
                                    value={answers[i] || ''}
                                    onChange={(event) => { setAnswers({ ...answers, [i]: event.target.value }); setResults({ ...results, [i]: undefined }) }}
                                    autoCapitalize="none"
                                    autoComplete="off"
                                    spellCheck="false"
                                    className="min-h-11 min-w-0 flex-1 rounded-xl border border-dark-700 bg-dark-900 px-3 text-base text-dark-50"
                                />
                                <button type="submit" className="btn-secondary min-h-11">Check</button>
                                {!hints.includes(i) && <button type="button" className="min-h-11 px-3 text-sm text-primary-300 underline" onClick={() => setHints([...hints, i])}>Show a hint</button>}
                            </div>
                        </form>
                        {hints.includes(i) && <p className="mt-2 leading-7 text-dark-200">Try: <code className="font-mono text-dark-50 [overflow-wrap:anywhere]">{task.hint}</code></p>}
                        <p role="status" className="mt-2 text-dark-100">{results[i] === true ? `Right. ${task.why || ''}` : results[i] === false ? 'Not yet. Look at the output again, or use the hint.' : ''}</p>
                    </li>
                ))}
            </ol>
            <p className="mt-4 text-dark-200">{solved} of {tasks.length} done</p>
        </section>
    )
}

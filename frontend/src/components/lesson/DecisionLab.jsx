import { useState } from 'react'

/**
 * Short cases to judge, such as a suspicious message. The learner checks the
 * details, makes one decision for each case and is told why at once. Nothing
 * in a case is a live link: addresses are shown as plain text on purpose.
 */
export default function DecisionLab({ block = {} }) {
    const cases = Array.isArray(block.cases) ? block.cases : []
    const choices = Array.isArray(block.choices) ? block.choices : []
    const [current, setCurrent] = useState(0)
    const [opened, setOpened] = useState([])
    const [picks, setPicks] = useState({})

    if (!cases.length || choices.length < 2) return null

    const item = cases[current]
    const details = item.details || []
    const picked = picks[current]
    const answered = picked !== undefined
    const right = picked === item.answer
    const done = Object.keys(picks).length
    const score = cases.filter((one, i) => picks[i] === one.answer).length
    const showDetails = opened.includes(current) || answered

    function restart() {
        setCurrent(0)
        setOpened([])
        setPicks({})
    }

    return (
        <section className="my-8 rounded-3xl border border-dark-700 bg-dark-900/40 p-5" aria-label={block.title || 'Practice activity'}>
            <span className="badge badge-primary">Try it</span>
            <h3 className="mt-3 text-lg font-semibold text-dark-50">{block.title || 'What would you do?'}</h3>
            {block.intro && <p className="mt-1 leading-7 text-dark-300">{block.intro}</p>}

            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Choose a case">
                {cases.map((one, i) => {
                    const state = picks[i] === undefined ? 'not answered yet' : picks[i] === one.answer ? 'right' : 'look again'
                    const mark = picks[i] === undefined ? '' : picks[i] === one.answer ? ' ✓' : ' ✗'
                    return (
                        <button
                            key={i}
                            type="button"
                            onClick={() => setCurrent(i)}
                            aria-current={i === current ? 'true' : undefined}
                            aria-label={`Case ${i + 1}, ${state}`}
                            className={`min-h-11 min-w-11 rounded-xl border px-3 text-sm font-semibold ${i === current ? 'border-primary-400 bg-primary-500/20 text-dark-50' : 'border-dark-700 text-dark-200'}`}
                        >
                            {i + 1}{mark}
                        </button>
                    )
                })}
            </div>

            <div className="mt-4 rounded-2xl border border-dark-700 bg-dark-950/60 p-4">
                <p className="text-sm text-dark-300">Case {current + 1} of {cases.length}</p>
                <h4 className="mt-1 font-semibold text-dark-50">{item.title}</h4>
                {(item.text || []).map((line, i) => <p key={i} className="mt-2 leading-7 text-dark-200">{line}</p>)}
                {details.length > 0 && (showDetails ? (
                    <dl className="mt-4 space-y-2 border-t border-dark-700 pt-3">
                        {details.map((detail) => (
                            <div key={detail.label}>
                                <dt className="text-sm text-dark-300">{detail.label}</dt>
                                <dd className="break-words text-dark-50 [overflow-wrap:anywhere]">{detail.text}</dd>
                            </div>
                        ))}
                    </dl>
                ) : (
                    <button type="button" className="btn-secondary mt-4 min-h-11" onClick={() => setOpened((list) => [...list, current])}>
                        Check the details
                    </button>
                ))}
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-2" role="group" aria-label="Your decision">
                {choices.map((choice, i) => {
                    const look = !answered ? 'border-dark-700 text-dark-100 hover:border-primary-400'
                        : i === item.answer ? 'border-accent-500 bg-accent-500/15 text-dark-50'
                            : i === picked ? 'border-amber-500 bg-amber-500/10 text-dark-50'
                                : 'border-dark-800 text-dark-300'
                    return (
                        <button
                            key={choice}
                            type="button"
                            disabled={answered}
                            onClick={() => setPicks((all) => ({ ...all, [current]: i }))}
                            className={`min-h-11 rounded-xl border px-4 py-3 text-left font-medium ${look}`}
                        >
                            {choice}
                        </button>
                    )
                })}
            </div>

            <div role="status" aria-live="polite">
                {answered && (
                    <div className={`mt-4 rounded-2xl border p-4 ${right ? 'border-accent-500/40 bg-accent-500/10' : 'border-amber-500/40 bg-amber-500/10'}`}>
                        <p className="font-semibold text-dark-50">{right ? 'Right.' : `Not quite. The better choice is: ${choices[item.answer]}.`}</p>
                        <p className="mt-1 leading-7 text-dark-200">{item.why}</p>
                    </div>
                )}
                {done === cases.length && <p className="mt-4 text-dark-100">You were right about {score} of {cases.length}.</p>}
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
                {answered && current < cases.length - 1 && (
                    <button type="button" className="btn-primary min-h-11" onClick={() => setCurrent(current + 1)}>Next case</button>
                )}
                {done === cases.length && <button type="button" className="btn-secondary min-h-11" onClick={restart}>Start again</button>}
            </div>
        </section>
    )
}

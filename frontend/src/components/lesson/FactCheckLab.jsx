import { useState } from 'react'

/**
 * Compare what an AI wrote with the source it should match. The learner marks
 * the sentences that are wrong or not supported, then sees why.
 */
export default function FactCheckLab({ block = {} }) {
    const sentences = Array.isArray(block.sentences) ? block.sentences : []
    const source = block.source || {}
    const [marked, setMarked] = useState([])
    const [checked, setChecked] = useState(false)

    if (!sentences.length) return null

    const problems = sentences.filter((sentence) => sentence.problem).length
    const found = sentences.filter((sentence, i) => sentence.problem && marked.includes(i)).length
    const falseAlarms = sentences.filter((sentence, i) => !sentence.problem && marked.includes(i)).length
    const perfect = found === problems && falseAlarms === 0

    return (
        <section className="my-8 rounded-3xl border border-dark-700 bg-dark-900/40 p-5" aria-label={block.title || 'Check the AI’s work'}>
            <span className="badge badge-primary">Try it</span>
            <h3 className="mt-3 text-lg font-semibold text-dark-50">{block.title || 'Check the AI’s work'}</h3>
            {block.intro && <p className="mt-1 leading-7 text-dark-300">{block.intro}</p>}

            <div className="mt-4 rounded-2xl border border-dark-700 bg-dark-950/60 p-4">
                <h4 className="font-semibold text-dark-50">{source.title || 'The source'}</h4>
                {(source.text || []).map((line, i) => <p key={i} className="mt-2 leading-7 text-dark-200">{line}</p>)}
                {source.rows?.length > 0 && (
                    <div className="mt-3 overflow-x-auto" tabIndex={0} role="group" aria-label={source.title || 'The source'}>
                        <table className="w-full text-left text-dark-100">
                            <thead><tr>{source.columns.map((name) => <th key={name} scope="col" className="border-b border-dark-700 py-2 pr-4 font-semibold">{name}</th>)}</tr></thead>
                            <tbody>
                                {source.rows.map((row) => (
                                    <tr key={row[0]}>{row.map((cell, i) => (i === 0
                                        ? <th key={i} scope="row" className="border-b border-dark-800 py-2 pr-4 font-medium">{cell}</th>
                                        : <td key={i} className="border-b border-dark-800 py-2 pr-4">{cell}</td>))}</tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <fieldset className="mt-5" disabled={checked}>
                <legend className="font-semibold text-dark-50">What the AI wrote. Tick every sentence that is wrong or not in the source.</legend>
                <div className="mt-2 space-y-2">
                    {sentences.map((sentence, i) => {
                        const ticked = marked.includes(i)
                        const right = ticked === Boolean(sentence.problem)
                        const look = !checked ? ticked ? 'border-primary-400 bg-primary-500/20' : 'border-dark-700'
                            : right ? 'border-accent-500/40 bg-accent-500/10' : 'border-amber-500/40 bg-amber-500/10'
                        return (
                            <div key={i} className={`rounded-xl border px-4 py-3 ${look}`}>
                                <label className="flex min-h-11 cursor-pointer items-center gap-3 leading-7 text-dark-100">
                                    <input
                                        type="checkbox"
                                        className="h-5 w-5 shrink-0"
                                        checked={ticked}
                                        onChange={() => setMarked((all) => (ticked ? all.filter((item) => item !== i) : [...all, i]))}
                                    />
                                    {sentence.text}
                                </label>
                                {checked && (
                                    <p className="mt-1 leading-7 text-dark-200">
                                        <strong>{sentence.problem ? (ticked ? '✓ Well spotted.' : '✗ You missed this one.') : ticked ? '✗ This one is fine.' : '✓ This is right.'}</strong> {sentence.why}
                                    </p>
                                )}
                            </div>
                        )
                    })}
                </div>
            </fieldset>

            <div role="status" aria-live="polite">
                {checked && (
                    <p className="mt-4 leading-7 text-dark-100">
                        <strong>You found {found} of {problems} {problems === 1 ? 'problem' : 'problems'}{falseAlarms ? ` and marked ${falseAlarms} that ${falseAlarms === 1 ? 'was' : 'were'} fine` : ''}.</strong> {perfect ? block.done : 'Go back to the source and see what you can learn from each one.'}
                    </p>
                )}
            </div>
            <div className="mt-4">
                {checked
                    ? <button type="button" className="btn-secondary min-h-11" onClick={() => { setMarked([]); setChecked(false) }}>Start again</button>
                    : <button type="button" className="btn-primary min-h-11" onClick={() => setChecked(true)}>Check my marking</button>}
            </div>
        </section>
    )
}

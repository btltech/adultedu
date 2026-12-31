import { useId, useState } from 'react'

const isRight = (chosen, one) => chosen.every((option) => !option.matches || option.matches.includes(one.id)) === one.run

/**
 * Build a "when this happens, do that" rule and try it on example cases before
 * trusting it. Nothing is really sent. An option in a gate part lists the cases
 * it lets through (`matches`); an option in any other part says whether it is
 * `safe`, and why.
 */
export default function AutomationLab({ block = {} }) {
    const id = useId()
    const parts = Array.isArray(block.parts) ? block.parts : []
    const cases = Array.isArray(block.cases) ? block.cases : []
    const [picks, setPicks] = useState({})
    const [tested, setTested] = useState(false)

    if (!parts.length || !cases.length) return null

    const chosen = parts.map((part) => part.options.find((option) => option.id === picks[part.key])).filter(Boolean)
    const ready = chosen.length === parts.length
    const rightCases = cases.filter((one) => isRight(chosen, one)).length
    const warnings = chosen.filter((option) => option.safe === false)
    const works = rightCases === cases.length && warnings.length === 0

    function pick(key, value) {
        setTested(false)
        setPicks((all) => ({ ...all, [key]: value }))
    }

    return (
        <section className="my-8 rounded-3xl border border-dark-700 bg-dark-900/40 p-5" aria-label={block.title || 'Build an automation'}>
            <span className="badge badge-primary">Try it</span>
            <h3 className="mt-3 text-lg font-semibold text-dark-50">{block.title || 'Build an automation'}</h3>
            {block.intro && <p className="mt-1 leading-7 text-dark-300">{block.intro}</p>}
            {block.goal && <p className="mt-3 leading-7 text-dark-100"><strong>Your goal:</strong> {block.goal}</p>}

            <div className="mt-4 space-y-5">
                {parts.map((part) => (
                    <fieldset key={part.key}>
                        <legend className="font-semibold text-dark-50">{part.label}</legend>
                        <div className="mt-2 grid gap-2">
                            {part.options.map((option) => (
                                <label key={option.id} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-4 py-2 leading-6 ${picks[part.key] === option.id ? 'border-primary-400 bg-primary-500/20 text-dark-50' : 'border-dark-700 text-dark-200'}`}>
                                    <input type="radio" name={`${id}-${part.key}`} className="shrink-0" checked={picks[part.key] === option.id} onChange={() => pick(part.key, option.id)} />
                                    {option.text}
                                </label>
                            ))}
                        </div>
                    </fieldset>
                ))}
            </div>

            <button type="button" className="btn-primary mt-5 min-h-11" disabled={!ready} onClick={() => setTested(true)}>Test it on {cases.length} examples</button>
            {!ready && <p className="mt-2 text-sm text-dark-300">Choose every part first.</p>}

            <div role="status" aria-live="polite">
                {tested && (
                    <p className="mt-4 font-semibold text-dark-50">
                        {works ? `It works. All ${cases.length} examples did what they should.`
                            : rightCases === cases.length ? 'The right examples were picked, but there is a safety problem to fix.'
                                : `${rightCases} of ${cases.length} examples did what they should. Change a part and test it again.`}
                    </p>
                )}
            </div>

            {tested && (
                <>
                    <ul className="mt-3 space-y-3">
                        {cases.map((one) => {
                            const right = isRight(chosen, one)
                            const ran = right ? one.run : !one.run
                            return (
                                <li key={one.id} className={`rounded-2xl border p-4 ${right ? 'border-accent-500/40 bg-accent-500/10' : 'border-amber-500/40 bg-amber-500/10'}`}>
                                    <p className="font-semibold text-dark-50"><span aria-hidden="true">{right ? '✓ ' : '✗ '}</span>{one.title}</p>
                                    <p className="mt-1 leading-7 text-dark-200">
                                        {ran ? 'Your automation ran.' : 'Your automation did nothing.'} {right ? 'That is right.' : 'That is wrong.'} {one.why}
                                    </p>
                                </li>
                            )
                        })}
                    </ul>
                    {warnings.map((option) => (
                        <p key={option.id} className="mt-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 leading-7 text-dark-100"><strong>Make it safer:</strong> {option.why}</p>
                    ))}
                    {works && block.done && <p className="mt-4 leading-7 text-dark-100">{block.done}</p>}
                </>
            )}
        </section>
    )
}

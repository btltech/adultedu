import { useId, useState } from 'react'
import { CheckCircle2, CircleAlert } from 'lucide-react'
import { MODELS, startOf, tryLab } from '../../lib/cloud/models'

const BOX = 'mt-2 w-full rounded-xl border border-dark-700 bg-dark-950 px-3 py-3 text-base text-dark-50'

function Setting({ setting, value, onChange, id }) {
    if (setting.kind === 'switch') {
        return (
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-dark-100">
                <input type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} className="h-5 w-5 shrink-0" />
                <span>{setting.label}</span>
            </label>
        )
    }
    if (setting.kind === 'many') {
        return (
            <fieldset>
                <legend className="font-medium text-dark-100">{setting.label}</legend>
                {setting.options.map((option) => (
                    <label key={option.value} className="mt-1 flex min-h-11 cursor-pointer items-center gap-3 text-dark-100">
                        <input
                            type="checkbox"
                            checked={value.includes(option.value)}
                            onChange={(event) => onChange(event.target.checked ? [...value, option.value] : value.filter((one) => one !== option.value))}
                            className="h-5 w-5 shrink-0"
                        />
                        <span>{option.label}</span>
                    </label>
                ))}
            </fieldset>
        )
    }
    return (
        <div>
            <label htmlFor={id} className="font-medium text-dark-100">{setting.label}</label>
            {setting.kind === 'choice' ? (
                <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className={BOX}>
                    {setting.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
            ) : setting.kind === 'code' ? (
                <textarea
                    id={id}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    rows={Math.min(24, value.split('\n').length + 1)}
                    spellCheck={false}
                    autoCapitalize="off"
                    autoComplete="off"
                    autoCorrect="off"
                    className={`${BOX} overflow-x-auto whitespace-pre font-mono leading-6`}
                />
            ) : (
                <input id={id} value={value} onChange={(event) => onChange(event.target.value)} spellCheck={false} autoCapitalize="off" autoComplete="off" autoCorrect="off" className={`${BOX} font-mono`} />
            )}
        </div>
    )
}

/**
 * A pretend cloud account with a few settings and a list of things that must hold.
 * The learner changes the settings, tests them, and sees what would have happened.
 */
export default function CloudLab({ block = {} }) {
    const id = useId()
    const [settings, setSettings] = useState(() => startOf(block))
    const [results, setResults] = useState(null)
    const [changed, setChanged] = useState(false)
    const [tries, setTries] = useState(0)
    const [hint, setHint] = useState(false)

    if (!MODELS[block.model] || !block.settings?.length || !block.tests?.length) return null

    const passed = results?.filter((one) => one.ok).length ?? 0
    const all = results && passed === results.length

    function change(name, value) {
        setSettings((old) => ({ ...old, [name]: value }))
        setChanged(true)
    }

    function test(using = settings) {
        setResults(tryLab(block, using))
        setChanged(false)
        setTries((n) => n + 1)
    }

    function use(next) {
        setSettings(next)
        setResults(null)
        setChanged(false)
    }

    return (
        <section className="my-8 rounded-3xl border border-dark-700 bg-dark-900/40 p-5" aria-labelledby={`${id}-title`}>
            <span className="badge badge-primary">Practice lab</span>
            <h3 id={`${id}-title`} className="mt-3 text-lg font-semibold text-dark-50">{block.title}</h3>
            {(block.intro || []).map((line) => <p key={line} className="mt-2 leading-7 text-dark-200">{line}</p>)}
            <p className="mt-2 text-sm leading-6 text-dark-300">This is a pretend account. It costs nothing and cannot change anything real.{block.prices ? ' The prices are invented.' : ''}</p>

            {block.facts?.length > 0 && (
                <div className="mt-4 overflow-x-auto" role="region" aria-label="What you need to know" tabIndex={0}>
                    <table className="w-full text-left text-sm text-dark-100">
                        <thead><tr>{block.facts[0].map((cell) => <th key={cell} scope="col" className="border-b border-dark-600 px-3 py-2">{cell}</th>)}</tr></thead>
                        <tbody>{block.facts.slice(1).map((row) => <tr key={row.join()}>{row.map((cell, i) => (i ? <td key={i} className="border-b border-dark-800 px-3 py-2">{cell}</td> : <th key={i} scope="row" className="border-b border-dark-800 px-3 py-2 font-medium">{cell}</th>))}</tr>)}</tbody>
                    </table>
                </div>
            )}

            <div className="mt-5 rounded-2xl border border-dark-700 bg-dark-950/60 p-4">
                <h4 className="font-semibold text-dark-50">Settings</h4>
                <div className="mt-3 space-y-4">
                    {block.settings.filter((setting) => setting.kind !== 'fixed').map((setting) => <Setting key={setting.id} id={`${id}-${setting.id}`} setting={setting} value={settings[setting.id]} onChange={(value) => change(setting.id, value)} />)}
                </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" onClick={() => test()} className="btn-primary min-h-11">Test my setup</button>
                {block.hint && !hint && <button type="button" onClick={() => setHint(true)} className="btn-secondary min-h-11">Give me a hint</button>}
                {tries > 0 && !all && block.answer && <button type="button" onClick={() => use({ ...startOf(block), ...block.answer })} className="btn-secondary min-h-11">Show settings that work</button>}
                {(tries > 0 || changed) && <button type="button" onClick={() => { use(startOf(block)); setTries(0) }} className="min-h-11 px-3 text-sm text-primary-300 underline">Start again</button>}
            </div>
            {hint && <p className="mt-3 leading-7 text-dark-200"><strong className="text-dark-50">Hint:</strong> {block.hint}</p>}

            <h4 className="mt-5 font-semibold text-dark-50">What must be true</h4>
            <ol className="mt-2 space-y-3">
                {block.tests.map((one, i) => {
                    const result = results?.[i]
                    return (
                        <li key={one.say} className={`rounded-2xl border p-3 ${!result || changed ? 'border-dark-700' : result.ok ? 'border-accent-500/50' : 'border-amber-500/50'}`}>
                            <p className="flex gap-2 leading-7 text-dark-100">
                                {result && !changed && (result.ok ? <CheckCircle2 className="mt-1.5 h-4 w-4 shrink-0 text-accent-400" aria-hidden="true" /> : <CircleAlert className="mt-1.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />)}
                                <span>{result && !changed && <strong>{result.ok ? 'Yes. ' : 'Not yet. '}</strong>}{one.say}</span>
                            </p>
                            {result && !changed && <p className="mt-1 text-sm leading-6 text-dark-300">{result.got}</p>}
                        </li>
                    )
                })}
            </ol>
            <p role="status" className="mt-4 leading-7 text-dark-100">
                {!results ? '' : changed ? 'You changed a setting. Test it again.' : all ? `All ${results.length} are true. ${block.why || ''}` : `${passed} of ${results.length} are true so far.`}
            </p>
        </section>
    )
}

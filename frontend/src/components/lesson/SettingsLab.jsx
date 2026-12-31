import { useId, useState } from 'react'

/**
 * Change an AI tool's settings and see what changes. The answers were written
 * by people and stored with the lesson, so no live AI is used. Groups named in
 * `changesAnswer` pick the sample answer; every option can explain its effect.
 */
export default function SettingsLab({ block = {} }) {
    const id = useId()
    const groups = Array.isArray(block.groups) ? block.groups : []
    const [picks, setPicks] = useState(() => Object.fromEntries(groups.map((group) => [group.key, group.start ?? group.options[0].id])))
    const [checked, setChecked] = useState(false)

    if (!groups.length || !block.answers) return null

    const optionOf = (group, value) => group.options.find((option) => option.id === value)
    const answer = block.answers[(block.changesAnswer || []).map((key) => picks[key]).join('|')]
    const target = block.target || {}
    const wrong = groups.filter((group) => target[group.key] && target[group.key] !== picks[group.key])

    return (
        <section className="my-8 rounded-3xl border border-dark-700 bg-dark-900/40 p-5" aria-label={block.title || 'Change the settings'}>
            <span className="badge badge-primary">Try it</span>
            <h3 className="mt-3 text-lg font-semibold text-dark-50">{block.title || 'Change the settings'}</h3>
            {block.intro && <p className="mt-1 leading-7 text-dark-300">{block.intro}</p>}
            {block.goal && <p className="mt-3 leading-7 text-dark-100"><strong>Your goal:</strong> {block.goal}</p>}

            <div className="mt-4 space-y-5">
                {groups.map((group) => (
                    <fieldset key={group.key}>
                        <legend className="font-semibold text-dark-50">{group.label}</legend>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {group.options.map((option) => (
                                <label key={option.id} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 ${picks[group.key] === option.id ? 'border-primary-400 bg-primary-500/20 text-dark-50' : 'border-dark-700 text-dark-200'}`}>
                                    <input
                                        type="radio"
                                        name={`${id}-${group.key}`}
                                        checked={picks[group.key] === option.id}
                                        onChange={() => { setChecked(false); setPicks((all) => ({ ...all, [group.key]: option.id })) }}
                                    />
                                    {option.label}
                                </label>
                            ))}
                        </div>
                        {optionOf(group, picks[group.key])?.effect && <p className="mt-2 leading-7 text-dark-300">{optionOf(group, picks[group.key]).effect}</p>}
                    </fieldset>
                ))}
            </div>

            <div className="mt-5 rounded-2xl border border-dark-700 bg-dark-950/60 p-4">
                {block.request && <p className="leading-7 text-dark-300"><strong>Request:</strong> {block.request}</p>}
                <p role="status" aria-live="polite" className="mt-2 whitespace-pre-line leading-7 text-dark-100"><strong>Answer:</strong> {answer}</p>
            </div>
            <p className="mt-2 text-sm text-dark-300">These answers were written by people as examples. This is not a live AI tool.</p>

            {Object.keys(target).length > 0 && (
                <>
                    <button type="button" className="btn-primary mt-4 min-h-11" onClick={() => setChecked(true)}>Check my settings</button>
                    <div role="status" aria-live="polite">
                        {checked && (
                            <div className={`mt-4 rounded-2xl border p-4 leading-7 text-dark-100 ${wrong.length ? 'border-amber-500/40 bg-amber-500/10' : 'border-accent-500/40 bg-accent-500/10'}`}>
                                <p className="font-semibold text-dark-50">{wrong.length ? `Look again at: ${wrong.map((group) => group.label).join(', ')}.` : 'These settings fit the job.'}</p>
                                {wrong.map((group) => group.hint && <p key={group.key} className="mt-1">{group.hint}</p>)}
                                {!wrong.length && block.done && <p className="mt-1">{block.done}</p>}
                            </div>
                        )}
                    </div>
                </>
            )}
        </section>
    )
}

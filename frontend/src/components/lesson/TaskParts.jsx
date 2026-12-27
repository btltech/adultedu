import { useEffect, useState } from 'react'
import { Timer } from 'lucide-react'

/** A list to tick when looking over your own work. */
export function Checklist({ legend, items, done }) {
    const [ticked, setTicked] = useState([])
    if (!items.length) return null
    return (
        <fieldset className="mt-5 border-t border-dark-700/80 pt-4">
            <legend className="float-left mb-3 w-full text-sm font-semibold text-dark-100">{legend}</legend>
            <div className="clear-both space-y-3">
                {items.map((item, index) => (
                    <label key={item} className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-dark-300">
                        <input
                            type="checkbox"
                            checked={ticked.includes(index)}
                            onChange={() => setTicked((list) => (list.includes(index) ? list.filter((one) => one !== index) : [...list, index]))}
                            className="mt-1 h-4 w-4 rounded border-dark-600 bg-dark-900 text-primary-500 focus:ring-primary-500"
                        />
                        <span>{item}</span>
                    </label>
                ))}
            </div>
            {done && ticked.length === items.length && <p role="status" className="mt-4 text-sm text-accent-300">{done}</p>}
        </fieldset>
    )
}

const clock = (seconds) => `${Math.floor(Math.abs(seconds) / 60)}:${String(Math.abs(seconds) % 60).padStart(2, '0')}`

/** Counts down when asked to, and never stops the learner from finishing. */
export function PracticeTimer({ minutes, label = 'Start the timer' }) {
    const [endsAt, setEndsAt] = useState(null)
    const [now, setNow] = useState(0)
    useEffect(() => {
        if (!endsAt) return undefined
        const tick = setInterval(() => setNow(Date.now()), 1000)
        return () => clearInterval(tick)
    }, [endsAt])
    const left = endsAt ? Math.round((endsAt - now) / 1000) : minutes * 60

    function toggle() {
        const time = Date.now()
        setNow(time)
        setEndsAt(endsAt ? null : time + minutes * 60000)
    }

    return (
        <div className="mb-4 flex flex-wrap items-center gap-3">
            <button type="button" className="btn-secondary min-h-11 px-4 py-2 text-sm" onClick={toggle}><Timer className="mr-2 h-4 w-4" aria-hidden="true" />{endsAt ? 'Stop the timer' : `${label} (${minutes} ${minutes === 1 ? 'minute' : 'minutes'})`}</button>
            {endsAt && <p className="text-sm text-dark-200" role="timer">{left >= 0 ? `${clock(left)} left` : `Time is up. You are ${clock(left)} over, so finish your sentence.`}</p>}
        </div>
    )
}

/** What examiners look for, as levels the learner can compare their work with. */
export function MarkGuide({ criteria }) {
    if (!Array.isArray(criteria) || !criteria.length) return null
    return (
        <details className="mt-5 border-t border-dark-700/80 pt-4">
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-dark-100">Mark your own work with this guide</summary>
            {criteria.map((one) => (
                <div key={one.name} className="mt-3">
                    <h4 className="font-semibold text-dark-50">{one.name}</h4>
                    <dl className="mt-2 space-y-2">
                        {one.levels.map(([level, means]) => (
                            <div key={level} className="rounded-xl border border-dark-700 bg-dark-950/60 px-4 py-3">
                                <dt className="text-sm font-semibold text-accent-300">{level}</dt>
                                <dd className="leading-7 text-dark-200">{means}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            ))}
            <p className="mt-3 text-sm leading-6 text-dark-300">This is our own plain guide, not an exam board’s mark scheme. A teacher can tell you more.</p>
        </details>
    )
}

/** An example answer, offered after the learner has had a go. */
export function ExampleAnswer({ model, ready }) {
    const [open, setOpen] = useState(false)
    if (!model?.text) return null
    return (
        <div className="mt-5 border-t border-dark-700/80 pt-4">
            <button type="button" aria-expanded={open} className="btn-secondary min-h-11 px-4 py-2 text-sm" onClick={() => setOpen(!open)}>{open ? 'Hide the example answer' : 'Show an example answer'}</button>
            {!open && !ready && <p className="mt-2 text-sm leading-6 text-dark-300">Have a go first. You will learn more from comparing it with your own.</p>}
            {open && (
                <div className="mt-4 rounded-2xl border border-dark-700 bg-dark-950/60 p-4">
                    {model.text.split(/\n\n+/).map((part, index) => <p key={index} className="mb-3 whitespace-pre-line leading-7 text-dark-200">{part}</p>)}
                    {(model.notes || []).length > 0 && (
                        <>
                            <h4 className="mt-4 font-semibold text-dark-50">Why it works</h4>
                            <ul className="mt-2 list-disc space-y-1 pl-5 leading-7 text-dark-200">{model.notes.map((note) => <li key={note}>{note}</li>)}</ul>
                        </>
                    )}
                    {(model.sources || []).length > 0 && (
                        <>
                            <h4 className="mt-4 font-semibold text-dark-50">Where the quotations come from</h4>
                            <ul className="mt-2 list-disc space-y-1 pl-5 leading-7 text-dark-200">{model.sources.map((one) => <li key={one}>{one}</li>)}</ul>
                        </>
                    )}
                </div>
            )}
        </div>
    )
}

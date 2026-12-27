import { useState } from 'react'
import { ArrowRight, CheckCircle2, Smartphone } from 'lucide-react'
import { Link } from 'react-router-dom'
import { NOTE_LENGTH, readWork, recordWork, showDay } from '../../lib/digitalWork'
import { readSkillsDone, setSkillDone, SKILLS } from '../../lib/digitalSkills'

const LOOK = { right: 'border-accent-500 bg-accent-500/15 text-dark-50', wrong: 'border-amber-500 bg-amber-500/10 text-dark-50', plain: 'border-dark-700 text-dark-100 hover:border-primary-400' }

// A picture of a screen made from text. Nothing on it is a live link.
function Screen({ screen }) {
    return (
        <div className="mb-4 overflow-hidden rounded-2xl border border-dark-600 bg-dark-950/70">
            <p className="border-b border-dark-700 bg-dark-900 px-4 py-2 text-sm font-semibold text-dark-200">{screen.title}</p>
            {screen.address && <p className="border-b border-dark-700 px-4 py-2 font-mono text-sm text-dark-100 [overflow-wrap:anywhere]"><span className="sr-only">Web address: </span>{screen.address}</p>}
            {(screen.lines || []).length > 0 && (
                <div className="space-y-2 px-4 py-3">
                    {screen.lines.map((line, index) => <p key={index} className="leading-7 text-dark-200 [overflow-wrap:anywhere]">{line}</p>)}
                </div>
            )}
        </div>
    )
}

function Choose({ step, done, onDone }) {
    const [picked, setPicked] = useState([])
    const last = step.options[picked[picked.length - 1]]
    return (
        <>
            <div className="grid gap-2" role="group" aria-label={step.say}>
                {step.options.map((option, index) => {
                    const tried = picked.includes(index)
                    return (
                        <button
                            key={option.label}
                            type="button"
                            disabled={done || tried}
                            onClick={() => { setPicked([...picked, index]); if (option.ok) onDone() }}
                            className={`min-h-11 rounded-xl border px-4 py-3 text-left font-medium ${tried ? (option.ok ? LOOK.right : LOOK.wrong) : LOOK.plain}`}
                        >
                            {option.label}
                        </button>
                    )
                })}
            </div>
            <p role="status" className="mt-3 leading-7 text-dark-200">{last && <><span className="font-semibold text-dark-50">{last.ok ? 'Yes. ' : 'Not this one. '}</span>{last.why}</>}</p>
        </>
    )
}

function Type({ id, step, done, onDone }) {
    const [text, setText] = useState('')
    const [note, setNote] = useState('')
    function check(event) {
        event.preventDefault()
        const problem = step.tests.find((test) => new RegExp(test.re, test.flags || 'i').test(text.trim()) === !!test.not)
        if (problem) { setNote(problem.say); return }
        setNote(step.why)
        onDone()
    }
    return (
        <form onSubmit={check} noValidate>
            <label htmlFor={id} className="mb-1 block text-sm font-semibold text-dark-100">{step.label}</label>
            <div className="flex flex-wrap gap-2">
                <input id={id} value={text} disabled={done} onChange={(event) => setText(event.target.value)} className="input min-w-0 flex-1 basis-56" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} aria-describedby={`${id}-note`} />
                {!done && <button type="submit" className="btn-primary min-h-11 px-4 py-2 text-sm">Check</button>}
            </div>
            <p id={`${id}-note`} role="status" className="mt-3 leading-7 text-dark-200">{note && <><span className="font-semibold text-dark-50">{done ? 'Good. ' : 'Not yet. '}</span>{note}</>}</p>
        </form>
    )
}

/** A digital skill: try it safely on a practice screen, then do it on your own device. */
export default function DigitalTask({ block, taskId, lessonId }) {
    const steps = Array.isArray(block.practice) ? block.practice : []
    const real = block.real?.steps || []
    const [at, setAt] = useState(0)
    const [finished, setFinished] = useState([])
    const [ticked, setTicked] = useState([])
    const [skillsDone, setSkillsDone] = useState(readSkillsDone)
    const task = { id: `${lessonId || 'task'}:${block.title}`, title: block.title, skills: (block.skills || []).filter((id) => SKILLS[id]) }
    const [work, setWork] = useState(() => readWork().find(({ id }) => id === task.id) || { practised: null, device: null, note: '' })
    const skills = (block.skills || []).map((id) => SKILLS[id]).filter(Boolean)
    const step = steps[at]
    const done = finished.includes(at)
    const allDone = steps.length > 0 && finished.length === steps.length

    function finishStep() {
        const next = [...finished, at]
        setFinished(next)
        if (next.length === steps.length) setWork(recordWork(task, { practised: true }))
    }

    function tick(index) {
        const next = ticked.includes(index) ? ticked.filter((one) => one !== index) : [...ticked, index]
        setTicked(next)
        if (next.length === real.length) setWork(recordWork(task, { device: true }))
        else if (ticked.length === real.length) setWork(recordWork(task, { device: false }))
    }

    return (
        <section aria-label={block.title} className="mb-8 rounded-[1.5rem] border border-primary-500/30 bg-primary-500/5 p-5 sm:p-6">
            <div className="mb-3 flex items-start gap-3">
                <Smartphone className="mt-1 h-5 w-5 shrink-0 text-primary-300" aria-hidden="true" />
                <div>
                    <p className="text-sm font-semibold text-primary-300">Do it yourself</p>
                    <h3 className="text-lg font-semibold text-dark-50">{block.title}</h3>
                </div>
            </div>

            {step && (
                <div className="mb-6">
                    <h4 className="font-semibold text-dark-100">Practise here first{steps.length > 1 ? `: step ${at + 1} of ${steps.length}` : ''}</h4>
                    <p className="mb-3 mt-1 leading-7 text-dark-200">{step.say}</p>
                    {step.screen && <Screen screen={step.screen} />}
                    {step.options
                        ? <Choose key={at} step={step} done={done} onDone={finishStep} />
                        : <Type key={at} id={`digital-task-${taskId}-${at}`} step={step} done={done} onDone={finishStep} />}
                    {done && at < steps.length - 1 && <button type="button" className="btn-primary mt-3 min-h-11" onClick={() => setAt(at + 1)}>Next step <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" /></button>}
                    {allDone && <p className="mt-3 flex items-center gap-2 text-dark-100"><CheckCircle2 className="h-4 w-4 text-accent-300" aria-hidden="true" /> Practice finished.{real.length > 0 ? ' Now try the real thing.' : ''}</p>}
                </div>
            )}

            {real.length > 0 && (
                <fieldset className="border-t border-dark-700/80 pt-4">
                    <legend className="float-left mb-2 w-full font-semibold text-dark-100">Now on your own device</legend>
                    <div className="clear-both space-y-2">
                        {real.map((item, index) => (
                            <label key={item} className="flex cursor-pointer items-start gap-3 py-1 leading-7 text-dark-200">
                                <input type="checkbox" checked={ticked.includes(index)} onChange={() => tick(index)} className="mt-1.5 h-5 w-5 shrink-0 rounded border-dark-600 bg-dark-900 text-primary-500 focus:ring-primary-500" />
                                <span>{item}</span>
                            </label>
                        ))}
                    </div>
                    {block.real.proof && <p className="mt-3 leading-7 text-dark-200"><span className="font-semibold text-dark-50">You will know it worked when:</span> {block.real.proof}</p>}
                </fieldset>
            )}
            {(work.practised || work.device) && (
                <div className="mt-5 rounded-2xl border border-dark-600 bg-dark-800/60 p-4">
                    <h4 className="font-semibold text-dark-50">In your record of work</h4>
                    <ul className="mt-1 leading-7 text-dark-200">
                        {work.practised && <li>Practice finished on {showDay(work.practised)}</li>}
                        {work.device && <li>Done on your own device on {showDay(work.device)}</li>}
                    </ul>
                    {work.device && (
                        <>
                            <label htmlFor={`digital-note-${taskId}`} className="mt-3 block text-sm font-semibold text-dark-100">What did you do? (you can leave this empty)</label>
                            <textarea id={`digital-note-${taskId}`} rows={2} maxLength={NOTE_LENGTH} value={work.note} onChange={(event) => setWork(recordWork(task, { note: event.target.value }))} className="input mt-1 w-full resize-y leading-7" />
                            <p className="mt-1 text-sm leading-6 text-dark-300">Leave out passwords, bank details and other people’s names.</p>
                        </>
                    )}
                    <p className="mt-2 text-sm leading-6 text-dark-300">Kept on this device only. <Link to="/digital-skills#my-record" className="text-primary-300 underline underline-offset-4">See or print your record</Link></p>
                </div>
            )}
            {skills.length > 0 && (
                <fieldset className="mt-5 border-t border-dark-700/80 pt-4">
                    <legend className="float-left w-full font-semibold text-dark-100">Can you do this without help?</legend>
                    <div className="clear-both">
                        {skills.map((skill) => (
                            <label key={skill.id} className="flex min-h-11 cursor-pointer items-center gap-3 leading-6 text-dark-200">
                                <input type="checkbox" checked={skillsDone.includes(skill.id)} onChange={(event) => setSkillsDone(setSkillDone(skill.id, event.target.checked))} className="h-5 w-5 shrink-0 rounded border-dark-600 bg-dark-900 text-primary-500 focus:ring-primary-500" />
                                <span>{skill.text}</span>
                            </label>
                        ))}
                    </div>
                    <p className="mt-2 text-sm leading-6 text-dark-300">Your ticks are kept on this device. <Link to="/digital-skills" className="text-primary-300 underline underline-offset-4">See all 59 skills</Link></p>
                </fieldset>
            )}
        </section>
    )
}

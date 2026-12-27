import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Printer } from 'lucide-react'
import { clearWork, readWork, showDay } from '../lib/digitalWork'
import { clearSkillsDone, FRAMEWORK_CHECKED, FRAMEWORK_URL, readSkillsDone, setSkillDone, SKILL_GROUPS, SKILLS } from '../lib/digitalSkills'

const LINK = 'text-primary-300 underline underline-offset-4'

/** What the learner has finished, with dates. They can print it to show a tutor. */
function WorkRecord({ work, onClear }) {
    if (!work.length) {
        return (
            <section id="my-record" className="mt-9 scroll-mt-24 rounded-2xl border border-dark-700 bg-dark-900/60 p-5" aria-label="My record of work">
                <h2 className="text-xl font-semibold text-dark-50">My record of work</h2>
                <p className="mt-2 leading-7 text-dark-300">Nothing here yet. When you finish a “Do it yourself” task in a lesson, it is added here with the date. You can print the list to show a tutor or a job adviser.</p>
            </section>
        )
    }
    return (
        <section id="my-record" className="print-sheet mt-9 scroll-mt-24 rounded-2xl border border-dark-700 bg-dark-900/60 p-5" aria-label="My record of work">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold text-dark-50">My record of work</h2>
                <button type="button" onClick={() => window.print()} className="btn-secondary min-h-11 px-4 py-2 text-sm print:hidden"><Printer className="mr-2 h-4 w-4" aria-hidden="true" />Print or save as PDF</button>
            </div>
            <p className="mt-2 leading-7 text-dark-300">{work.length} {work.length === 1 ? 'task' : 'tasks'} from the Essential Digital Skills course at AdultEdu.</p>
            <p className="hidden print:block">Name: ______________________________</p>
            <ul className="mt-3 divide-y divide-dark-700">
                {work.map((one) => (
                    <li key={one.id} className="break-inside-avoid py-3 leading-7 text-dark-200">
                        <h3 className="text-base font-semibold text-dark-50">{one.title}</h3>
                        {one.practised && <p>Checked practice finished: {showDay(one.practised)}</p>}
                        {one.device && <p>Done on my own device (I ticked this myself): {showDay(one.device)}</p>}
                        {one.skills.length > 0 && <p className="text-sm text-dark-300">Skills: {one.skills.map((id) => SKILLS[id].text).join('; ')}</p>}
                        {one.note && <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">My note: {one.note}</p>}
                    </li>
                ))}
            </ul>
            <p className="mt-3 text-sm leading-6 text-dark-300">The learner keeps this record on their own device. AdultEdu has not checked who did the work, and this is not a qualification.</p>
            <button type="button" onClick={onClear} className={`min-h-11 print:hidden ${LINK}`}>Clear my record</button>
        </section>
    )
}

/** A checklist of the 59 everyday digital tasks, with the lesson for each one. */
export default function DigitalSkills() {
    const [done, setDone] = useState(readSkillsDone)
    const [work, setWork] = useState(readWork)
    const worked = new Map()
    work.forEach((one) => one.skills.forEach((id) => worked.set(id, one.device || worked.get(id) === 'device' ? 'device' : 'practised')))
    const total = SKILL_GROUPS.reduce((sum, group) => sum + group.skills.length, 0)

    return (
        <div className="py-8 sm:py-12">
            <div className="container-app max-w-4xl">
                <section className="marketing-shell px-5 py-7 sm:px-10 sm:py-10">
                    <h1 className="text-3xl font-bold text-dark-50 sm:text-4xl">Digital skills checklist</h1>
                    <p className="mt-4 max-w-2xl text-lg leading-8 text-dark-300">The government lists {total} digital tasks that help adults in everyday life and at work. Tick the ones you can do without help. For the rest, open the lesson and practise.</p>
                    <p className="mt-5 text-lg font-semibold text-dark-50" role="status">You have ticked {done.length} of {total}.</p>
                    <div className="mt-2 h-3 max-w-md overflow-hidden rounded-full bg-dark-700" aria-hidden="true"><div className="h-full rounded-full bg-accent-500" style={{ width: `${(done.length / total) * 100}%` }} /></div>
                </section>

                <WorkRecord work={work} onClear={() => { if (window.confirm('Clear your whole record of work from this device? This cannot be undone.')) setWork(clearWork()) }} />

                {SKILL_GROUPS.map((group) => (
                    <section key={group.title} className="mt-9" aria-label={group.title}>
                        <h2 className="text-xl font-semibold text-dark-50">{group.title}</h2>
                        {group.note && <p className="mt-1 text-dark-300">{group.note}</p>}
                        <ul className="mt-3 divide-y divide-dark-700 rounded-2xl border border-dark-700 bg-dark-900/60">
                            {group.skills.map((skill) => (
                                <li key={skill.id} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 px-4 py-2.5">
                                    <label className="flex min-h-11 min-w-0 flex-1 basis-48 cursor-pointer items-center gap-3 text-dark-100">
                                        <input type="checkbox" checked={done.includes(skill.id)} onChange={(event) => setDone(setSkillDone(skill.id, event.target.checked))} className="h-5 w-5 shrink-0 rounded border-dark-600 bg-dark-900 text-primary-500 focus:ring-primary-500" />
                                        <span className="leading-6">{skill.text}{worked.has(skill.id) && <span className="block text-sm text-accent-300">{worked.get(skill.id) === 'device' ? 'Done on my own device' : 'Practice finished'}</span>}</span>
                                    </label>
                                    <Link to={`/lesson/${skill.lesson}`} aria-label={`Practise: ${skill.text}`} className={`inline-flex min-h-11 items-center text-sm ${LINK}`}>Practise</Link>
                                </li>
                            ))}
                        </ul>
                    </section>
                ))}

                <div className="mt-9 space-y-3 leading-7 text-dark-300">
                    <p>Your ticks and your record stay on this device. We never see them. On a shared computer, print your record and then clear it. {done.length > 0 && <button type="button" onClick={() => setDone(clearSkillsDone())} className={`min-h-11 ${LINK}`}>Clear my ticks</button>}</p>
                    <p>This list is matched to the <a href={FRAMEWORK_URL} target="_blank" rel="noopener noreferrer" className={LINK}>Essential Digital Skills Framework</a>, and we have used our own short words for each task. We last checked it on {FRAMEWORK_CHECKED}. It contains public sector information licensed under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" target="_blank" rel="noopener noreferrer" className={LINK}>Open Government Licence v3.0</a>. The government has not checked or approved this website. Ticking the list is not a qualification.</p>
                    <p>Want to learn in order? Go to the <Link to="/track/essential-digital-skills" className={LINK}>Essential Digital Skills course</Link>.</p>
                </div>
            </div>
        </div>
    )
}

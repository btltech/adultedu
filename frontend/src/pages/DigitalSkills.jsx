import { useState } from 'react'
import { Link } from 'react-router-dom'
import { clearSkillsDone, FRAMEWORK_CHECKED, FRAMEWORK_URL, readSkillsDone, setSkillDone, SKILL_GROUPS } from '../lib/digitalSkills'

const LINK = 'text-primary-300 underline underline-offset-4'

/** A checklist of the 59 everyday digital tasks, with the lesson for each one. */
export default function DigitalSkills() {
    const [done, setDone] = useState(readSkillsDone)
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

                {SKILL_GROUPS.map((group) => (
                    <section key={group.title} className="mt-9" aria-label={group.title}>
                        <h2 className="text-xl font-semibold text-dark-50">{group.title}</h2>
                        {group.note && <p className="mt-1 text-dark-300">{group.note}</p>}
                        <ul className="mt-3 divide-y divide-dark-700 rounded-2xl border border-dark-700 bg-dark-900/60">
                            {group.skills.map((skill) => (
                                <li key={skill.id} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 px-4 py-2.5">
                                    <label className="flex min-h-11 min-w-0 flex-1 basis-48 cursor-pointer items-center gap-3 text-dark-100">
                                        <input type="checkbox" checked={done.includes(skill.id)} onChange={(event) => setDone(setSkillDone(skill.id, event.target.checked))} className="h-5 w-5 shrink-0 rounded border-dark-600 bg-dark-900 text-primary-500 focus:ring-primary-500" />
                                        <span className="leading-6">{skill.text}</span>
                                    </label>
                                    <Link to={`/lesson/${skill.lesson}`} aria-label={`Practise: ${skill.text}`} className={`inline-flex min-h-11 items-center text-sm ${LINK}`}>Practise</Link>
                                </li>
                            ))}
                        </ul>
                    </section>
                ))}

                <div className="mt-9 space-y-3 leading-7 text-dark-300">
                    <p>Your ticks stay on this device. We never see them. {done.length > 0 && <button type="button" onClick={() => setDone(clearSkillsDone())} className={`min-h-11 ${LINK}`}>Clear my ticks</button>}</p>
                    <p>This list is matched to the <a href={FRAMEWORK_URL} target="_blank" rel="noopener noreferrer" className={LINK}>Essential Digital Skills Framework</a>, and we have used our own short words for each task. We last checked it on {FRAMEWORK_CHECKED}. It contains public sector information licensed under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" target="_blank" rel="noopener noreferrer" className={LINK}>Open Government Licence v3.0</a>. The government has not checked or approved this website. Ticking the list is not a qualification.</p>
                    <p>Want to learn in order? Go to the <Link to="/track/essential-digital-skills" className={LINK}>Essential Digital Skills course</Link>.</p>
                </div>
            </div>
        </div>
    )
}

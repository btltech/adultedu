import { Link } from 'react-router-dom'
import { BookOpenCheck, BriefcaseBusiness, Code2, GraduationCap, ShieldCheck, Users } from 'lucide-react'
import CompanyDetails from '../components/CompanyDetails'

export default function About() {
    return (
        <div className="py-12">
            <div className="container-app max-w-4xl">

                {/* Hero */}
                <section className="marketing-shell mb-10 px-6 py-10 sm:px-10 sm:py-12">
                    <p className="text-xs font-semibold uppercase tracking-widest text-primary-400 mb-4">About AdultEdu</p>
                    <h1 className="text-3xl font-bold text-dark-50 sm:text-4xl mb-5 max-w-2xl">
                        Helping adults learn, and get ready for their exams.
                    </h1>
                    <p className="text-base leading-8 text-dark-300 max-w-2xl">
                        AdultEdu is a free website for adults in the UK. Use it to prepare for GCSEs, Functional Skills or
                        the Life in the UK test, or to learn digital, workplace and coding skills. You can start straight
                        away, without an account, and go at your own pace.
                    </p>
                </section>

                {/* Mission */}
                <section className="mb-10">
                    <h2 className="text-xl font-semibold text-dark-50 mb-6">How we help you learn</h2>
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {[
                            {
                                icon: BookOpenCheck,
                                title: 'One clear order',
                                body: 'Each course is split into topics, with short lessons first and practice after. You always know what comes next.',
                            },
                            {
                                icon: ShieldCheck,
                                title: 'Every answer explained',
                                body: 'Questions are there to teach you, not just to give a score. If you get one wrong, you find out why.',
                            },
                            {
                                icon: Users,
                                title: 'Made for adults',
                                body: 'Lessons use plain English and everyday examples. Study in short bursts, whenever it suits you.',
                            },
                        ].map(({ icon: Icon, title, body }) => (
                            <div key={title} className="feature-panel">
                                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-500/12 text-primary-300 mb-4">
                                    <Icon className="h-5 w-5" />
                                </div>
                                <h3 className="font-semibold text-dark-100 mb-2">{title}</h3>
                                <p className="text-sm leading-6 text-dark-400">{body}</p>
                            </div>
                        ))}
                    </div>
                </section>

                {/* Content */}
                <section className="mb-10">
                    <h2 className="text-xl font-semibold text-dark-50 mb-4">Our lessons and questions</h2>
                    <div className="progress-panel space-y-3 text-sm leading-7 text-dark-300">
                        <p>We write our own lessons and questions around the topics in the published UK courses and exams. They are not real exam questions, and no exam board has approved them.</p>
                        <p>Mistakes can still happen. Every question has a report button, so if something looks wrong, please tell us and we will look into it. For anything official, such as entry rules, dates or fees, always check with your exam centre or on GOV.UK.</p>
                    </div>
                </section>

                <section className="mb-10">
                    <h2 className="text-xl font-semibold text-dark-50 mb-4">How we check them</h2>
                    <div className="progress-panel space-y-3 text-sm leading-7 text-dark-300">
                        <p>We use automated tools to help write and check our lessons. We compare facts with official sources, such as exam board specifications, GOV.UK and the NHS. We work maths answers out a second time, build and run the example programs, and compare quotations with the full text when it is free to read.</p>
                        <p>These checks have limits. They can miss a mistake, and they cannot tell how well a lesson works for a real class. We are asking teachers to review our courses, but most lessons have not yet been checked by a qualified teacher. We do not claim that they have.</p>
                        <p>Some answers cannot be marked fairly by a computer. When you write an explanation or an essay, we show you what a good answer covers and you mark your own work. That is practice, not an exam mark.</p>
                    </div>
                </section>

                {/* Tracks */}
                <section className="mb-10">
                    <h2 className="text-xl font-semibold text-dark-50 mb-4">What we cover</h2>
                    <p className="text-sm leading-7 text-dark-300 mb-6 max-w-2xl">
                        Courses run from beginner to intermediate level.
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                        {[
                            { icon: ShieldCheck, label: 'Essential Digital Skills', sub: 'Everyday tasks, safety and work' },
                            { icon: GraduationCap, label: 'GCSE and A-Level Preparation', sub: 'Maths, English, Sciences, History, Geography' },
                            { icon: BookOpenCheck, label: 'Functional Skills', sub: 'English and Maths at Entry and Level 1–2' },
                            { icon: ShieldCheck, label: 'Life in the UK Preparation', sub: 'Citizenship test revision with free public mock test' },
                            { icon: Code2, label: 'Tech Foundations', sub: 'Python, C++, AWS, AI for beginners' },
                            { icon: BriefcaseBusiness, label: 'Workplace Skills', sub: 'Business English, Office tools, Employability' },
                        ].map(({ icon: Icon, label, sub }) => (
                            <div key={label} className="flex items-start gap-4 rounded-2xl border border-dark-800/70 bg-dark-900/60 p-4">
                                <div className="flex-shrink-0 flex h-9 w-9 items-center justify-center rounded-xl bg-primary-500/12 text-primary-300">
                                    <Icon className="h-4 w-4" />
                                </div>
                                <div>
                                    <p className="text-sm font-medium text-dark-100">{label}</p>
                                    <p className="text-xs text-dark-500 mt-0.5">{sub}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* Company */}
                <section className="mb-10">
                    <h2 className="text-xl font-semibold text-dark-50 mb-4">Who runs AdultEdu</h2>
                    <div className="progress-panel">
                        <CompanyDetails email="hello@adult-edu.org" />
                    </div>
                </section>

                {/* Partner */}
                <section className="mb-10">
                    <h2 className="text-xl font-semibold text-dark-50 mb-4">Working with organisations</h2>
                    <div className="progress-panel text-sm leading-7 text-dark-300 space-y-3">
                        <p>
                            AdultEdu supports partner delivery for libraries, councils, colleges, charities, and employability
                            providers who want to direct learners to a structured self-study resource. Partners can track
                            cohort progress, export anonymised evidence reports, and use the platform as part of a blended
                            learning offer.
                        </p>
                        <p>
                            If you represent an organisation, get in touch at{' '}
                            <a href="mailto:hello@adult-edu.org" className="text-primary-400 hover:text-primary-300">
                                hello@adult-edu.org
                            </a>.
                        </p>
                    </div>
                </section>

                {/* Disclaimer */}
                <section className="mb-10">
                    <div className="rounded-2xl border border-dark-800/60 bg-dark-900/40 px-6 py-5 text-sm leading-6 text-dark-400">
                        AdultEdu is an independent platform. We are not affiliated with any examination board, awarding
                        organisation, or government department. Completion of courses on this platform does not constitute
                        a formal qualification. We are aligned to — but not accredited by — the frameworks we reference.
                    </div>
                </section>

                <div className="flex flex-col sm:flex-row gap-4">
                    <Link to="/tracks#pathway-finder" className="btn-primary">See the courses</Link>
                    <Link to="/contact" className="btn-secondary">Contact us</Link>
                </div>
            </div>
        </div>
    )
}

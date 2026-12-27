import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Calculator, Clock3, ListChecks, Timer } from 'lucide-react'
import { api, getUserMessage } from '../lib/api'
import { formatMinutes, loadSavedMock, mockSize } from '../lib/mockExams'

function MockCard({ mock }) {
    const { minutes, questions } = mockSize(mock)
    return (
        <li>
            <Link to={`/mock-exams/${mock.id}`} className="flex h-full flex-col justify-between gap-3 rounded-2xl border border-dark-700 bg-dark-900/60 p-4 transition-colors hover:border-primary-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-300">
                <span>
                    <span className="block font-semibold text-dark-50">{mock.title}</span>
                    {mock.grades && <span className="mt-1 block text-sm text-dark-400">{mock.grades}</span>}
                </span>
                <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-dark-300">
                    <span className="flex items-center gap-1.5"><Clock3 className="h-4 w-4 text-accent-300" aria-hidden="true" />{formatMinutes(minutes)}</span>
                    <span className="flex items-center gap-1.5"><ListChecks className="h-4 w-4 text-accent-300" aria-hidden="true" />{questions} questions</span>
                </span>
            </Link>
        </li>
    )
}

export default function MockExams() {
    const [mocks, setMocks] = useState(null)
    const [error, setError] = useState(null)
    const [saved] = useState(loadSavedMock)
    const [params] = useSearchParams()
    const course = params.get('course')

    useEffect(() => {
        let current = true
        api('/public/mocks')
            .then((data) => current && setMocks(data.mocks || []))
            .catch((requestError) => current && setError(getUserMessage(requestError, "The mock exams aren't available right now. Please try again shortly.")))
        return () => { current = false }
    }, [])

    const subjects = useMemo(() => {
        const map = new Map()
        const forCourse = (mocks || []).filter(({ track }) => track === course)
        for (const mock of forCourse.length ? forCourse : mocks || []) map.set(mock.subject, [...(map.get(mock.subject) || []), mock])
        return [...map]
    }, [mocks, course])
    const isFiltered = !!mocks?.some(({ track }) => track === course)

    return (
        <div className="py-8 sm:py-12">
            <div className="container-app max-w-5xl">
                <section className="marketing-shell px-5 py-6 sm:px-8 sm:py-8">
                    <h1 className="text-2xl font-bold text-dark-50 sm:text-4xl">Free timed mock exams</h1>
                    <p className="mt-3 max-w-2xl leading-7 text-dark-300">
                        Practise GCSE, Functional Skills, A-Level Maths and AWS Cloud Practitioner against the clock. You get new questions each time for most subjects, and every answer is explained at the end. No account needed.
                    </p>
                    <ul className="mt-5 grid gap-3 text-sm leading-6 text-dark-300 sm:grid-cols-3">
                        <li className="flex gap-3"><Timer className="mt-0.5 h-5 w-5 flex-shrink-0 text-accent-300" aria-hidden="true" />Timed like the real papers. Many can be taken at half length too.</li>
                        <li className="flex gap-3"><Calculator className="mt-0.5 h-5 w-5 flex-shrink-0 text-accent-300" aria-hidden="true" />Each one tells you if a calculator is allowed.</li>
                        <li className="flex gap-3"><ListChecks className="mt-0.5 h-5 w-5 flex-shrink-0 text-accent-300" aria-hidden="true" />At the end you see which topics to revise first.</li>
                    </ul>
                </section>

                {saved && (
                    <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-accent-500/30 bg-accent-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-dark-100">You have a mock in progress: {saved.mock.subject}, {saved.mock.title}.</p>
                        <Link to={`/mock-exams/${saved.mock.id}`} className="btn-primary justify-center">Go back to it<ArrowRight className="h-4 w-4" /></Link>
                    </div>
                )}

                {error && <p role="alert" className="mt-6 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-amber-100">{error}</p>}
                {!mocks && !error && (
                    <div className="mt-10">
                        <p role="status" className="text-xl font-semibold text-dark-300">Loading the mock exams…</p>
                        {/* Fills the screen, so nothing below is seen and then pushed away. */}
                        <div className="mt-4 grid gap-3 sm:grid-cols-2" aria-hidden="true">
                            {Array.from({ length: 10 }, (_, item) => <div key={item} className="skeleton h-24 rounded-2xl" />)}
                        </div>
                    </div>
                )}
                {mocks?.length === 0 && <p className="mt-8 text-dark-300">There are no mock exams to take at the moment.</p>}

                {subjects.map(([subject, list]) => (
                    <section key={subject} className="mt-10" aria-label={subject}>
                        <h2 className="text-xl font-semibold text-dark-50">{subject}</h2>
                        <ul className="mt-4 grid gap-3 sm:grid-cols-2">{list.map((mock) => <MockCard key={mock.id} mock={mock} />)}</ul>
                    </section>
                ))}

                {isFiltered && <Link to="/mock-exams" className="btn-secondary mt-8">See every subject<ArrowRight className="h-4 w-4" /></Link>}

                {(mocks || error) && (
                    <p className="mt-10 text-sm leading-7 text-dark-400">
                        AdultEdu is independent. These are our own practice questions, not real exam questions, and no exam board or company has approved them. You type many of the answers in the GCSE Maths mocks. The others are multiple choice. That means they cannot test everything a real exam does. Each mock tells you what it leaves out. Studying for the <Link to="/life-in-the-uk-test" className="text-primary-300 underline underline-offset-4">Life in the UK test</Link>? That has its own mock test.
                    </p>
                )}
            </div>
        </div>
    )
}

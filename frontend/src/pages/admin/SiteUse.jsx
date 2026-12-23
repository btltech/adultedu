import { useEffect, useState } from 'react'
import { Activity } from 'lucide-react'
import { apiGet, getUserMessage } from '../../lib/api'

const MEASURES = [
    { key: 'visit', label: 'Visits', noun: ['visit', 'visits'] },
    { key: 'lesson', label: 'Lessons opened', noun: ['lesson opened', 'lessons opened'] },
    { key: 'practice_start', label: 'Practice started', noun: ['practice started', 'practices started'] },
    { key: 'practice_finish', label: 'Practice finished', noun: ['practice finished', 'practices finished'] },
    { key: 'signup', label: 'New sign-ups', noun: ['new sign-up', 'new sign-ups'] },
]

const formatDay = (day, options) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', ...options })
const shortDay = (day) => formatDay(day, { day: 'numeric', month: 'short' })
const longDay = (day) => formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })
const amount = (measure, count) => `${count.toLocaleString('en-GB')} ${measure.noun[count === 1 ? 0 : 1]}`

/** A round number at or above the largest day, that also halves cleanly. */
function niceTop(highest) {
    if (highest <= 2) return 2
    const step = 10 ** Math.floor(Math.log10(highest))
    return [1, 2, 4, 6, 8, 10].map((size) => size * step).find((size) => size >= highest && size % 2 === 0)
}

function DailyChart({ measure, daily }) {
    const [active, setActive] = useState(null)
    const top = niceTop(Math.max(...daily.map((day) => day[measure.key])))
    const middle = Math.floor((daily.length - 1) / 2)
    const shown = active === null ? null : daily[active]

    // Tab reaches the chart once; the arrow keys then move between days.
    const move = (event) => {
        const next = { ArrowLeft: event.currentTarget.previousElementSibling, ArrowRight: event.currentTarget.nextElementSibling }[event.key]
        if (!next) return
        event.preventDefault()
        next.focus()
    }

    return (
        <figure>
            <figcaption className="text-lg font-semibold text-dark-50">{measure.label} each day</figcaption>
            <p aria-hidden="true" className="mt-1 h-6 text-sm text-dark-400">
                {shown ? <><strong className="text-dark-50">{amount(measure, shown[measure.key])}</strong> on {longDay(shown.day)}</> : 'Point at a bar to see that day.'}
            </p>
            <div className="mt-4 flex gap-3">
                <div aria-hidden="true" className="flex h-48 flex-col justify-between text-right text-xs leading-none text-dark-500">
                    <span>{top.toLocaleString('en-GB')}</span><span>{(top / 2).toLocaleString('en-GB')}</span><span>0</span>
                </div>
                <div className="min-w-0 flex-1">
                    <div className="relative h-48" onPointerLeave={() => setActive(null)}>
                        {['top-0', 'top-1/2'].map((position) => <div key={position} className={`absolute inset-x-0 ${position} border-t border-dark-700/60`} />)}
                        <div className="absolute inset-0 flex border-b border-dark-600">
                            {daily.map((day, index) => (
                                <button
                                    key={day.day}
                                    type="button"
                                    aria-label={`${longDay(day.day)}: ${amount(measure, day[measure.key])}`}
                                    tabIndex={index === (active ?? daily.length - 1) ? 0 : -1}
                                    onKeyDown={move}
                                    onPointerEnter={() => setActive(index)}
                                    onFocus={() => setActive(index)}
                                    onBlur={() => setActive(null)}
                                    className={`flex h-full min-w-0 flex-1 cursor-default items-end justify-center focus:outline-none ${daily.length > 30 ? 'px-[0.25px] sm:px-px' : 'px-px'}`}
                                >
                                    <span
                                        className={`block w-full max-w-[24px] rounded-t ${active === index ? 'bg-primary-300' : 'bg-primary-400'}`}
                                        style={{ height: `${(day[measure.key] / top) * 100}%` }}
                                    />
                                </button>
                            ))}
                        </div>
                    </div>
                    <div aria-hidden="true" className="mt-2 flex justify-between text-xs text-dark-500">
                        <span>{shortDay(daily[0].day)}</span><span>{shortDay(daily[middle].day)}</span><span>Today</span>
                    </div>
                </div>
            </div>
        </figure>
    )
}

function Table({ caption, columns, rows }) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-sm">
                <caption className="sr-only">{caption}</caption>
                <thead>
                    <tr className="border-b border-dark-700 text-dark-400">
                        {columns.map((column, index) => <th key={column} scope="col" className={`py-2 font-medium ${index ? 'pl-4 text-right' : 'text-left'}`}>{column}</th>)}
                    </tr>
                </thead>
                <tbody>
                    {rows.map(({ key, cells }) => (
                        <tr key={key} className="border-b border-dark-800 text-dark-200">
                            {cells.map((cell, index) => index
                                ? <td key={index} className="py-2 pl-4 text-right tabular-nums">{cell.toLocaleString('en-GB')}</td>
                                : <th key={index} scope="row" className="py-2 text-left font-normal">{cell}</th>)}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    )
}

export default function SiteUse() {
    const [days, setDays] = useState(30)
    const [measureKey, setMeasureKey] = useState('visit')
    const [report, setReport] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        let current = true
        setLoading(true)
        setError('')
        apiGet(`/admin/site-use?days=${days}`)
            .then((data) => { if (current) setReport(data) })
            .catch((failure) => { if (current) setError(getUserMessage(failure)) })
            .finally(() => { if (current) setLoading(false) })
        return () => { current = false }
    }, [days])

    const measure = MEASURES.find(({ key }) => key === measureKey)

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                    <span className="section-eyebrow"><Activity className="h-3.5 w-3.5" aria-hidden="true" /> Site use</span>
                    <h1 className="mt-3 text-3xl font-bold text-dark-50">Is the site being used?</h1>
                    <p className="mt-2 max-w-2xl text-sm leading-7 text-dark-400">
                        Daily totals, including people without an account. Admins, teachers and most bots are left out. One person can make several visits, so this is not a count of different people.
                    </p>
                </div>
                <div>
                    <label htmlFor="site-use-days" className="sr-only">Period</label>
                    <select id="site-use-days" value={days} onChange={(event) => setDays(Number(event.target.value))} className="rounded-lg border border-dark-600 bg-dark-800 px-3 py-2 text-sm text-dark-200">
                        <option value={7}>Last 7 days</option>
                        <option value={30}>Last 30 days</option>
                        <option value={90}>Last 90 days</option>
                    </select>
                </div>
            </div>

            {error && <p role="alert" className="solid-card p-5 text-dark-200">{error}</p>}
            {!report && loading && <p className="text-dark-400">Loading…</p>}

            {report && !error && (
                <div className={`space-y-6 transition-opacity ${loading ? 'opacity-50' : ''}`}>
                    <p className="text-sm text-dark-400">
                        {report.countingSince
                            ? `Visits, lessons and practice have been counted since ${formatDay(report.countingSince, { day: 'numeric', month: 'long', year: 'numeric' })}. Sign-ups go back further.`
                            : 'No visits, lessons or practice counted yet. Only sign-ups are shown.'}
                    </p>

                    <div role="group" aria-label="Choose what the chart shows" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                        {MEASURES.map(({ key, label }) => (
                            <button key={key} type="button" aria-pressed={key === measureKey} onClick={() => setMeasureKey(key)} className={`rounded-2xl border bg-dark-800 p-4 text-left transition-colors ${key === measureKey ? 'border-primary-400' : 'border-dark-700 hover:border-dark-500'}`}>
                                <span className="block text-sm text-dark-400">{label}</span>
                                <span className="mt-1 block text-2xl font-semibold text-dark-50">{report.totals[key].toLocaleString('en-GB')}</span>
                            </button>
                        ))}
                    </div>

                    <section className="solid-card p-5">
                        <DailyChart measure={measure} daily={report.daily} />
                        <details className="mt-5">
                            <summary className="cursor-pointer text-sm text-primary-300">Show the numbers for each day</summary>
                            <div className="mt-3">
                                <Table caption="Site use each day, newest first" columns={['Day', ...MEASURES.map(({ label }) => label)]} rows={[...report.daily].reverse().map((day) => ({ key: day.day, cells: [shortDay(day.day), ...MEASURES.map(({ key }) => day[key])] }))} />
                            </div>
                        </details>
                    </section>

                    <section aria-labelledby="popular-courses" className="solid-card p-5">
                        <h2 id="popular-courses" className="text-lg font-semibold text-dark-50">Most used courses</h2>
                        {report.courses.length === 0 ? <p className="mt-2 text-sm text-dark-400">No course use counted in this period.</p> : (
                            <div className="mt-3">
                                <Table caption="Course use in this period, most used first" columns={['Course', 'Lessons opened', 'Practice started', 'Practice finished']} rows={report.courses.map((course) => ({ key: course.id, cells: [course.title, course.lesson, course.practice_start, course.practice_finish] }))} />
                            </div>
                        )}
                    </section>
                </div>
            )}
        </div>
    )
}

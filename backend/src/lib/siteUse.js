import prisma from './db.js'

/** What is counted, and whether it belongs to a course. */
export const USAGE_EVENTS = {
    visit: { course: false },
    lesson: { course: true },
    practice_start: { course: true },
    practice_finish: { course: true },
}

const DAY_MS = 24 * 60 * 60 * 1000
// Cubot is a phone brand, not a bot.
const BOT = /(?<!cu)bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|curl|wget|python|axios|node|monitor|uptime/i
const londonDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' })

/** Programs that load pages without a person behind them. The value is never stored. */
export const looksAutomated = (userAgent) => !userAgent || BOT.test(userAgent)

/** The calendar day in the UK, as YYYY-MM-DD. */
export const dayOf = (date) => londonDay.format(date)

export async function countUse(event, trackId = '', now = new Date()) {
    // One statement, so people counted at the same moment are all included.
    await prisma.$executeRaw`
        INSERT INTO "daily_usage" ("day", "event", "track_id", "count")
        VALUES (${dayOf(now)}::date, ${event}, ${trackId}, 1)
        ON CONFLICT ("day", "event", "track_id") DO UPDATE SET "count" = "daily_usage"."count" + 1`
}

export async function siteUseReport(days, now = new Date()) {
    const today = new Date(`${dayOf(now)}T00:00:00Z`)
    const dayKeys = Array.from({ length: days }, (_, index) => new Date(today.getTime() - (days - 1 - index) * DAY_MS).toISOString().slice(0, 10))
    const since = new Date(`${dayKeys[0]}T00:00:00Z`)

    const [rows, first, accounts] = await Promise.all([
        prisma.dailyUsage.findMany({ where: { day: { gte: since } } }),
        prisma.dailyUsage.findFirst({ orderBy: { day: 'asc' }, select: { day: true } }),
        prisma.user.findMany({
            // A day early, as midnight in the UK is before midnight UTC in summer.
            where: { createdAt: { gte: new Date(since.getTime() - DAY_MS) }, role: { not: 'admin' } },
            select: { createdAt: true },
        }),
    ])

    const empty = { visit: 0, lesson: 0, practice_start: 0, practice_finish: 0, signup: 0 }
    const daily = new Map(dayKeys.map((day) => [day, { day, ...empty }]))
    const totals = { ...empty }
    const courses = new Map()

    for (const { day, event, trackId, count } of rows) {
        const entry = daily.get(day.toISOString().slice(0, 10))
        if (!entry || !(event in USAGE_EVENTS)) continue
        entry[event] += count
        totals[event] += count
        if (!trackId) continue
        const course = courses.get(trackId) || { id: trackId, lesson: 0, practice_start: 0, practice_finish: 0 }
        course[event] += count
        courses.set(trackId, course)
    }
    for (const { createdAt } of accounts) {
        const entry = daily.get(dayOf(createdAt))
        if (!entry) continue
        entry.signup += 1
        totals.signup += 1
    }

    const tracks = await prisma.track.findMany({ where: { id: { in: [...courses.keys()] } }, select: { id: true, title: true } })
    const titles = new Map(tracks.map((track) => [track.id, track.title]))
    return {
        countingSince: first?.day.toISOString().slice(0, 10) || null,
        totals,
        daily: [...daily.values()],
        courses: [...courses.values()]
            .map((course) => ({ ...course, title: titles.get(course.id) || 'Removed course' }))
            .sort((a, b) => (b.lesson + b.practice_start) - (a.lesson + a.practice_start) || a.title.localeCompare(b.title)),
    }
}

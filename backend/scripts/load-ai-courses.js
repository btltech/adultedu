#!/usr/bin/env node
// Adds the new AI lessons and activities to the live courses, and the plainer wording of older lessons.
//   node scripts/load-ai-courses.js                 shows what would change, writes nothing
//   node scripts/load-ai-courses.js --apply         saves a copy of what it changes, then writes
//   node scripts/load-ai-courses.js --undo=<file>   puts back the lessons in that copy
// Running it twice changes nothing the second time. Run check-ai-courses.mjs first.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import prisma from '../src/lib/db.js'
import { planCourse } from '../src/lib/courseAdditions.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const folder = path.join(here, '..', 'content-specs', 'ai-courses')
const args = process.argv.slice(2)
const undo = args.find((arg) => arg.startsWith('--undo='))?.slice(7)
const only = args.find((arg) => !arg.startsWith('--'))
const LIMITS = { timeout: 300_000, maxWait: 20_000 }

const readTrack = (db, slug) => db.track.findUnique({
    where: { slug },
    include: { topics: { orderBy: { sortOrder: 'asc' }, include: { lessons: { orderBy: { sortOrder: 'asc' } } } } },
})

async function load(spec, track, plan) {
    await prisma.$transaction(async (db) => {
        for (const { id, title, description, ukLevelId } of plan.topics) {
            const data = { trackId: track.id, title, description, ukLevelId }
            await db.topic.upsert({ where: { id }, create: { id, ...data }, update: data })
        }
        for (const { id, sortOrder } of plan.topicOrder) await db.topic.update({ where: { id }, data: { sortOrder } })
        for (const { id, title, version, contentBlocks, summary } of plan.updates) {
            // Only if nobody has edited the lesson since it was read. New work means a new review.
            const { count } = await db.lesson.updateMany({ where: { id, version }, data: { contentBlocks, summary, version: { increment: 1 }, reviewedAt: null, reviewedBy: null } })
            if (count !== 1) throw new Error(`"${title}" was edited while this was running. Nothing was changed in ${spec.track}. Run it again.`)
        }
        for (const { id, topicId, title, summary, estMinutes, contentBlocks, questions } of plan.lessons) {
            const data = { topicId, title, summary, estMinutes, contentBlocks, isPublished: true }
            await db.lesson.upsert({ where: { id }, create: { id, ...data }, update: data })
            for (const { id: questionId, ...question } of questions) await db.question.upsert({ where: { id: questionId }, create: { id: questionId, ...question }, update: question })
        }
        for (const { id, sortOrder } of plan.lessonOrder) await db.lesson.update({ where: { id }, data: { sortOrder } })
    }, LIMITS)
}

async function putBack(file) {
    const { lessons } = JSON.parse(fs.readFileSync(file, 'utf8'))
    await prisma.$transaction(async (db) => {
        for (const { id, contentBlocks, summary, reviewedAt, reviewedBy } of lessons) await db.lesson.update({ where: { id }, data: { contentBlocks, summary, reviewedAt, reviewedBy, version: { increment: 1 } } })
    }, LIMITS)
    console.log(`Put back ${lessons.length} lessons. New lessons and topics were left in place: unpublish them in the admin pages if you need to.`)
}

async function main() {
    if (undo) return putBack(undo)
    const apply = args.includes('--apply')
    const levels = await prisma.ukLevel.findMany()
    const work = []
    for (const file of fs.readdirSync(folder).filter((name) => name.endsWith('.json') && (!only || name === `${only}.json`))) {
        const spec = JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'))
        const track = await readTrack(prisma, spec.track)
        if (!track) { work.push({ spec, plan: { problems: [`Course ${spec.track} is not in the database.`] } }); continue }
        work.push({ spec, track, plan: planCourse(spec, track, levels) })
    }
    for (const { spec, track, plan } of work) {
        if (plan.problems.length) { console.log(`${spec.track}: ${plan.problems.join(' ')}`); continue }
        const known = new Set(track.topics.flatMap((topic) => topic.lessons.map(({ id }) => id)))
        const fresh = plan.lessons.filter(({ id }) => !known.has(id))
        console.log(`${spec.track}: ${fresh.length} new lessons, ${fresh.reduce((sum, one) => sum + one.questions.length, 0)} new questions, ${plan.updates.length} existing lessons to change`)
    }
    if (!work.length || work.some(({ plan }) => plan.problems.length)) { console.log('Nothing was changed.'); process.exitCode = 1; return undefined }
    if (!apply) { console.log('This was a trial run. Nothing was changed. Add --apply to do it.'); return undefined }

    const ids = work.flatMap(({ plan }) => plan.updates.map(({ id }) => id))
    if (ids.length) {
        const backups = path.join(here, '..', 'prisma', 'backups')
        fs.mkdirSync(backups, { recursive: true })
        const file = path.join(backups, `ai-courses-before-${Date.now()}.json`)
        fs.writeFileSync(file, JSON.stringify({ lessons: await prisma.lesson.findMany({ where: { id: { in: ids } } }) }), { flag: 'wx' })
        console.log(`Saved the ${ids.length} lessons as they were: ${file}`)
    }
    for (const { spec, track, plan } of work) { await load(spec, track, plan); console.log(`${spec.track}: done`) }
    return undefined
}

main().catch((error) => { console.error(error.message); process.exitCode = 1 }).finally(() => prisma.$disconnect())

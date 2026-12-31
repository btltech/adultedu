#!/usr/bin/env node
// Checks backend/content-specs/ai-courses/*.json before anything is loaded.
//   node scripts/check-ai-courses.mjs [slug]
// Every Python exercise is run in the same Python that learners get.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const folder = path.join(here, '..', 'content-specs', 'ai-courses')
const frontend = path.join(here, '..', '..', 'frontend')
const TEXT = new Set(['heading', 'subheading', 'paragraph', 'code', 'callout'])
const CLAIMS = /(government|DfE|GOV\.UK)[- ](approved|endorsed|accredited|backed)|accredited|official badge|earns? (you )?a qualification/i

let session
async function python() {
    if (session) return session
    const { loadPyodide } = await import(pathToFileURL(createRequire(path.join(frontend, 'package.json')).resolve('pyodide/pyodide.mjs')))
    const { createSession } = await import(pathToFileURL(path.join(frontend, 'src/lib/python/session.js')))
    session = createSession(await loadPyodide({ indexURL: `${path.join(frontend, 'node_modules/pyodide')}/` }))
    return session
}

const text = (value) => typeof value === 'string' && value.trim() !== ''
const texts = (value, least = 1) => Array.isArray(value) && value.length >= least && value.every(text)
const repeated = (list) => list.filter((item, i) => list.indexOf(item) !== i)
const combinations = (lists) => lists.reduce((all, list) => all.flatMap((one) => list.map((item) => [...one, item])), [[]])

const WIDGETS = {
    'decision-lab'(b, bad) {
        if (!texts(b.choices, 2)) bad('needs at least two choices')
        for (const c of b.cases || []) {
            if (!text(c.title) || !texts(c.text) || !text(c.why)) bad(`case "${c.title}" is missing a title, text or why`)
            if (!(Number.isInteger(c.answer) && c.answer >= 0 && c.answer < b.choices.length)) bad(`case "${c.title}" has no right answer`)
            if ((c.details || []).some((d) => !text(d.label) || !text(d.text))) bad(`case "${c.title}" has an empty detail`)
        }
        if (!(b.cases?.length >= 3)) bad('needs at least three cases')
        if (new Set((b.cases || []).map((c) => c.answer)).size < 2) bad('every case has the same answer')
    },
    'automation-lab'(b, bad) {
        const ids = (b.cases || []).map((c) => c.id)
        if (!text(b.goal) || !text(b.done)) bad('needs a goal and a done message')
        if (ids.length < 3 || repeated(ids).length) bad('needs at least three cases with different ids')
        for (const c of b.cases || []) if (!text(c.title) || !text(c.why) || typeof c.run !== 'boolean') bad(`case ${c.id} is incomplete`)
        for (const p of b.parts || []) {
            if (!text(p.label) || !(p.options?.length >= 2) || repeated(p.options.map((o) => o.id)).length) bad(`part ${p.key} is incomplete`)
            for (const o of p.options || []) {
                if (!text(o.text)) bad(`option ${o.id} has no text`)
                if ((o.matches || []).some((id) => !ids.includes(id))) bad(`option ${o.id} names an unknown case`)
                if (o.safe === false && !text(o.why)) bad(`option ${o.id} is unsafe with no reason`)
            }
        }
        const working = combinations((b.parts || []).map((p) => p.options)).filter((chosen) => chosen.every((o) => o.safe !== false)
            && b.cases.every((c) => chosen.every((o) => !o.matches || o.matches.includes(c.id)) === c.run))
        if (working.length !== 1) bad(`${working.length} combinations work; there should be one`)
    },
    'settings-lab'(b, bad) {
        const groups = Object.fromEntries((b.groups || []).map((g) => [g.key, g.options.map((o) => o.id)]))
        if (!text(b.request) || !text(b.goal) || !text(b.done)) bad('needs a request, a goal and a done message')
        for (const g of b.groups || []) {
            if (!text(g.label) || !(g.options?.length >= 2) || g.options.some((o) => !text(o.label))) bad(`group ${g.key} is incomplete`)
            if (g.start && !groups[g.key].includes(g.start)) bad(`group ${g.key} starts on an unknown option`)
            if (b.target?.[g.key] && !text(g.hint)) bad(`group ${g.key} has no hint`)
        }
        for (const [key, value] of Object.entries(b.target || {})) if (!groups[key]?.includes(value)) bad(`target ${key}=${value} is unknown`)
        if ((b.groups || []).every((g) => (g.start ?? g.options[0].id) === (b.target?.[g.key] ?? g.start ?? g.options[0].id))) bad('is already right at the start')
        for (const mix of combinations((b.changesAnswer || []).map((key) => groups[key] || ['?']))) if (!text(b.answers?.[mix.join('|')])) bad(`has no answer for ${mix.join('|')}`)
    },
    'fact-check-lab'(b, bad) {
        const wrong = (b.sentences || []).filter((s) => s.problem).length
        if (!text(b.source?.title) || !(texts(b.source.text) || b.source.rows?.length)) bad('has no source')
        if ((b.source?.rows || []).some((row) => row.length !== b.source.columns?.length)) bad('has a row of the wrong length')
        if (repeated((b.source?.rows || []).map((row) => row[0])).length) bad('has two rows with the same first cell')
        if (!wrong || wrong === b.sentences.length) bad('needs both right and wrong sentences')
        for (const s of b.sentences || []) if (!text(s.text) || !text(s.why)) bad('has a sentence without a reason')
        if (!text(b.done)) bad('has no done message')
    },
}

async function checkBlock(b, bad) {
    if (TEXT.has(b.type)) { if (!text(b.content)) bad(`empty ${b.type}`); return }
    if (b.type === 'list') { if (!texts(b.items)) bad('empty list'); return }
    const note = (say) => bad(`${b.widget || b.type} "${b.title}" ${say}`)
    if (!text(b.title)) note('has no title')
    if (b.type === 'interactive') return WIDGETS[b.widget] ? WIDGETS[b.widget](b, note) : note('is an unknown widget')
    if (b.type === 'writing_activity') { if (!text(b.prompt) || !texts(b.checklist, 3) || !text(b.wordGuide)) note('needs a prompt, a length and a checklist'); return undefined }
    if (b.type === 'written_answer') {
        if (!text(b.prompt) || !(b.points?.length >= 3) || b.points.some((p) => !text(p.say) || !text(p.hint)) || !text(b.model?.text)) note('needs a prompt, three points with hints and a model answer')
        return undefined
    }
    if (b.type !== 'code_exercise') return note('is an unknown block type')
    if (!text(b.prompt) || !text(b.starter) || !text(b.solution) || !texts(b.hints) || !(b.checks?.length >= 2)) return note('is incomplete')
    if (`${b.starter}\n${b.solution}`.split('\n').some((line) => line.length > 72)) note('has a line over 72 characters')
    const { check } = await python()
    const failed = check(b.solution, b.checks).map((r, i) => (r.ok ? null : `${b.checks[i].say}: ${r.why || ''} ${r.got || ''}`)).filter(Boolean)
    if (failed.length) note(`the solution fails: ${failed.join('; ')}`)
    const started = check(b.starter, b.checks)
    if (started.every((r) => r.ok)) note('the starter already passes')
    if (started.some((r) => /SyntaxError|IndentationError/.test(r.got || ''))) note('the starter has a syntax error')
    return undefined
}

const slugs = process.argv[2] ? [process.argv[2]] : fs.readdirSync(folder).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5))
let problems = 0
for (const slug of slugs) {
    const spec = JSON.parse(fs.readFileSync(path.join(folder, `${slug}.json`), 'utf8'))
    const say = (where) => (what) => { problems += 1; console.log(`${slug}: ${where}: ${what}`) }
    if (spec.track !== slug) say('file')('track does not match the file name')
    const all = JSON.stringify(spec)
    if (CLAIMS.test(all)) say('file')(`claims approval or a qualification: ${all.match(CLAIMS)[0]}`)
    if (/[—\u{1F300}-\u{1FAFF}]/u.test(all)) say('file')('has an em dash or emoji')
    for (const key of repeated([...(spec.newLessons || []), ...(spec.newTopics || [])].map((l) => l.key))) say('file')(`key ${key} is used twice`)
    for (const insert of spec.inserts || []) {
        const bad = say(`insert in "${insert.lessonTitle}"`)
        if (!text(insert.lessonId)) bad('no lessonId')
        await checkBlock(insert.block, bad)
    }
    for (const rewrite of spec.rewrites || []) {
        const bad = say(`new wording for "${rewrite.lessonTitle}"`)
        if (!text(rewrite.lessonId) || !text(rewrite.summary) || !/^[0-9a-f]{24}$/.test(rewrite.from || '')) bad('is missing an id, summary or fingerprint')
        for (const block of rewrite.blocks) await checkBlock(block, bad)
        if (rewrite.blocks.filter((b) => b.type === 'writing_activity').length !== 1 || rewrite.blocks.at(-1).type !== 'writing_activity' || !rewrite.blocks.at(-1).key) bad('should end with one closing task that has a key')
        for (const sentence of rewrite.blocks.flatMap((b) => (b.type === 'code' ? [] : [b.content || b.prompt || '', ...(b.items || [])])).join('\n').split(/(?<=[.!?:])["”’)]?\s+|\n/)) {
            if (sentence.split(/\s+/).length > 22) bad(`has a long sentence: ${sentence.slice(0, 60)}`)
        }
    }
    const prompts = []
    for (const lesson of spec.newLessons || []) {
        const bad = say(`lesson "${lesson.title}"`)
        if (!text(lesson.key) || !text(lesson.topic) || !text(lesson.summary) || !(lesson.estMinutes > 0)) bad('is missing a key, topic, summary or time')
        for (const block of lesson.blocks) await checkBlock(block, bad)
        if (lesson.blocks.at(-1).type !== 'writing_activity') bad('should end with a writing activity')
        if (!lesson.blocks.some((b) => ['interactive', 'code_exercise'].includes(b.type))) bad('has no activity')
        const words = lesson.blocks.filter((b) => TEXT.has(b.type) || b.type === 'list').map((b) => b.content || b.items.join(' ')).join(' ').split(/\s+/).length
        if (words < 1200 || words > 2600) bad(`has ${words} words`)
        if (lesson.questions?.length !== 12) bad(`has ${lesson.questions?.length} questions, not 12`)
        const places = [0, 0, 0, 0]
        let longest = 0
        for (const q of lesson.questions || []) {
            const where = `question "${q.prompt?.slice(0, 50)}"`
            if (!text(q.prompt) || !text(q.explanation) || !text(q.objective) || !(q.difficulty >= 1 && q.difficulty <= 5)) bad(`${where} is incomplete`)
            if (!texts(q.options, 4) || q.options.length !== 4 || repeated(q.options.map((o) => o.trim().toLowerCase())).length) { bad(`${where} needs four different options`); continue }
            if (!(Number.isInteger(q.correct) && q.correct >= 0 && q.correct < 4)) { bad(`${where} has no right answer`); continue }
            if (/(all|none) of the above|option [A-D]\b/i.test(`${q.options.join(' ')} ${q.explanation}`)) bad(`${where} refers to other options`)
            places[q.correct] += 1
            if (q.options.every((o, i) => i === q.correct || o.length < q.options[q.correct].length)) longest += 1
            prompts.push(q.prompt.trim().toLowerCase())
        }
        if (Math.max(...places) > 4) bad(`right answers are bunched: ${places}`)
        if (longest > 5) bad(`the right answer is the longest in ${longest} questions`)
    }
    for (const prompt of repeated(prompts)) say('questions')(`repeated: ${prompt}`)
    console.log(`${slug}: ${spec.newLessons?.length || 0} new lessons, ${spec.inserts?.length || 0} activities added to existing lessons, ${spec.rewrites?.length || 0} lessons reworded`)
}
console.log(problems ? `${problems} problems` : 'No problems')
process.exitCode = problems ? 1 : 0

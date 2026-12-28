/**
 * Method marks for A-Level Maths, given for the working and not for the answer.
 * A question lists its marks in `typed.method`:
 *
 *   { letters: 'xy', degrees: true, routes: [[
 *       { mark: 'M', why: 'Differentiate', show: 'dy/dx = 3x² − 12x', form: ['x²', 'x'] },
 *       { mark: 'A', why: 'Both terms right', show: 'dy/dx = 3x² − 12x' },
 *   ]] }
 *
 * M is for a right method. `form` gives it to a line of the right shape even
 * when one number in it is wrong. A is for accuracy, so the line must be right.
 * `accept` lists other ways to write a step, and each route is another method.
 *
 * Each mark needs its own evidence. When an earlier step would also pass for a
 * later one, because it is the same equation before the work is done, the later
 * step has to be laid out the way it is shown. A later step can still show an
 * earlier one that the learner did in their head.
 */
import { amountsOf, isLaidOutAs, isSame, isSameRelation, isSameShape, lettersIn, readAlgebra, wholeOf } from './algebra.js'

const MAX_LENGTH = 2000
// "1 x 24 + 0" is still only 24.
const plain = (text) => text.replace(/ [+-] 0(?= |$)/g, '').replace(/(^|[^\d/^] )1 \* /g, '$1').replace(/^= /, '')
const isNumber = (side) => /^[-+]? ?[\d.]+$/.test(plain(side.text))
const isName = (side) => /^[a-zθαβλσμ](?:_\S+)?$|^@\w+$/.test(side.text)
const valueOf = (side) => side.work({ '±': 1 })

/** "x = 3" written the way a finished answer is. */
function solved({ left, right }) {
    if (isName(left) && isNumber(right)) return valueOf(right)
    if (isName(right) && isNumber(left)) return valueOf(left)
    return null
}

const near = (a, b, share = 1e-9) => Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * share)

/** What a step may look like: an equation, or the side that has been worked out. */
function readTargets(step, options) {
    const targets = { expressions: [], relations: [] }
    for (const text of [step.show, ...(step.accept || [])]) {
        const { expressions, relations } = readAlgebra(text, options)
        // "(n − 1)² = n² − 2n + 1" is always true, so either side shows the step.
        const isWorkedOut = relations.length && relations.every(({ left, right, sign }) => sign === '=' && isSame(left, right))
        if (!isWorkedOut) targets.relations.push(...relations)
        // The last side of "S = 5(6 + 36) = 210", but not the zero of "2x − 6 = 0".
        const last = expressions[expressions.length - 1]
        const isResult = relations.every(({ sign }) => sign === '=') && isName(expressions[0] || { text: '' })
        if (!relations.length || isWorkedOut) targets.expressions.push(...expressions)
        else if (isResult) targets.expressions.push(last)
    }
    return targets
}

function readRoutes(method, answer) {
    const texts = method.routes.flat().flatMap((step) => [step.show, ...(step.accept || []), ...(step.form || [])])
    const options = { letters: `${method.letters || ''}${lettersIn(answer, ...texts)}`, degrees: !!method.degrees }
    return {
        options,
        routes: method.routes.map((route) => route.map((step) => {
            const targets = readTargets(step, options)
            const terms = (step.form || []).map((term) => readAlgebra(term, options).expressions[0])
            return { ...step, targets, terms, amounts: terms.length ? targets.expressions.map((side) => amountsOf(side, terms)).filter(Boolean) : [] }
        })),
    }
}

/** The marks for a question, or null when it has none or its explanation has since been rewritten. */
export function methodOf(meta, explanation) {
    const method = meta?.typed?.method
    if (!Array.isArray(method?.routes) || !method.routes.length) return null
    const sound = method.routes.every((route) => Array.isArray(route) && route.length === method.routes[0].length
        && route.every((step) => typeof step?.show === 'string' && typeof step.why === 'string'))
    // The first route is the one the explanation shows, word for word.
    return sound && method.routes[0].every(({ show }) => String(explanation || '').includes(show)) ? method : null
}

/** Reads working once, and says what in it shows a step. */
function readWorking(working, { options, prompt, answer }) {
    const asked = readAlgebra(prompt, options)
    const final = readAlgebra(answer, options)
    const givenNumbers = asked.expressions.filter(isNumber).map(valueOf)
    const finals = final.expressions.filter((side) => !side.names.size && !side.tuple).map(valueOf)
    // A step can have the same value as the question or the answer. Only its layout then shows the method.
    const given = { expressions: [...asked.expressions, ...final.expressions], relations: [...asked.relations, ...final.relations] }
    const shown = readAlgebra(String(working || '').slice(0, MAX_LENGTH), options)

    // Copying the question, or writing only the answer, is not a method.
    const expressions = shown.expressions.filter((side) => {
        if (!isNumber(side)) return true
        const value = valueOf(side)
        return !givenNumbers.some((each) => near(value, each)) && !finals.some((each) => near(value, each, 0.0035))
    })
    const relations = shown.relations.filter((relation) => {
        const value = solved(relation)
        return value === null || !finals.some((each) => near(value, each, 0.0035))
    })

    const parts = (text) => plain(text).replace(/[*()]/g, '').split(' ').filter(Boolean).sort().join(' ')
    const isGiven = (side) => given.expressions.some((each) => !isNumber(each) && isSame(each, side))
    const isCopied = (whole) => [...given.expressions, ...given.relations.map(wholeOf)].some((each) => parts(each.text) === parts(whole.text))
    // A step inside a longer line counts, but not when it is only a part of the question or the answer.
    const givenPieces = [...asked.pieces, ...final.pieces]
    const pieces = shown.pieces.filter((side) => !isNumber(side) && !isName(side) && !givenPieces.some((each) => parts(each.text) === parts(side.text)))
    const isPart = (target, layout) => {
        const rewrites = isGiven(target) || givenPieces.some((each) => isSame(each, target))
        return pieces.some((side) => isSame(target, side) && (!layout || isSameShape(target, side, layout))
            && (!rewrites || (!isCopied(side) && isSameShape(target, side, { countNumbers: true }))))
    }
    const isSeen = ({ targets }, layout = null) => (
        targets.expressions.some((target) => isPart(target, layout))
        || targets.expressions.some((target) => {
            const rewrites = isGiven(target)
            return expressions.some((side) => isSame(target, side) && (!layout || isSameShape(target, side, layout)) && (!rewrites || (!isCopied(side) && isSameShape(target, side))))
        })
        || targets.relations.some((target) => {
            const rewrites = given.relations.some((each) => isSameRelation(each, target))
            return relations.some((relation) => isSameRelation(target, relation) && (!layout || isLaidOutAs(target, relation, layout))
                && (!rewrites || (!isCopied(wholeOf(relation)) && isSameShape(wholeOf(target), wholeOf(relation), { countTerms: false }))))
        })
    )
    // A slip: the right terms, with one of the numbers in front of them wrong.
    const slips = ({ terms, amounts }) => (terms.length ? expressions.filter((side) => {
        const own = !isGiven(side) && amountsOf(side, terms)
        return own && (terms.length === 1 || amounts.some((right) => right.filter((amount, at) => !near(amount, own[at], 1e-6)).length <= 1))
    }) : [])
    return { isSeen, slips }
}

function markRoute(route, work, readAs) {
    // How closely a line must follow the layout of each step, so that an earlier step does not pass for it
    // before the work is done. Counting the terms tells 9x² + 12x + 4 − 5 from 9x² + 12x − 1.
    const layouts = route.map((step, at) => {
        const earlier = route.slice(0, at).filter(({ show }) => show !== step.show).map(({ show }) => readAs(show))
        const passes = (layout) => earlier.some((line) => line.isSeen(step, layout))
        if (!passes(null)) return null
        return { countTerms: passes({ countTerms: false }) }
    })
    const seen = route.map((step, at) => work.isSeen(step, layouts[at]))
    // A line with a slip in it can show one step only, and not one that another step is right about.
    const used = route.flatMap((step, at) => (seen[at] ? step.targets.expressions : []))
    route.forEach((step, at) => {
        if (seen[at]) return
        const slip = work.slips(step).find((side) => !used.some((each) => isSame(each, side)))
        if (!slip) return
        seen[at] = true
        used.push(slip)
    })
    return route.map((step, at) => ({ mark: step.mark || 'M', why: step.why, show: step.show, seen: seen[at] }))
}

export function markMethod({ method, working, isCorrect, prompt = '', answer = '' }) {
    const { options, routes } = readRoutes(method, answer)
    const readAs = (text) => readWorking(text, { options, prompt, answer })
    const work = readAs(working)
    const marked = routes.map((route) => markRoute(route, work, readAs))
    const count = (route) => route.filter(({ seen }) => seen).length
    const best = marked.reduce((top, route) => (count(route) > count(top) ? route : top))
    return {
        got: count(best) + (isCorrect ? 1 : 0),
        outOf: best.length + 1,
        steps: best,
        slips: [],
        shown: !!String(working || '').trim(),
        method: true,
    }
}

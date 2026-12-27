/**
 * Marking for questions where the learner types a number instead of picking a
 * choice. A question opts in with `"typed": {}` in its sourceMeta. Its choices
 * and stored answer stay as they are, so the same question still works with
 * choices in reviews, and a teacher who corrects the answer corrects both.
 *
 * `"typed": {"close": true}` is for science, where the stored answer is often
 * rounded and nobody says so: 6.52 is then right for 6.5. When a whole number
 * was rounded to tens or more, `close` is its significant figures instead.
 *
 * `"typed": {"algebra": true}` is for A-Level answers such as "y = 3x − 5" or
 * "(3, −2)". Any way of writing the same algebra is right.
 */
import { isSame, isSameRelation, lettersIn, readAlgebra } from './algebra.js'

/** Sent in front of a typed answer, because a bare "2" means the third choice. */
export const TYPED_PREFIX = 'typed:'

const VULGAR = { '¼': '1/4', '½': '1/2', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅕': '1/5', '⅖': '2/5', '⅗': '3/5', '⅘': '4/5', '⅙': '1/6', '⅚': '5/6', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8' }
const NUMBER = String.raw`-?(?:\d+ \d+\/\d+|\d+\/\d+|(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)`
const WHOLE_NUMBER = new RegExp(`^${NUMBER}$`)
const NUMBER_IN_TEXT = new RegExp(`^(.*?)(${NUMBER})(.*)$`)

function tidy(value) {
    return String(value ?? '')
        .replace(/[¼½¾⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/g, (symbol) => ` ${VULGAR[symbol]} `)
        .replace(/[−–—]/g, '-')
        .replace(/⁄/g, '/')
        .replace(/\s+/g, ' ')
        .replace(/ ?\/ ?/g, '/')
        .replace(/- (?=[\d.])/g, '-')
        .trim()
}

function gcd(a, b) {
    while (b) [a, b] = [b, a % b]
    return a < 0n ? -a : a
}

/** An exact value, so 0.1 + 0.2 style rounding can never mark a right answer wrong. */
function parseNumber(text) {
    if (!WHOLE_NUMBER.test(text) || text.length > 24) return null
    const negative = text.startsWith('-')
    const body = text.replace('-', '').replace(/,/g, '')
    let top, bottom = 1n, places = 0, kind = 'number'
    if (body.includes('/')) {
        const [fraction, whole] = body.split(' ').reverse()
        kind = whole === undefined ? 'fraction' : 'mixed'
        const [a, b] = fraction.split('/').map(BigInt)
        if (b === 0n) return null
        top = a + BigInt(whole || 0) * b
        bottom = b
    } else {
        const [whole, decimals = ''] = body.split('.')
        places = decimals.length
        top = BigInt(`${whole || 0}${decimals}`)
        bottom = 10n ** BigInt(places)
    }
    return { top: negative ? -top : top, bottom, places, kind }
}

const same = (a, b) => a.top * b.bottom === b.top * a.bottom

/** Whether `exact` rounds to `rounded`, where one step of rounding is stepTop/stepBottom. */
function roundsTo(exact, rounded, stepTop, stepBottom) {
    const difference = exact.top * rounded.bottom - rounded.top * exact.bottom
    const size = difference < 0n ? -difference : difference
    return 2n * size * stepBottom <= stepTop * exact.bottom * rounded.bottom
}

/** Whether a longer answer comes to the stored one, without being far from it. */
function isCloseTo(answer, value, close, percent = 3n) {
    const digits = String(value.top < 0n ? -value.top : value.top)
    const step = Number.isInteger(close) && value.places === 0 ? 10n ** BigInt(Math.max(0, digits.length - close)) : 1n
    const difference = answer.top * value.bottom - value.top * answer.bottom
    const size = difference < 0n ? -difference : difference
    const whole = (value.top < 0n ? -value.top : value.top) * answer.bottom
    return roundsTo(answer, value, step, value.bottom) && size * 100n <= whole * percent
}

function splitOption(option) {
    const match = tidy(option).match(NUMBER_IN_TEXT)
    return match ? { before: match[1].trim(), number: match[2], after: match[3].trim() } : null
}

/** Matches the unit after a number, however it is spaced: "cm²", "cm 2", "cm^2". */
function unitAtEnd(unit) {
    const letters = [...unit.replace(/\s/g, '')].map((letter) => ({ '²': '(?:²|\\^?2)', '³': '(?:³|\\^?3)' })[letter]
        || letter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    return new RegExp(`(?<=[\\d.] ?)${letters.join(' ?')}\\.?$`)
}

/** "y = 3x − 5" is typed as 3x − 5 beside "y =". A circle's equation is typed whole. */
function algebraQuestion(answerText, method) {
    const answer = String(answerText ?? '').trim()
    const [, before = '', rest] = answer.match(/^((?:[a-zA-Zθ][₀-₉ₙ]*|dy\/dx|f⁻¹\(x\)|f′\(x\)|[fg]{1,2}\(x\)) =)\s*([^=]+)$/) || [null, '', answer]
    const options = { letters: lettersIn(rest), degrees: !!method?.degrees }
    const { expressions, relations } = readAlgebra(rest, options)
    if (!expressions.length) return null
    return { algebra: true, before, after: '', options, expressions, relations }
}

function markAlgebra(spec, typed) {
    let text = String(typed ?? '').trim()
    if (!text) return again('Type your answer first.')
    const lead = spec.before.replace(/\s/g, '').toLowerCase()
    if (lead && text.replace(/\s/g, '').toLowerCase().startsWith(lead)) text = text.slice(text.indexOf('=') + 1)
    const { expressions, relations } = readAlgebra(text, spec.options)
    if (spec.relations.length) {
        if (!relations.length) return again('Type the whole equation or inequality, with its sign.')
        // Both halves of "−2 < x < 5" have to be there, and nothing that is wrong.
        const all = (wanted, found) => wanted.every((one) => found.some((other) => isSameRelation(one, other)))
        return { isCorrect: all(spec.relations, relations) && all(relations, spec.relations) }
    }
    if (!expressions.length) return again('We could not read that. Type powers like x^2, roots like √(3) and fractions like (x+1)/2.')
    const [wanted] = spec.expressions
    if (expressions.some((side) => isSame(side, wanted))) return { isCorrect: true }
    if (wanted.names.has('c') && expressions.every((side) => !side.names.has('c'))) {
        const noConstant = { ...wanted, work: (env) => wanted.work({ ...env, c: 0 }), names: new Set([...wanted.names].filter((name) => name !== 'c')) }
        if (expressions.some((side) => isSame(side, noConstant))) return again('You are nearly there. What does every indefinite integral need at the end?')
    }
    return { isCorrect: false }
}

/**
 * How to show and mark a typed question, or null when it cannot be typed.
 * Every choice must have the same words round its number ("£", "cm", "x ="),
 * because those words are printed beside the box.
 */
export function typedQuestion({ type, options, answerText, meta, prompt = '' }) {
    if (!meta?.typed || typeof meta.typed !== 'object') return null
    if (meta.typed.algebra) return algebraQuestion(answerText, meta.typed.method)
    const correct = splitOption(answerText)
    const value = correct && parseNumber(correct.number)
    if (!value) return null
    if (type !== 'short_answer') {
        if (!Array.isArray(options) || options.length < 2) return null
        const alike = options.map(splitOption).every((part) => part && part.before === correct.before && part.after === correct.after)
        if (!alike) return null
    }
    // Money is always given to the nearest penny, even when nobody says so.
    const money = /£$/.test(correct.before) && value.places === 2
    const asksToRound = money || /decimal place|significant figure|\bs\.?f\b|\bd\.?p\b|nearest|\bround/i.test(prompt)
    return {
        before: correct.before,
        after: correct.after,
        value,
        asksToRound,
        wantsFraction: /as an? (?:\w+ ){0,3}fraction|as fractions/i.test(prompt),
        wantsSimplest: /simplest|simplif|lowest terms/i.test(prompt),
        wantsDecimal: /as a decimal/i.test(prompt),
        wantsImproper: /improper/i.test(prompt),
        wantsMixed: /(?:as|to) a mixed number/i.test(prompt),
        close: meta.typed.close || false,
        isChance: /probabilit|\bchance|\bP\(/i.test(prompt),
    }
}

const again = (message) => ({ retry: true, isCorrect: false, message })

/**
 * Mark what was typed. `retry` means it should not count yet: it was not a
 * number, or it is the right value given in a form the question did not ask for.
 */
export function markTyped(spec, typed) {
    if (spec.algebra) return markAlgebra(spec, typed)
    let text = tidy(typed).toLowerCase()
    if (!text) return again('Type your answer first.')

    // People often type the words that are already printed beside the box.
    const before = tidy(spec.before).toLowerCase()
    const after = tidy(spec.after).toLowerCase()
    text = text.replace(/ ?= ?/g, '=')
    const lead = before.replace(/ ?= ?/g, '=')
    if (lead && text.startsWith(lead)) text = text.slice(lead.length).trim()
    else if (lead && text.startsWith(`-${lead}`)) text = `-${text.slice(lead.length + 1).trim()}`
    let percent = false
    const unit = after && text.match(unitAtEnd(after))
    if (unit) {
        text = text.slice(0, unit.index).trim()
    } else if (/^[^%]*\d ?%$/.test(text)) {
        percent = true
        text = text.slice(0, -1).trim()
    }

    if (/^-?\d+,\d{1,2}$/.test(text)) return again('Use a full stop for a decimal, such as 2.5.')
    const answer = parseNumber(text)
    if (!answer) {
        const typedUnit = /^-?[\d.,/ ]+[a-z£%°²³]/i.test(text) || /^£/.test(text)
        return again(typedUnit && (before || after)
            ? `Type only the number. The answer is already in ${[before, after].filter(Boolean).join(' ')}.`
            : 'Type a number, such as 12, 2.5, −3 or 3/4. For one and a half, type 1.5 or 3/2.')
    }

    const { value } = spec
    const isFraction = (number) => number.kind !== 'number'
    if (percent) {
        if (!(isFraction(value) || spec.isChance) || spec.wantsFraction || spec.wantsDecimal) return again('The answer is not a percentage. Check what the question asks for.')
        answer.bottom *= 100n
    }

    if (same(answer, value)) {
        if (isFraction(answer)) {
            const isWhole = value.top % value.bottom === 0n
            if (!isFraction(value) && (isWhole || spec.wantsDecimal || spec.asksToRound)) {
                return again('You are nearly there. Finish the sum and type it without a fraction.')
            }
            if (spec.wantsImproper && answer.kind === 'mixed') return again('Type it as one fraction, with no whole number in front.')
            if (spec.wantsMixed && answer.kind !== 'mixed') return again('That is the right value. Now type it as a mixed number, such as 1 1/2.')
            if (spec.wantsSimplest && gcd(answer.top, answer.bottom) !== 1n) return again('That is the right value. Now simplify the fraction.')
        } else if ((spec.wantsFraction || spec.wantsImproper || spec.wantsMixed) && isFraction(value)) {
            return again('That is the right value. Now type it as a fraction, such as 3/4.')
        }
        return { isCorrect: true }
    }

    if (after === '%' && same({ top: answer.top * 100n, bottom: answer.bottom }, value)) {
        return again('Give your answer as a percentage. 0.2 is 20%, for example.')
    }

    if (isFraction(value)) {
        const places = answer.places + (percent ? 2 : 0)
        const big = value.top * value.top >= value.bottom * value.bottom
        if (!isFraction(answer) && (places >= 2 || (big && places === 1)) && roundsTo(value, answer, 1n, 10n ** BigInt(places))) {
            return again('That has been rounded. Type the exact answer as a fraction, such as 3/4.')
        }
        return { isCorrect: false }
    }

    // Right working, but not rounded as the question asks.
    if (spec.asksToRound) {
        let stepTop = 1n
        const whole = value.top < 0n ? -value.top : value.top
        if (value.places === 0) while (whole && whole % (stepTop * 10n) === 0n) stepTop *= 10n
        if ((isFraction(answer) || answer.places > value.places || stepTop > 1n)
            && roundsTo(answer, value, stepTop, value.bottom)) {
            return again('You are nearly there. Round your answer the way the question asks.')
        }
    }
    if (spec.close && !spec.asksToRound && !isFraction(answer) && isCloseTo(answer, value, spec.close)) return { isCorrect: true }
    // In science 7 for 6.7 is the right working too, but 1 for 1.45 is only a guess.
    const isNearWhole = spec.close && answer.kind === 'number' && answer.places === 0
        && isCloseTo(value, answer, true, 10n)
    if ((answer.places >= 1 || isNearWhole) && answer.places < value.places && roundsTo(value, answer, 1n, answer.bottom)) {
        return again('You are nearly there. Your answer has been rounded too much, so give more decimal places.')
    }
    return { isCorrect: false }
}

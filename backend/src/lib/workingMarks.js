/**
 * Marks for working in typed maths questions. A question lists its steps in
 * `typed.steps`, each one a sum copied from its explanation, such as
 * "28 × 61.5 = 1722". A step earns its mark when its value turns up anywhere in
 * the learner's working, so the layout and the order do not matter.
 */

const FUNCTIONS = new Set(['sin', 'cos', 'tan', '√'])
const WORDS = { times: '*', plus: '+', minus: '-', of: '*' }
// Written after a number and left out of the sum.
const UNITS = new Set(['cm', 'mm', 'km', 'm', 'g', 'kg', 'mg', 'ml', 'l', 'litre', 'litres', 's', 'sec', 'secs', 'seconds', 'min', 'mins', 'minutes', 'h', 'hr', 'hrs', 'hour', 'hours', 'days', 'years', 'months', 'weeks', 'mph', 'p', 'pence', 'miles', 'degrees'])
// Only in science: in maths "3n" and "2a" are algebra.
const SCIENCE_UNITS = new Set([...UNITS, 'j', 'kj', 'mj', 'n', 'kn', 'w', 'kw', 'mw', 'gw', 'wh', 'kwh', 'mwh', 'a', 'amps', 'ma', 'v', 'volts', 'mv', 'kv', 'c', 'mol', 'moles', 'dm', 'nm', 'µm', 'μm', 'pa', 'kpa', 'hz', 'khz', 'mhz', 'bq', 'mbq', 'tonne', 'tonnes', 'ω', 'ohm', 'ohms', 'sv', 'msv'])
// "m/s²", "J/kg °C" and "mol/dm3" after a number.
const UNIT = `°? ?(?:${[...SCIENCE_UNITS].sort((a, b) => b.length - a.length).join('|')})(?:\\^?-?\\d|[⁻¹²³]+)?(?![a-zµμω])`
const UNITS_AFTER_NUMBER = new RegExp(`(\\d|[)⁰¹²³⁴⁵⁶⁷⁸⁹]) ?${UNIT}(?: ?[/·] ?${UNIT}| ${UNIT})*`, 'g')
const POWERS = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const MAX_LINES = 30
const MAX_LENGTH = 2000

function tokenise(text, science) {
    const lower = text.toLowerCase().replace(/[−–—]/g, '-')
    const tidy = (science ? lower.replace(UNITS_AFTER_NUMBER, '$1 ') : lower)
        .replace(/divided by/g, '/')
        .replace(/[×∙·•]/g, '*')
        .replace(/÷/g, '/')
        .replace(/(\d|\)|%) *x *(?=[\d(£√.-])/g, '$1*')
        .replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
        .replace(/(?<![\d./])(\d+) +(\d+)\/(\d+)/g, '($1+$2/$3)')
        .replace(/(\d+)([¼½¾⅓⅔⅕⅖⅗⅘⅛⅜⅝⅞])/g, '($1+$2)')
        .replace(/[¼½¾⅓⅔⅕⅖⅗⅘⅛⅜⅝⅞]/g, (symbol) => `(${symbol.normalize('NFKD').replace('⁄', '/')})`)
        .replace(/\b(cm|mm|km|m) ?(?:\^?[23]|[²³])(?!\d)/g, '$1')
        .replace(/(⁻?)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (_, minus, digits) => {
            const power = [...digits].map((digit) => POWERS.indexOf(digit)).join('')
            return minus ? `^(-${power})` : `^${power}`
        })
        .replace(/sqrt/g, '√')
        .replace(/\bpi\b/g, 'π')
        .replace(/[£€°]/g, '')
    // "÷ 5.0 × 10⁻⁷" divides by the whole number.
    const whole = science ? tidy.replace(/(\d+(?:\.\d+)?) *\* *10 *\^ *(\(-\d+\)|-?\d+)/g, '($1*10^$2)') : tidy
    return whole.match(/(?:\d+(?:\.\d+)?|\.\d+)%?|[a-z]+|[-+*/^()√π=≈]|\S/g) || []
}

/** Works out a sum and gives every value met on the way. Throws if it is not a sum. */
function work(tokens, values, swap) {
    let at = 0
    const keep = (value, worked) => {
        if (!Number.isFinite(value)) throw new Error('not a number')
        values.push({ value, worked })
        return value
    }
    const sum = () => {
        let total = product()
        while (tokens[at] === '+' || tokens[at] === '-') {
            const sign = tokens[at++]
            const next = product()
            total = keep(sign === '+' ? total + next : total - next, true)
        }
        return total
    }
    const product = () => {
        let total = signed()
        for (;;) {
            const next = tokens[at]
            if (next === '*' || next === '/') {
                at += 1
                const other = signed()
                total = keep(next === '*' ? total * other : total / other, true)
            } else if (next === '(' || next === 'π' || FUNCTIONS.has(next)) {
                total = keep(total * signed(), true)
            } else {
                return total
            }
        }
    }
    const signed = () => {
        if (tokens[at] !== '-') return power()
        at += 1
        return keep(-signed(), false)
    }
    const power = () => {
        const base = single()
        if (tokens[at] !== '^') return base
        at += 1
        return keep(base ** signed(), true)
    }
    const single = () => {
        const token = tokens[at++]
        if (token === '(') {
            const inside = sum()
            if (tokens[at++] !== ')') throw new Error('open bracket')
            return inside
        }
        if (token === 'π') return Math.PI
        if (token === '√') return keep(Math.sqrt(power()), true)
        if (FUNCTIONS.has(token)) return keep(Math[token](power() * Math.PI / 180), true)
        if (!/^[\d.]/.test(token || '')) throw new Error('not a sum')
        const number = parseFloat(token)
        if (token.endsWith('%')) {
            keep(number, false)
            return keep(number / 100, false)
        }
        return keep(swap?.get(number) ?? number, false)
    }
    const total = sum()
    if (at !== tokens.length) throw new Error('left over')
    return total
}

/** Splits a line at its equals signs and at anything that is not part of a sum. */
function sums(line, science) {
    const parts = []
    let current = { tokens: [], clean: true, joined: false }
    const finish = (joined) => {
        if (current.tokens.length) parts.push(current)
        current = { tokens: [], clean: true, joined: joined && current.tokens.length > 0 }
    }
    for (const token of tokenise(line, science)) {
        const word = WORDS[token] || token
        const last = current.tokens[current.tokens.length - 1]
        const afterNumber = last !== undefined && /[\d.%)π]$/.test(last)
        if (word === '=' || word === '≈') finish(true)
        else if (/^[a-z]+$/.test(word) && !FUNCTIONS.has(word)) {
            // "6x = 12" is an equation, not a sum that is wrong.
            if (afterNumber && (science ? SCIENCE_UNITS : UNITS).has(word)) continue
            if (afterNumber) current.clean = false
            finish(false)
            current.clean = false
        } else if (/^[\d.]+%?$/.test(word) && afterNumber) {
            finish(false)
            current.tokens.push(word)
        } else if (/^(?:[\d.]+%?|[-+*/^()√π]|sin|cos|tan)$/.test(word)) current.tokens.push(word)
        else finish(false)
    }
    finish(false)
    return parts
}

const hasSum = (tokens) => tokens.some((token, index) => /^[+*/^√]$/.test(token) || FUNCTIONS.has(token) || (token === '-' && index > 0))

/** The longest run of tokens that works out, so "so 5 + 3" and "= 12 -" still count. */
function workOut(tokens, swap) {
    for (let cut = 0; cut < Math.min(tokens.length, 4); cut += 1) {
        for (const part of [tokens.slice(cut), tokens.slice(0, tokens.length - cut)]) {
            const values = []
            try {
                return { total: work(part, values, swap), values, worked: hasSum(part) }
            } catch {
                // Try a shorter run.
            }
        }
    }
    return null
}

const near = (left, right, share) => Math.abs(left - right) <= Math.max(1e-9, Math.abs(right) * share)

function decimals(token) {
    return token.replace('%', '').split('.')[1]?.length || 0
}

/** Reads a step such as "28 × 61.5 = 1722", or gives null when it does not add up. */
export function readStep(show, science = false) {
    const parts = sums(show, science)
    if (parts.length < 2) return null
    const left = workOut(parts[0].tokens)
    const right = workOut(parts[1].tokens)
    if (!left?.worked || !right) return null
    const percent = near(left.total * 100, right.total, 0.006) && /%/.test(show)
    if (!percent && !near(left.total, right.total, 0.006)) return null
    // A rounded step accepts working that was rounded too. In science any step does.
    return { show, value: left.total, exact: !science && near(left.total, right.total, 1e-9) }
}

const readable = (tokens) => tokens.join(' ')
    .replace(/\*/g, '×').replace(/\//g, '÷')
    .replace(/(^|[(×÷+^-] )- /g, '$1−').replace(/ - /g, ' − ')
    .replace(/ \^ 2(?!\d)/g, '²').replace(/ \^ 3(?!\d)/g, '³')
    .replace(/([(√]) /g, '$1').replace(/ \)/g, ')').replace(/ \^ /g, '^')

function readWorking(working, copied, science) {
    const values = []
    const slips = []
    const swap = new Map()
    for (const line of String(working || '').slice(0, MAX_LENGTH).split(/\n|;/).slice(0, MAX_LINES)) {
        const parts = sums(line, science)
        parts.forEach((part, index) => {
            const plain = workOut(part.tokens)
            if (!plain) return
            // Carry on from a slip with the right value, so one mistake costs one mark.
            const carried = (swap.size && workOut(part.tokens, swap)) || plain
            // A sum copied out of the question earns nothing until it is worked out.
            if (!copied.has(part.tokens.join(' '))) values.push(...plain.values, ...(carried === plain ? [] : carried.values))

            const next = parts[index + 1]
            if (!plain.worked || !part.clean || !next?.joined || !next.clean || hasSum(next.tokens)) return
            const stated = workOut(next.tokens)
            if (!stated) return
            const token = next.tokens[next.tokens.length - 1]
            const step = 10 ** -decimals(token)
            // "16 ÷ 26 × 100 = 62%"
            const isPercent = token.endsWith('%') && Math.abs(stated.total * 100 - plain.total) <= step
            const isRounded = isPercent || Math.abs(stated.total - plain.total) <= step || near(stated.total, plain.total, 0.006) && (science || decimals(token) > 0)
            // 0.4 = 40%, or 150 cm = 1.5 m: the same amount written another way.
            const isRescaled = [10, 100, 1000, 60, 3600].some((by) => near(stated.total * by, plain.total, 1e-6) || near(stated.total, plain.total * by, 1e-6))
            const right = carried.total
            if (!near(stated.total, right, 1e-9)) swap.set(stated.total, right)
            if (!isRounded && !isRescaled) slips.push({ sum: readable(part.tokens), is: Number(plain.total.toPrecision(6)), not: token.endsWith('%') && next.tokens.length === 1 ? token : stated.total })
        })
    }
    return { values, slips: slips.slice(0, 3) }
}

/** Science questions carry `typed.close`, see typedAnswers.js. */
export const isScience = (meta) => !!meta?.typed?.close

/** Only steps that add up and are still in the explanation, in case it has been rewritten. */
export function workingSteps(meta, explanation) {
    const steps = Array.isArray(meta?.typed?.steps) ? meta.typed.steps : []
    return steps.filter((show) => typeof show === 'string' && String(explanation || '').includes(show)).map((show) => readStep(show, isScience(meta))).filter(Boolean)
}

/**
 * Marks the working. A right answer on its own earns only the answer's mark.
 * With working that leads to it, it earns every mark, even by another method.
 * A wrong answer still earns a mark for each right step that is shown.
 */
export function markWorking({ steps, working, isCorrect, prompt = '', answer = '', science = false }) {
    if (!steps.length) return null
    // Copying a number or a sum out of the question is not a step.
    const asked = sums(prompt, science).map(({ tokens }) => tokens)
    const given = new Set(asked.flat().filter((token) => /^[\d.]/.test(token)).flatMap((token) => (
        token.endsWith('%') ? [parseFloat(token), parseFloat(token) / 100] : [parseFloat(token)]
    )))
    const { values, slips } = readWorking(working, new Set(asked.map((tokens) => tokens.join(' '))), science)
    const marked = steps.map(({ show, value, exact }) => ({
        show,
        seen: values.some((entry) => (entry.worked || !given.has(entry.value)) && near(entry.value, value, exact ? 1e-9 : 0.006)),
    }))
    const outOf = steps.length + 1
    const seen = marked.filter((step) => step.seen).length
    const finals = sums(answer, science).map(({ tokens }) => workOut(tokens)?.total).filter(Number.isFinite)
    const isExplained = seen > 0 || values.some((entry) => entry.worked && finals.some((final) => near(entry.value, final, 0.006)))
    return {
        got: isCorrect ? (isExplained ? outOf : 1) : seen,
        outOf,
        steps: marked,
        slips: isCorrect ? [] : slips,
        shown: !!String(working || '').trim(),
    }
}

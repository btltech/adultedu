/**
 * Reads algebra as people type it ("dy/dx = 3x^2 - 12x", "y = 2e^(3x)") and
 * compares it by value, so 3x(x − 4) and 3x² − 12x count as the same thing.
 * Two expressions are the same when they agree at many different values.
 */

const FUNCTIONS = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan,
    sec: (x) => 1 / Math.cos(x), cosec: (x) => 1 / Math.sin(x), cot: (x) => 1 / Math.tan(x),
    arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan,
    ln: Math.log, log: Math.log10, exp: Math.exp,
}
const TURNS = new Set(['sin', 'cos', 'tan', 'sec', 'cosec', 'cot'])
const INVERSE = { sin: 'arcsin', cos: 'arccos', tan: 'arctan' }
const OTHER_NAMES = { asin: 'arcsin', acos: 'arccos', atan: 'arctan', csc: 'cosec' }
const NAMES = [...Object.keys(FUNCTIONS), ...Object.keys(OTHER_NAMES)].sort((a, b) => b.length - a.length)
const GREEK = { theta: 'θ', alpha: 'α', beta: 'β', lambda: 'λ', sigma: 'σ', mu: 'μ' }
const RAISED = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁺': '+', '⁻': '-', '⁽': '(', '⁾': ')', 'ⁿ': 'n', 'ˣ': 'x', 'ʸ': 'y', 'ᵗ': 't', 'ᵏ': 'k', 'ʳ': 'r', 'ʰ': 'h', 'ᵃ': 'a', 'ᵇ': 'b', 'ᶿ': 'θ', 'ᐟ': '/' }
const LOWERED = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9', '₊': '+', '₋': '-', 'ₙ': 'n', 'ᵣ': 'r', 'ₓ': 'x', 'ₐ': 'a', 'ₖ': 'k' }
const RAISED_RUN = new RegExp(`[${Object.keys(RAISED).join('')}]+`, 'g')
const LOWERED_RUN = new RegExp(`[${Object.keys(LOWERED).join('')}]+`, 'g')
const swapAll = (text, map) => [...text].map((letter) => map[letter]).join('')
const LETTER = 'a-zθαβλσμ'
const COMPARE = new Set(['=', '<', '>', '≤', '≥'])

function tidy(text) {
    return String(text ?? '')
        .toLowerCase()
        .replace(/[−–—]/g, '-')
        .replace(/[×∙·•⋅]/g, '*')
        .replace(/÷/g, '/')
        .replace(/⁄/g, '/')
        // "12 x 5" is a times sign, and "3 x (x + 1)" may not be.
        .replace(/(?<=[\d)!°%²³π]|(?<![a-z])[a-z]) +x +(?=-?[\d.√π]|\(-)/g, ' * ')
        .replace(/(?<=\d)x(?=\d)/g, '*')
        .replace(/(?<=\dc\d+) +x +(?=\()/g, ' * ')
        .replace(/[′’‘]/g, "'")
        .replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹]+)c([₀₁₂₃₄₅₆₇₈₉]+)/g, (_, n, r) => ` ~${swapAll(n, RAISED)}~${swapAll(r, LOWERED)}~ `)
        .replace(/(?<![\w.])(\d+) ?c ?(\d+)(?!\w)/g, ' ~$1~$2~ ')
        .replace(RAISED_RUN, (run) => `^(${swapAll(run, RAISED)})`)
        .replace(LOWERED_RUN, (run) => `_${swapAll(run, LOWERED)} `)
        .replace(/_[({]([^)}]*)[)}]/g, (_, inside) => `_${inside.replace(/\s/g, '')}`)
        .replace(/½/g, '(1/2)').replace(/¼/g, '(1/4)').replace(/¾/g, '(3/4)').replace(/⅓/g, '(1/3)').replace(/⅔/g, '(2/3)')
        .replace(/<=|⩽/g, '≤').replace(/>=|⩾/g, '≥').replace(/≈|≡/g, '=')
        .replace(/=>|->/g, '⇒')
        .replace(/\*\*/g, '^')
        .replace(/sqrt|root/g, '√')
        .replace(/theta|alpha|lambda|sigma/g, (name) => GREEK[name])
        .replace(/\bmu\b/g, 'μ')
        .replace(/π|\bpi\b|(?<=\d)pi\b/g, 'π')
        .replace(/\+\/-|\+-/g, '±')
        .replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
        .replace(/[£€]/g, '')
        .replace(/(?:[.?]|(?<![\d)])!)(?=\s|$)/g, ' ; ')
        // Derivatives are kept as one name, so they can be moved round an equation.
        .replace(/d\^\(2\) ?([a-z])\/d ?([a-z])\^\(2\)|d\^2 ?([a-z])\/d ?([a-z])\^2/g, ' @second ')
        .replace(/(?<![a-z])d ?([a-z])\/d ?([a-zθ])(?![a-z])/g, ' @d$1d$2 ')
        .replace(/(?<![a-z])y'(?!')/g, ' @dydx ')
}

/** Splits "xsinx" into x, sin, x. Null when it is an ordinary word. */
function readLetters(run, letters) {
    const found = []
    let at = 0
    while (at < run.length) {
        const name = NAMES.find((each) => run.startsWith(each, at))
        if (name) {
            found.push(OTHER_NAMES[name] || name)
            at += name.length
        } else if (letters.has(run[at])) {
            found.push(run[at])
            at += 1
        } else return null
    }
    return found
}

const TOKEN = new RegExp(`~\\d+~\\d+~|@[a-zθ]+|\\d+(?:\\.\\d+)?|\\.\\d+|[${LETTER}]+(?:_[a-z0-9+-]+)?|_\\d+|\\S`, 'g')

/** Lines of tokens, cut wherever there are words, commas or arrows. */
function lines(text, letters) {
    const found = []
    let current = []
    let depth = 0
    const cut = () => {
        if (current.length) found.push(current)
        current = []
        depth = 0
    }
    // "2x sin x − ∫ 2 sin x dx" also counts as "2x sin x", the part already worked out.
    const all = tidy(text).split(/\n|;/).flatMap((line) => {
        const done = line.replace(/[-+]\s*[\d./()]*\s*∫.*$/, '')
        return done.trim() && done !== line ? [line, done] : [line]
    })
    for (const line of all) {
        const isIntegral = line.includes('∫')
        const ready = (isIntegral ? line.replace(/d([a-zθ])(?![a-z])/g, ' #$1 ') : line).replace(/^\s*\(?[1-9iv]{1,3}\)\s/, '')
        for (const token of ready.match(isIntegral ? new RegExp(`#[a-zθ]|${TOKEN.source}`, 'g') : TOKEN) || []) {
            if (new RegExp(`^[${LETTER}]`).test(token)) {
                const [run, low] = token.split('_')
                const parts = readLetters(run, letters)
                if (!parts) cut()
                else {
                    if (low && parts[parts.length - 1] === 'log') parts.push(`_${low}`)
                    else if (low) parts.push(`${parts.pop()}_${low}`)
                    current.push(...parts)
                }
            } else if (/^[⇒→∴:]$/.test(token) || (token === ',' && depth === 0)) cut()
            else {
                if (token === '(' || token === '[' || token === '{') depth += 1
                if (token === ')' || token === ']' || token === '}') depth = Math.max(0, depth - 1)
                current.push({ '[': '(', '{': '(', ']': ')', '}': ')' }[token] || token)
            }
        }
        cut()
    }
    return found
}

function factorial(n) {
    if (!Number.isInteger(n) || n < 0 || n > 170) return NaN
    let total = 1
    for (let each = 2; each <= n; each += 1) total *= each
    return total
}

/** Adds up the area from 1 to here, which is an integral up to a constant. */
function areaTo(of, name, env) {
    const end = env[name]
    const steps = 60
    const width = (end - 1) / steps
    let total = 0
    for (let step = 0; step <= steps; step += 1) {
        const weight = step === 0 || step === steps ? 1 : step % 2 ? 4 : 2
        total += weight * of({ ...env, [name]: 1 + step * width })
    }
    return total * width / 3
}

/**
 * Turns tokens into something that can be worked out. With `tight`, "1/2x" is
 * read as 1/(2x) and "e^2x" as e^(2x), because people write both ways.
 */
function read(tokens, { degrees, tight }) {
    let at = 0
    let bars = 0
    let size = 0
    const facts = { names: new Set(), worked: false, decimals: 0, integral: null, terms: 1, functions: new Set(), brackets: [], numbers: [] }
    const next = () => tokens[at]
    const name = (token) => {
        facts.names.add(token)
        return (env) => env[token]
    }
    const starts = (token) => token !== undefined && (/^[\da-zθαβλσμπ.@~√(∫]/.test(token) || (token === '|' && !bars))

    const sum = (isWhole = false) => {
        if ((size += 1) > 400) throw new Error('too long')
        let left = product()
        while (next() === '+' || next() === '-' || next() === '±') {
            const sign = tokens[at++]
            const first = left
            const second = product()
            facts.worked = true
            if (isWhole) facts.terms += 1
            if (sign === '±') facts.names.add('±')
            left = sign === '+' ? (env) => first(env) + second(env)
                : sign === '-' ? (env) => first(env) - second(env)
                    : (env) => first(env) + env['±'] * second(env)
        }
        return left
    }
    const product = () => {
        let left = signed()
        for (;;) {
            const first = left
            if (next() === '*' || next() === '/') {
                const sign = tokens[at++]
                const second = tight ? run(signed()) : signed()
                facts.worked = true
                left = sign === '*' ? (env) => first(env) * second(env) : (env) => first(env) / second(env)
            } else if (starts(next())) {
                const second = power()
                facts.worked = true
                left = (env) => first(env) * second(env)
            } else return left
        }
    }
    /** Carries on through "2x" or "x(x + 1)" with no sign in between. */
    const run = (start) => {
        let left = start
        while (starts(next())) {
            const first = left
            const second = power()
            left = (env) => first(env) * second(env)
        }
        return left
    }
    const signed = () => {
        if (next() === '+') { at += 1; return signed() }
        if (next() === '±') {
            at += 1
            facts.names.add('±')
            const inside = signed()
            return (env) => env['±'] * inside(env)
        }
        if (next() !== '-') return power()
        at += 1
        const inside = signed()
        return (env) => -inside(env)
    }
    const power = () => {
        const base = single()
        if (next() !== '^') return base
        at += 1
        facts.worked = true
        const isBracket = next() === '('
        const raised = tight && !isBracket ? run(signed()) : signed()
        return (env) => base(env) ** raised(env)
    }
    const call = (of) => {
        let raised = null
        if (next() === '^') {
            at += 1
            const from = at
            raised = next() === '-' ? signed() : single()
            if (INVERSE[of] && raised({}) === -1) {
                of = INVERSE[of]
                raised = null
            } else if (from === at) throw new Error('no power')
        }
        let base = null
        if (of === 'log' && /^_\d+$/.test(next() || '')) base = Number(tokens[at++].slice(1))
        let inside
        if (next() === '(') inside = single()
        else {
            inside = next() === '-' ? signed() : power()
            while (starts(next()) && !FUNCTIONS[next()] && next() !== '(' && next() !== '∫') {
                const first = inside
                const second = power()
                inside = (env) => first(env) * second(env)
            }
        }
        facts.worked = true
        facts.functions.add(of)
        const work = FUNCTIONS[of]
        const value = (env) => {
            const input = inside(env)
            if (base) return Math.log(input) / Math.log(base)
            if (degrees && TURNS.has(of)) return work(input * Math.PI / 180)
            return degrees && of.startsWith('arc') ? work(input) * 180 / Math.PI : work(input)
        }
        return raised ? (env) => value(env) ** raised(env) : value
    }
    const single = () => {
        const token = tokens[at++]
        let value
        if (token === '(') {
            const from = at
            value = sum()
            const names = tokens.slice(from, at).filter((each) => /^[a-zθαβλσμ@]/.test(each) && each !== 'e' && !FUNCTIONS[each])
            if (names.length && /[+-]/.test(tokens.slice(from, at).join(''))) facts.brackets.push({ work: value, names: new Set(names), decimals: 0 })
            if (next() === ',') {
                const items = [value]
                while (next() === ',') { at += 1; items.push(sum()) }
                facts.tuple = items
            }
            if (tokens[at++] !== ')') throw new Error('open bracket')
        } else if (token === '|') {
            bars += 1
            const inside = sum()
            bars -= 1
            if (tokens[at++] !== '|') throw new Error('open bar')
            value = (env) => Math.abs(inside(env))
        } else if (token === '√') {
            const inside = tight ? run(power()) : power()
            facts.worked = true
            value = (env) => Math.sqrt(inside(env))
        } else if (token === '∫') {
            const inside = sum()
            const by = tokens[at++]
            if (!/^#/.test(by || '')) throw new Error('no dx')
            facts.integral = by.slice(1)
            facts.names.add(facts.integral)
            facts.worked = true
            value = (env) => areaTo(inside, facts.integral, env)
        } else if (token === 'π') value = () => Math.PI
        else if (token === 'e') value = () => Math.E
        else if (token === undefined) throw new Error('nothing there')
        else if (token[0] === '~') {
            const [n, r] = token.split('~').filter(Boolean).map(Number)
            facts.worked = true
            value = () => factorial(n) / factorial(r) / factorial(n - r)
        } else if (/^[\d.]/.test(token)) {
            const number = Number(token)
            facts.numbers.push(number)
            facts.decimals = Math.max(facts.decimals, token.includes('.') ? token.replace(/^0*\.?0*/, '').replace('.', '').length : 0)
            value = () => number
        } else if (FUNCTIONS[token]) return call(token)
        else if (/^[a-zθαβλσμ@]/.test(token)) value = name(token)
        else throw new Error('not algebra')
        while (next() === '!') {
            at += 1
            const inside = value
            facts.worked = true
            value = (env) => factorial(inside(env))
        }
        if (next() === '%') {
            at += 1
            const inside = value
            value = (env) => inside(env) / 100
        }
        if (next() === '°') at += 1
        return value
    }

    const work = sum(true)
    if (at !== tokens.length) throw new Error('left over')
    if (facts.tuple && (tokens[0] !== '(' || tokens[tokens.length - 1] !== ')')) throw new Error('a pair inside a sum')
    return { work, ...facts, text: tokens.join(' ') }
}

function readSide(tokens, options) {
    const found = []
    for (const tight of [false, true]) {
        try {
            const side = read(tokens, { ...options, tight })
            if (!found.length || !isSame(found[0], side)) found.push(side)
        } catch {
            // Not algebra, so there is nothing to compare.
        }
    }
    return found
}

// A fixed spread of values, so that marking never depends on luck.
const SPREAD = [0.31, 0.83, 1.37, 2.23, 0.57, 3.71, 5.19, 1.91, 7.43, 0.11, 11.3, 4.61, -0.43, -1.73, -2.9, -6.1, 17.9, 0.92, 2.71, 1.09, -0.17, 9.7, 3.13, 0.71]

function spots(names, vary) {
    return SPREAD.map((_, spot) => {
        const env = { '±': spot % 2 ? -1 : 1 }
        names.forEach((name, index) => {
            if (name === '±') return
            env[name] = vary && name !== vary ? SPREAD[(index * 5 + 2) % 12] : SPREAD[(spot * (2 * index + 1) + index * 7) % SPREAD.length] + index * 0.013
        })
        return env
    })
}

// "0.667x" is a fair way to write 2x/3, but "2.01x" is not 2x.
const allowance = (...sides) => (sides.some(({ decimals }) => decimals >= 3) ? 0.0035 : 1e-9)
const near = (a, b, share) => Math.abs(a - b) <= Math.max(1e-9, share * Math.max(Math.abs(a), Math.abs(b)))
const sorted = (...sets) => [...new Set(sets.flatMap((set) => [...set]))].sort()

/** Whether two sides always have the same value. */
export function isSame(a, b) {
    if (!!a.tuple !== !!b.tuple) return false
    if (a.tuple) {
        if (a.tuple.length !== b.tuple.length) return false
        return a.tuple.every((item, index) => isSame({ ...a, tuple: null, work: item }, { ...b, tuple: null, work: b.tuple[index] }))
    }
    const vary = a.integral || b.integral
    const names = sorted(a.names, b.names)
    const share = vary ? 1e-5 : allowance(a, b)
    let seen = 0
    let gap = null
    for (const env of vary ? spots(names, vary).filter((each) => each[vary] > 0 && each[vary] < 4) : spots(names)) {
        const left = a.work(env)
        const right = b.work(env)
        if (!Number.isFinite(left) || !Number.isFinite(right)) continue
        // Integrals only have to match up to a constant.
        if (vary && gap === null) gap = left - right
        if (!near(left - (gap || 0), right, share)) return false
        seen += 1
    }
    return seen >= 4
}

/** Whether two equations say the same thing: one is the other multiplied by a number. */
export function isSameRelation(a, b) {
    if ((a.sign === '=') !== (b.sign === '=')) return false
    if (a.sign !== '=' && /[≤≥]/.test(a.sign) !== /[≤≥]/.test(b.sign)) return false
    const names = sorted(a.left.names, a.right.names, b.left.names, b.right.names)
    if (!names.length) return false
    const share = allowance(a.left, a.right, b.left, b.right)
    const turn = (/[<≤]/.test(a.sign) ? -1 : 1) * (/[<≤]/.test(b.sign) ? -1 : 1)
    let ratio = null
    let seen = 0
    for (const env of spots(names)) {
        const first = a.left.work(env) - a.right.work(env)
        const second = b.left.work(env) - b.right.work(env)
        if (!Number.isFinite(first) || !Number.isFinite(second)) continue
        if (Math.abs(first) < 1e-9 || Math.abs(second) < 1e-9) {
            if (Math.abs(first) < 1e-9 && Math.abs(second) < 1e-9) continue
            return false
        }
        if (ratio === null) ratio = first / second
        if (!near(first, second * ratio, share * 2)) return false
        seen += 1
    }
    return seen >= 4 && (a.sign === '=' || ratio * turn > 0)
}

const NOTHING = { work: () => 0, names: new Set(), decimals: 0 }
const alike = (a, b) => isSameRelation({ left: a, right: NOTHING, sign: '=' }, { left: b, right: NOTHING, sign: '=' })
// Multiplying by 1 or adding 0 changes nothing.
const isSameNumbers = (a, b) => [a, b].map(({ numbers }) => numbers.filter((each) => each !== 0 && each !== 1).sort().join()).every((each, _, all) => each === all[0])
const matched = (one, other) => one.every((a) => other.some((b) => alike(a, b)))

/**
 * Whether two sides are laid out the same way: the same brackets, functions
 * and number of terms. It tells (x − 1)(x − 5) from x² − 6x + 5.
 */
export function isSameShape(a, b, { countTerms = true, countNumbers = false } = {}) {
    if (sorted(a.functions).join() !== sorted(b.functions).join()) return false
    if (!a.names.size && !b.names.size) return isSameNumbers(a, b)
    if (countNumbers && !isSameNumbers(a, b)) return false
    return (!countTerms || a.terms === b.terms) && matched(a.brackets, b.brackets) && matched(b.brackets, a.brackets)
}

/** Whether two equations have the same two sides, laid out the same way. It tells xy − x = 2y + 5 from y(x − 2) = x + 5. */
export function isLaidOutAs(a, b, layout = { countTerms: false }) {
    const plain = (side) => !side.names.size
    const fits = (one, other) => (plain(one) && plain(other) ? isSameNumbers(one, other) : alike(one, other) && isSameShape(one, other, layout))
    return (fits(a.left, b.left) && fits(a.right, b.right)) || (fits(a.left, b.right) && fits(a.right, b.left))
}

/** An equation as one side, so its layout can be compared. */
export const wholeOf = ({ left, right }) => ({
    names: new Set([...left.names, ...right.names]), functions: new Set([...left.functions, ...right.functions]),
    brackets: [...left.brackets, ...right.brackets], numbers: [...left.numbers, ...right.numbers], text: `${left.text} ${right.text}`,
})

/**
 * Whether a side is made of exactly these terms, each multiplied by some
 * number. 5x² − 7x has the form of x² and x, and 5x² − 7 does not.
 */
export const hasForm = (side, terms) => amountsOf(side, terms) !== null

/** The number in front of each term, or null when the side does not have that form. */
export function amountsOf(side, terms) {
    if (side.tuple || side.integral) return null
    const names = sorted(side.names, ...terms.map((term) => term.names))
    const rows = spots(names).map((env) => [...terms.map((term) => term.work(env)), side.work(env)]).filter((row) => row.every(Number.isFinite))
    const count = terms.length
    if (rows.length < count + 3) return null
    const grid = Array.from({ length: count }, (_, i) => Array.from({ length: count + 1 }, (__, j) => rows.reduce((total, row) => total + row[i] * row[j], 0)))
    for (let i = 0; i < count; i += 1) {
        let best = i
        for (let j = i + 1; j < count; j += 1) if (Math.abs(grid[j][i]) > Math.abs(grid[best][i])) best = j
        ;[grid[i], grid[best]] = [grid[best], grid[i]]
        if (Math.abs(grid[i][i]) < 1e-12) return null
        for (let j = 0; j < count; j += 1) {
            if (j === i) continue
            const by = grid[j][i] / grid[i][i]
            for (let k = i; k <= count; k += 1) grid[j][k] -= by * grid[i][k]
        }
    }
    const amounts = grid.map((row, i) => row[count] / row[i])
    if (amounts.some((amount) => Math.abs(amount) < 1e-6)) return null
    return rows.every((row) => near(row.slice(0, count).reduce((total, value, i) => total + value * amounts[i], 0), row[count], 1e-6)) ? amounts : null
}

const isJoin = (token) => token === '+' || token === '-'

/**
 * The parts of a longer line that can show a step on their own: terms that sit
 * side by side, what is inside a bracket, and what is being integrated.
 */
function piecesOf(tokens) {
    const found = []
    const open = []
    tokens.forEach((token, at) => {
        if (token === '(' || token === '∫') open.push(at)
        if (token !== ')' && token[0] !== '#') return
        const from = open.pop()
        if (from === undefined) return
        found.push(tokens.slice(from + 1, at))
        // "(1/3) ∫ e^(3x) dx" is the integral of (1/3)e^(3x).
        if (tokens[from] === '∫') {
            let start = from
            while (start && !isJoin(tokens[start - 1])) start -= 1
            if (start < from) found.push([...tokens.slice(start, from), '*', '(', ...tokens.slice(from + 1, at), ')'])
        }
    })
    const starts = [0]
    let depth = 0
    tokens.forEach((token, at) => {
        if (token === '(' || token === '∫') depth += 1
        if (token === ')' || token[0] === '#') depth -= 1
        if (at && !depth && isJoin(token) && !/^[*/^+-]$/.test(tokens[at - 1])) starts.push(at)
    })
    if (starts.length < 2 || starts.length > 10) return found
    starts.push(tokens.length)
    for (let from = 0; from < starts.length - 1; from += 1) {
        for (let to = from + 1; to < starts.length; to += 1) {
            if (!from && to === starts.length - 1) continue
            const run = tokens.slice(starts[from], starts[to])
            found.push(run)
            if (isJoin(run[0])) found.push(run.slice(1))
        }
    }
    return found
}

/** Every expression and every equation or inequality in some text, and the parts of each side. */
export function readAlgebra(text, { letters = '', degrees = false } = {}) {
    const known = new Set([...tidy(letters).replace(new RegExp(`[^${LETTER}]`, 'g'), ''), 'e'])
    const expressions = []
    const relations = []
    const pieces = []
    for (const tokens of lines(text, known)) {
        const sides = [[]]
        const signs = []
        let depth = 0
        for (const token of tokens) {
            if (token === '(') depth += 1
            if (token === ')') depth = Math.max(0, depth - 1)
            if (COMPARE.has(token) && !depth) {
                signs.push(token)
                sides.push([])
            } else sides[sides.length - 1].push(token)
        }
        const read = sides.map((side) => (side.length ? readSide(side, { degrees }) : []))
        read.forEach((side) => expressions.push(...side))
        for (const side of sides) for (const piece of piecesOf(side)) if (piece.length > 1 && pieces.length < 400) pieces.push(...readSide(piece, { degrees }))
        for (let from = 0; from < read.length; from += 1) {
            for (let to = from + 1; to < read.length; to += 1) {
                const between = signs.slice(from, to)
                const sign = between.find((each) => each !== '=') || '='
                if (between.length > 1 && sign !== '=') continue
                for (const left of read[from]) for (const right of read[to]) if (!left.tuple && !right.tuple) relations.push({ left, right, sign })
            }
        }
    }
    return { expressions, relations, pieces }
}

/** The letters used in some algebra, leaving out the names of functions. */
export function lettersIn(...texts) {
    return tidy(texts.join(' ')).replace(/@\w+/g, ' ').replace(new RegExp(NAMES.join('|'), 'g'), ' ').replace(new RegExp(`[^${LETTER}]`, 'g'), '')
}

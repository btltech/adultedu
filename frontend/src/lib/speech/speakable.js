// Turns lesson content into text a voice can read well. Pure functions, no browser APIs.
// Used by scripts/voice, which makes the recordings.

const CALLOUT_LABELS = { tip: 'Tip', warning: 'Watch for this' }

// ---------------------------------------------------------------- capital letters

const words = (list) => new Set(list.trim().split(/\s+/))

// Short capital words that are said as a word. Anything else of two to four capitals is spelled out.
const SAID_AS_WORDS = words(`
    ACID ADD AGAIN AIDS ALL ALONE AND AS BASIC BEEP BELL BEN BEST BRAG BUT BY CAN CARE COPY COUNT DATE DAY DO DON
    DORA DROP EACH ELSE EXIT FAIR FAST FIND FOR FOUL FROM FULL FUND GAP GET GIF GOOD HALF HAVE HULL IF INDEX INFO
    INTO IS JOIN KHAN LAN LAPS LEFT LESS LIKE LIMIT LOAD LONG MAD MAIN MAY MAX MEET MEND MID MIN MORE NAME NATO NASA
    NEXT NO NOR NOT NOTE NOW NULL ODD OF OIL ON ONLY OPEC OPEN OR OUT PACE PAN PASS PEEL PET PIN PLAN POP POST
    PULL PUSH PUT RAM RATE READ RED REAL RING ROM ROOM SALE SALT SAM SAVE SCAN SEE SELF SHE SIM SO SOAR SORT STAR
    STEM STEP STOP SUM TAKE TAP TEXT THE THEN THIS TIME TO TOOL TRIM TRUE TWO UNION USE USER VIEW WAF WAN WHAT WHEN WITH
    ITEM SAME WORK WRAP IDLE DIV MOD LEN SIFT WEB GIN RIG PEP SORN NAND NAT MAC FIN ACK SYN WASP RAID YARA YES YOU YOUR ZIP`)

// Longer capital words are said as words, except these.
const SPELLED_LONG = words('HTTPS HCOOH NTLM RBAC ABAC IPFIX CTFC AABB AABBA ABCDE')

const PRONUNCIATION = {
    UCAS: 'You-cass', ESOL: 'Ee-sol', OFSTED: 'Off-sted', ASCII: 'askey', JSON: 'Jason', YAML: 'yammel', JPEG: 'jay-peg',
    SIEM: 'seem', CIDR: 'cider', STIX: 'sticks', TAXII: 'taxi', DMARC: 'dee-mark', DKIM: 'dee-kim', OWASP: 'oh-wasp',
    CORS: 'cores', SAST: 'sast', DAST: 'dast', TOTP: 'T O T P', MITRE: 'mitre', IOPS: 'eye-ops', WIFI: 'wifi',
    VLOOKUP: 'V lookup', HLOOKUP: 'H lookup', XLOOKUP: 'X lookup', IFERROR: 'if error', COUNTIF: 'count if',
    COUNTIFS: 'count ifs', SUMIF: 'sum if', SUMIFS: 'sum ifs', COUNTA: 'count A', COUNTBLANK: 'count blank',
    AVERAGEIF: 'average if', SUBTOTAL: 'sub-total', INPUT: 'input', DBSCAN: 'D B scan', README: 'read me',
    BLEU: 'blue', XOR: 'ex-or', IDOR: 'eye-door', SOH: 'so', CAH: 'car', TOA: 'toe-ah', REDD: 'red',
    BIDMAS: 'bid-mass', BODMAS: 'bod-mass', NOCASE: 'no case', UNESCO: 'you-nesco', GOV: 'gov', LTD: 'limited',
    SOHCAHTOA: 'so-car-toe-ah', GDPR: 'G D P R', IELTS: 'eye-elts', PDSA: 'P D S A', HTTPS: 'H T T P S',
}

const spellOut = (word) => word.split('').join(' ')

function sayCapitals(word) {
    if (PRONUNCIATION[word]) return PRONUNCIATION[word]
    if (SAID_AS_WORDS.has(word)) return word.toLowerCase()
    if (word.length > 4 && !SPELLED_LONG.has(word)) return word.toLowerCase()
    return spellOut(word)
}

const expandAcronyms = (text) => text
    // the word "a" before letters that are spelled out, as in "A PDF"
    .replace(/(^|[.!?:;,"“‘(]\s?)A (?=[A-Z]{2,}s?\b)/g, '$1a ')
    .replace(/\b([A-Z]{2,})s\b/g, (_, word) => {
        const said = sayCapitals(word)
        return /^[A-Z]( [A-Z])+$/.test(said) ? `${said}'s` : `${said}s`
    })
    .replace(/\b([A-Z]{2,})(?=\d)/g, (_, word) => `${sayCapitals(word)} `)
    .replace(/\b[A-Z]{2,}\b/g, sayCapitals)

// ---------------------------------------------------------------- Roman numerals

const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12, XIII: 13, XIV: 14, XV: 15, XVI: 16 }
const CARDINALS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen']
const ORDINALS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth']
const RULERS = 'Henry|Edward|Richard|George|William|Elizabeth|Charles|James|Mary|Philip|Louis|Nicholas|Alexander|Wilhelm|Napoleon|Pope [A-Z][a-z]+|Urban|Innocent|Malcolm|Frederick'

const expandRoman = (text) => text
    .replace(new RegExp(`\\b(${RULERS}) (XVI|XIV|XV|XI{0,3}|IX|IV|VI{0,3}|I{1,3})(?=\\b(?!['’](?:m|ve|ll|d)\\b))`, 'g'), (_, name, number) => `${name} the ${ORDINALS[ROMAN[number]]}`)
    .replace(/\b(War|Act|Part|Type|Phase|Tier|Stage|Section|Class) (I{1,3}|IV|VI{0,3})\b/g, (_, name, number) => `${name} ${CARDINALS[ROMAN[number]]}`)
    .replace(/([a-z])\s?\((I{1,3}|IV|VI{0,2})\)/g, (_, before, number) => `${before} ${CARDINALS[ROMAN[number]]}`)
    .replace(/\b(II|III|VII|VIII|IX)\b/g, (number) => CARDINALS[ROMAN[number]])

// ---------------------------------------------------------------- chemistry

const ELEMENTS = words('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Ti Cr Mn Fe Co Ni Cu Zn Br Kr Ag Sn I Xe Ba Pt Au Hg Pb U')
const PLAIN_FORMULAS = words('CO HCl NaCl NaOH KOH KCl KBr KI NaBr NaI MgO CaO CuO ZnO ZnS MgS PbO PbS FeO FeS CuS LiCl LiOH HBr HF AgCl AgBr AgI NaF COOH')
const SUBSCRIPTS = '₀₁₂₃₄₅₆₇₈₉'
const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const STATES = { s: 'solid', l: 'liquid', g: 'gas', aq: 'aqueous' }
const FORMULA = /(?<![A-Za-z₀-₉])(\d*)((?:\(?[A-Z][a-z]?[₀-₉]*\)?[₀-₉]*)+)((?:[²³⁴]?[⁺⁻])?)(?![a-z])(\((?:aq|s|l|g)\))?/g

function expandChemistry(text) {
    let found = false
    const digits = (run, signs) => [...run].map((sign) => (sign === '₋' ? 'minus ' : signs.indexOf(sign))).join('')
    const prepared = text
        .replace(/·(?=\d*[A-Z])/g, ' dot ')
        .replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹]+)([₋₀-₉]+)([A-Z][a-z]?|[a-z])/g, (_, mass, number, symbol) => {
            found = true
            return ` ${digits(mass, SUPERSCRIPTS)}, ${digits(number, SUBSCRIPTS)}, ${spellOut(symbol)} `
        })
        .replace(/(?<![\w)])([⁰¹²³⁴⁵⁶⁷⁸⁹]{2,})([A-Z][a-z]?)(?![a-z])/g, (_, mass, symbol) => `${spellOut(symbol)} ${digits(mass, SUPERSCRIPTS)}`)
        .replace(/(\d*)\s?e⁻(?![\wˣᵏᵗ⁰¹²³⁴⁵⁶⁷⁸⁹⁽])/g, (_, count) => (count ? ` ${count} electrons` : ' electron'))
    const said = prepared.replace(FORMULA, (match, count, body, charge, phase) => {
        const parts = body.match(/[A-Z][a-z]?/g) || []
        const isFormula = parts.every((part) => ELEMENTS.has(part))
            && (/[₀-₉]/.test(body) || PLAIN_FORMULAS.has(body) || (charge && parts.length <= 2))
        if (!isFormula) return match
        found = true
        const letters = body
            .replace(/[₀-₉]+/g, (digits) => ` ${[...digits].map((digit) => SUBSCRIPTS.indexOf(digit)).join('')} `)
            .replace(/[()]/g, ' ')
            .replace(/[A-Za-z]/g, (letter) => `${letter.toUpperCase()} `)
        const size = charge.length === 2 ? `${CARDINALS[SUPERSCRIPTS.indexOf(charge[0])]} ` : ''
        const sign = charge ? `${size}${charge.endsWith('⁺') ? 'plus' : 'minus'}` : ''
        return ` ${count} ${letters} ${sign}${phase ? `, ${STATES[phase.slice(1, -1)]},` : ''} `
    })        .replace(/\b(\d*)(Mg|Cu|Zn|Fe|Na|Cl|Ca|Li|Ag|Pb|Br)\b/g, (_, count, symbol) => `${count} ${spellOut(symbol.toUpperCase())}`)
    return found ? said.replace(/→/g, ' makes ').replace(/⇌/g, ' in balance with ') : said
}

// ---------------------------------------------------------------- numbers, money, units

const UNITS = { mm: 'millimetres', cm: 'centimetres', m: 'metres', km: 'kilometres' }
const LONG_UNITS = {
    ...UNITS, dm: 'decimetres', nm: 'nanometres', μm: 'micrometres', µm: 'micrometres', mg: 'milligrams', kg: 'kilograms', g: 'grams',
    ml: 'millilitres', cl: 'centilitres', kJ: 'kilojoules', MJ: 'megajoules', J: 'joules', kN: 'kilonewtons', N: 'newtons', kW: 'kilowatts',
    MW: 'megawatts', W: 'watts', kWh: 'kilowatt hours', Wh: 'watt hours', V: 'volts', kV: 'kilovolts', mA: 'milliamps', Pa: 'pascals', kPa: 'kilopascals',
    Hz: 'hertz', kHz: 'kilohertz', MHz: 'megahertz', GHz: 'gigahertz', s: 'seconds', ms: 'milliseconds', h: 'hours', min: 'minutes',
    mol: 'moles', mph: 'miles per hour', kcal: 'kilocalories', Ω: 'ohms', kΩ: 'kilohms', ft: 'feet',
}
const PER_UNITS = { s: 'second', h: 'hour', kg: 'kilogram', g: 'gram', mol: 'mole', m: 'metre', cm: 'centimetre', min: 'minute', dm: 'decimetre', C: 'coulomb', l: 'litre', L: 'litre', litre: 'litre' }
const unitNames = Object.keys(LONG_UNITS).sort((a, b) => b.length - a.length).join('|')
const perNames = Object.keys(PER_UNITS).sort((a, b) => b.length - a.length).join('|')
const singular = (unit) => (unit === 'feet' ? 'foot' : /hertz$/.test(unit) ? unit : unit.replace(/^miles/, 'mile').replace(/^(\w+?)s\b(?= per|$)/, '$1').replace(/ hours$/, ' hour'))
const ONE = /(^|[^\d.,])1$/

const withComma = (digits) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
const grouped = (number) => {
    const [whole, part] = number.replace(/,/g, '').split('.')
    return `${withComma(whole)}${part ? `.${part}` : ''}`
}
const SCALES = { k: ' thousand', K: ' thousand', m: ' million', bn: ' billion', tn: ' trillion' }
const CURRENCY = { '£': ['pound', 'pounds', 'pence'], $: ['dollar', 'dollars', 'cents'], '€': ['euro', 'euros', 'cents'] }

function sayMoney(_, sign, number, letter, word) {
    const [one, many, small] = CURRENCY[sign]
    const amount = number.replace(/,/g, '')
    if (letter || word) return `${grouped(amount)}${SCALES[letter] || word} ${many}`
    const [whole, part = ''] = amount.split('.')
    if (part.length > 2) return `${grouped(amount)} ${many}`
    const units = `${withComma(whole)} ${Number(whole) === 1 ? one : many}`
    const coins = Number(part.padEnd(2, '0'))
    if (!coins) return units
    const change = coins === 1 && small === 'pence' ? '1 penny' : `${coins} ${small}`
    return Number(whole) ? `${units} and ${change}` : change
}

function sayTime(_, hours, minutes) {
    const hour = Number(hours)
    if (minutes === '00') return hour > 12 ? `${hour} hundred hours` : hour ? `${hour} o'clock` : 'midnight'
    return `${hour || 'zero'} ${minutes[0] === '0' ? `oh ${minutes[1]}` : minutes}`
}

function expandNumbers(text) {
    const ratio = /\b(ratio|scale|simplif|share|mix|parts?)/i.test(text)
    const electric = /\b(current|amp|circuit|fuse|resist|charge|volt|ohm)|carr(?:y|ies)|Ω|\dV\b|\d V\b/i.test(text)
    let said = text
        // telephone numbers, digit by digit
        .replace(/(?<![\d.,])(?:\d{10,}|0\d{4,})(?![\d,]|\.\d)/g, spellOut)
        .replace(/\b0\d{2,4} \d{3,4}(?: \d{3,4})?\b/g, (number) => number.split(' ').map(spellOut).join(', '))
        .replace(/\b(call|ring|dial|phone|calling|ringing|dialling|text) (999|112|111|101|105|159)\b/gi, (_, verb, number) => `${verb} ${spellOut(number)}`)
        .replace(/\bon (999|112|111|101|105|159)(?=[.,;) ]|$)/g, (_, number) => `on ${spellOut(number)}`)
        .replace(/\b(NHS|N-H-S|N H S|instead of(?= \d{3}(?:[.,;)]|$))) (111|101|159)(?=[.,;) ]|$)/g, (_, before, number) => `${before} ${spellOut(number)}`)
        .replace(/\b116 123\b/g, '1 1 6, 1 2 3')
        .replace(/\b7726\b/g, '7 7 2 6')
        .replace(/([£$€])\s?(\d+(?:,\d{3})*(?:\.\d+)?)(?:(bn|tn|k|K|m)\b|( (?:thousand|million|billion|trillion))\b)?/g, sayMoney)
        .replace(/\b(\d+)p\b/g, (_, coins) => (coins === '1' ? '1 penny' : `${coins} pence`))
        .replace(/(\d+(?:\.\d+)?)\s?%/g, '$1 percent')
    // spreadsheet cells, ratios and times
    said = said.replace(/\b([A-Z]{1,2}\d+):([A-Z]{1,2}\d+)\b/g, '$1 to $2')
    const plan = /\b(plan|map|drawing|model)\b/i.test(text)
    if (plan) said = said.replace(/\b1:(?=\d)/g, '1 to ')
    const clock = /\b(minutes?|hours?|late|early|clock|morning|afternoon|evening|night|bus|train|time|arriv\w*|leaves?)\b/i.test(text)
    if (!ratio && clock) said = said.replace(/\b(\d):([0-5]\d)\b(?!,\d)/g, sayTime)
    if (ratio) said = said.replace(/(\d)\s?:\s?(?=\d)/g, '$1 to ')
    said = said
        .replace(/\b([01]?\d|2[0-3]):([0-5]\d):([0-5]\d)\b/g, (_, h, m, s) => `${Number(h)} ${m} and ${Number(s)} seconds`)
        .replace(/\b(\d{1,2}):00(?=\s?(?:am|pm|a\.m|p\.m)\b)/g, (_, h) => `${Number(h)}`)
        .replace(/\b([01]\d|2[0-3]):([0-5]\d)\b/g, sayTime)
        .replace(/\b(\d):([0-5]\d)(?=\s?(?:am|pm)\b)/g, sayTime)
        .replace(/\b((?:at|by|from|until|till|to|past|around|about|before|after|between|and) )(\d):([0-5]\d)\b(?!,\d)/gi, (_, before, h, m) => `${before}${sayTime(_, h, m)}`)
        .replace(/(\d)\s?:\s?(?=\d)/g, '$1 to ')
    // units
    const count = (whole, offset, number, name) => (Number(number) === 1 && ONE.test(whole.slice(0, offset) + number) ? singular(name) : name)
    said = said
        .replace(/\bkg\s?m\/s\b/g, 'kilogram metres per second')
        .replace(new RegExp(`(\\d+)\\s?(${unitNames})\\s?\\/\\s?(${perNames})([²³]?)(?![\\w²³])`, 'g'), (_, number, unit, per, power) => `${number} ${LONG_UNITS[unit]} per ${power === '³' ? 'cubic ' : ''}${PER_UNITS[per]}${power === '²' ? ' squared' : ''}`)
        .replace(new RegExp(`\\b(${unitNames})\\/(s|h|kg|mol|cm|dm|min)([²³]?)(?![\\w²³])`, 'g'), (_, unit, per, power) => `${LONG_UNITS[unit]} per ${power === '³' ? 'cubic ' : ''}${PER_UNITS[per]}${power === '²' ? ' squared' : ''}`)
        .replace(/\b(mm|cm|km|dm|m)([²³])/g, (_, unit, power) => `${power === '²' ? 'square' : 'cubic'} ${LONG_UNITS[unit]}`)
        .replace(/(\d+)\s?(mm|cm|km|dm|nm|μm|µm|mg|kg|ml|cl|kJ|MJ|kN|kW|MW|kWh|kV|mA|kPa|Hz|kHz|MHz|GHz|mol|mph|kcal|kΩ|Ω)(?![\wΩ])/g, (_, number, unit, offset, whole) => `${number} ${count(whole, offset, number, LONG_UNITS[unit])}`)
        .replace(/(\d+) (m|g|J|N|W|V|Wh|Pa|s|ms|h|min|ft)(?![\w'’(=^])(?! [A-Z]\b)/g, (_, number, unit, offset, whole) => `${number} ${count(whole, offset, number, LONG_UNITS[unit])}`)
    said = said.replace(/\b([Aa]n?|the|each|one|every) (\d[\d.,]*) ((?:kilo|milli|centi|mega|giga)?(?:metres|grams|litres|joules|newtons|watts|volts|amps|pascals|ohms|seconds|minutes|hours|feet|moles))(?= (?!of\b|and\b|is\b|in\b|at\b|to\b|for\b|or\b|from\b|by\b|on\b|per\b|apart\b|away\b|long\b|wide\b|high\b|deep\b|above\b|below\b|with\b|as\b|are\b|was\b|after\b|before\b|later\b|then\b|squared\b)[a-z])/g, (_, article, number, unit) => `${article} ${number} ${singular(unit)}`)
    said = said.replace(/\b([Aa]n?) (\d[\d.,]*) (pound|dollar|euro)s(?= (?!of\b|and\b|is\b|in\b|at\b|to\b|for\b|or\b|from\b|by\b|on\b|per\b|a\b|each\b|more\b|less\b|left\b|with\b|was\b|when\b|if\b|but\b|than\b|that\b)[a-z])/g, '$1 $2 $3')
    if (electric) said = said.replace(/(\d) A(?![\w'’])(?! [a-z]+ (?:is|was|has)\b)/g, '$1 amps')
    // A bare four-figure number can be read as a year, so only years are left without a comma.
    return said.replace(/(?<![\d.,A-Za-z:/-])(\d{4})(?![\d,:/]|\.\d|s\b)(?= (?:pounds?|dollars?|euros?|percent|grams|kilo\w+|milli\w+|centi\w+|metres|seconds|joules|newtons|watts|volts|people|calories|steps)\b)/g, (number) => withComma(number))
        .replace(/(?<![\d.,A-Za-z:/-])([2-9]\d{3})(?![\d,:/]|\.\d|s\b)/g, (number) => (number < '2100' || number[0] === '0' ? number : withComma(number)))
}

// ---------------------------------------------------------------- maths and code signs

const FRACTIONS = { '½': 'a half', '¼': 'a quarter', '¾': 'three quarters', '⅓': 'a third', '⅔': 'two thirds', '⅛': 'an eighth', '⅚': 'five sixths', '⅙': 'a sixth' }
const GREEK = {
    π: 'pi', ξ: 'the universal set', θ: 'theta', μ: 'mu', σ: 'sigma', α: 'alpha', β: 'beta', γ: 'gamma', λ: 'lambda', ρ: 'rho', ω: 'omega', φ: 'phi',
    ε: 'epsilon', χ: 'chi', τ: 'tau', δ: 'delta', η: 'eta', κ: 'kappa', ν: 'nu', Δ: 'delta', Σ: 'the sum of', Ω: 'ohms', Φ: 'phi', Θ: 'theta',
}
const RAISED = { ...Object.fromEntries([...SUPERSCRIPTS].map((sign, digit) => [sign, String(digit)])), '⁺': ' plus ', '⁻': ' minus ', ˣ: 'x', ⁿ: 'n', ᵗ: 't', ᵏ: 'k', ᵃ: 'a', ᵇ: 'b', ᵐ: 'm', ʸ: 'y', ʳ: 'r', ⁱ: 'i', ᵖ: 'p', '⁽': ' ', '⁾': ' ', ᵀ: ' transpose', ʰ: 'h', ᴬ: 'A', ᴮ: 'B', ᴼ: 'O', ᴹ: 'M', ᶜ: 'c', ᴿ: 'R', ᶻ: 'z' }
const LOWERED = { ...Object.fromEntries([...SUBSCRIPTS].map((sign, digit) => [sign, String(digit)])), '₊': ' plus ', '₋': ' minus ', ₐ: 'a', ₓ: 'x', ₙ: 'n', ᵢ: 'i', ᵣ: 'r', ᵧ: 'y', ₜ: 't', ₖ: 'k', ₘ: 'm', ⱼ: 'j', ₑ: 'e', ₛ: 's', ₚ: 'p' }
const raisedRun = new RegExp(`[${Object.keys(RAISED).join('')}]+`, 'g')
const loweredRun = new RegExp(`[${Object.keys(LOWERED).join('')}]+`, 'g')

// A-Level notation, read the way a teacher would say it. Runs first, while the signs are still there.
const LESS = { '<': 'is less than', '≤': 'is less than or equal to' }
function sayNotation(text) {
    const said = text
        .replace(/\bsymbol ⇒/g, 'arrow symbol')
        .replace(/\bsymbol ⇔/g, 'two-way arrow symbol')
        .replace(/ ?⇒ ?/g, ' implies ')
        .replace(/ ?⇔ ?/g, ' if and only if ')
        .replace(/ ?↦ ?/g, ' maps to ')
        .replace(/\bd²([a-z])\/d([a-z])²/g, 'd 2 $1 by d $2 squared')
        .replace(/\bd([a-zA-Z]?)\/d([a-zθ])\b/g, (_, top, bottom) => `d ${top ? `${top} ` : ''}by d ${bottom}`)
        .replace(/\bP\(([^()|]+?)\s?\|\s?([^()|]+)\)/g, 'P($1 given $2)')
        .replace(/\{([a-z]) ?: ?([^{}]+)\}/g, 'the set of $1 where $2')
        .replace(/\|(?=[^\s|])([^|\n]{1,30})(?<=\S)\|/g, 'the size of $1')
        .replace(/([−-]?[\w.π/]+) ([<≤]) ([a-zθ]) ([<≤]) (?=[−-]?[\w.π])/g, (_, low, first, letter, second) => `${low} ${LESS[first]} ${letter}, which ${LESS[second]} `)
        .replace(new RegExp(`([${SUPERSCRIPTS}]+)C(?=[${SUBSCRIPTS}ᵣ])`, 'g'), (_, run) => `${[...run].map((sign) => SUPERSCRIPTS.indexOf(sign)).join('')} C `)
        .replace(new RegExp(`\\blog([${SUBSCRIPTS}ₐ]+) ?`, 'g'), 'log base $1 of ')
        .replace(/\bln(?=[ (|\d]) ?/g, 'natural log of ')
        .replace(new RegExp(`\\b(sin|cos|tan|sec|cosec|cot)([${SUPERSCRIPTS}⁻]+)(?=\\w)`, 'g'), '$1$2 ')
        .replace(/\bsin(?=[²³⁴⁵⁻(]| ?\d| ?[θαβφ]| k?[xtABC]\b)/g, 'sine')
        .replace(/∫ (?=from )/g, 'the integral ')
        .replace(/([a-z])e(?=[ˣᵏ⁻]|\^)/g, '$1 e')
        .replace(/\b4ac\b/g, '4 a c')
        .replace(/\bm s⁻([¹²])/g, (_, power) => (power === '²' ? 'm/s²' : 'm/s'))
        .replace(/\bf⁻¹(?!\()/g, 'f inverse')
    // f(g(x)) needs two goes: the inside first, then the outside
    const functions = /(?<![\w.])(fg|gf|ff|[fghFG])(⁻¹|['′]{1,2})?\(([^()]{1,24})\)/g
    const sayFunction = (_, name, mark = '', inside) => `${[...name].join(' ')}${{ '⁻¹': ' inverse' }[mark] ?? { 0: '', 1: ' dash', 2: ' double dash' }[mark.length]} of ${inside}`
    return said.replace(functions, sayFunction).replace(functions, sayFunction)
}

function expandMaths(text) {
    return text
        .replace(/\bmg (?=sine?|cos)/g, 'm g ')
        .replace(/ⁿC(?=[ᵣ\d])/g, 'n C ')
        .replace(/\)²/g, '), squared')
        .replace(/\)³/g, '), cubed')
        .replace(/(\w)²(?![⁰-⁹⁺⁻])/g, '$1 squared')
        .replace(/(\w)³(?![⁰-⁹⁺⁻])/g, '$1 cubed')
        .replace(/⁻¹(?=\()/g, ' inverse of ')
        .replace(raisedRun, (run) => ` to the power of ${[...run].map((sign) => RAISED[sign]).join('')} `)
        .replace(loweredRun, (run) => ` ${[...run].map((sign) => LOWERED[sign]).join('')} `)
        .replace(/(\d+)\s?([½¼¾⅓⅔⅛⅚⅙])/g, (_, whole, part) => `${whole} and ${FRACTIONS[part]}`)
        .replace(/[½¼¾⅓⅔⅛⅚⅙]/g, (part) => FRACTIONS[part])
        .replace(/°C\b/g, ' degrees Celsius')
        .replace(/°F\b/g, ' degrees Fahrenheit')
        .replace(/°/g, ' degrees')
        .replace(/(\d|\b[a-z])√/g, '$1 root ')
        .replace(/√/g, ' the square root of ')
        .replace(/∛/g, ' the cube root of ')
        .replace(/¶|\p{Mn}/gu, '')
        .replace(/∫/g, ' the integral of ')
        .replace(/[πξθμσαβγλρωφεχτδηκνΔΣΩΦΘ]/g, (letter) => ` ${GREEK[letter]} `)
        .replace(/µ/g, ' micro ')
        .replace(/∞/g, ' infinity ')
        .replace(/∝/g, ' is proportional to ')
        .replace(/≡/g, ' is the same as ')
        .replace(/⇌/g, ' in balance with ')
        .replace(/≠|!=/g, ' is not equal to ')
        .replace(/≈|≃/g, ' is about ')
        .replace(/±/g, ' plus or minus ')
        .replace(/∪/g, ' union ')
        .replace(/∩/g, ' intersection ')
        .replace(/∈/g, ' in ')
        .replace(/≤|<=/g, ' is less than or equal to ')
        .replace(/≥|>=/g, ' is greater than or equal to ')
        .replace(/([a-z])\s?→\s?(?=−|-|\d| ?infinity)/gi, '$1 tends to ')
        .replace(/[→⇒➜]/g, ', then ')
        .replace(/[←↔↑↓]/g, ' ')
        .replace(/([a-zA-Z])[′']{2}(?=[\s(])/g, '$1 double dash ')
        .replace(/([a-zA-Z])′/g, '$1 dash ')
        .replace(/′|″/g, ' ')
        .replace(/ > /g, ' is greater than ')
        .replace(/ < /g, ' is less than ')
        .replace(/(\d)\s?[x×]\s?(?=\d)/g, '$1 times ')
        .replace(/×/g, ' times ')
        .replace(/·/g, ' ')
        .replace(/÷/g, ' divided by ')
        .replace(/(\d)–(\d)/g, '$1 to $2')
        .replace(/\b([A-Z])[–≡=]([A-Z])\b/g, '$1 $2')
        .replace(/−/g, ' minus ')
        .replace(/(\d) ?- (?=\d)/g, '$1 minus ')
        .replace(/(^|[\s(=,[])-(?=\d)/g, '$1 minus ')
}

function expandCode(text) {
    return text
        .replace(/\bC\+\+/g, 'C plus plus')
        .replace(/\bC#/g, 'C sharp')
        .replace(/\+\+/g, ' plus plus ')
        .replace(/\+=/g, ' plus equals ')
        .replace(/-=/g, ' minus equals ')
        .replace(/===?/g, ' double equals ')
        .replace(/[-=]>/g, ' arrow ')
        .replace(/=/g, ' equals ')
        .replace(/\+/g, ' plus ')
        .replace(/&&/g, ' double ampersand ')
        .replace(/\|\|/g, ' double bar ')
        .replace(/&/g, ' and ')
        .replace(/<<|>>/g, (sign) => (sign === '<<' ? ' double left arrow ' : ' double right arrow '))
        .replace(/::/g, ' ')
        .replace(/[[\]{}<>|]/g, ' ')
        .replace(/\\([a-z])\b/g, ' backslash $1 ')
        .replace(/\\/g, ' backslash ')
        .replace(/~\s?(?=\d)/g, ' about ')
        .replace(/ ~ /g, ' follows ')
        .replace(/~/g, ' tilde ')
        .replace(/\^/g, ' to the power of ')
        .replace(/@/g, ' at ')
        .replace(/(^|[\s("“])-(?=(?:ing|ed|ic|ly|er|est|e?s|[ts]ion|[ai]ble|ful|less|ness|ment|ies|ier|iest|ate|ide|al|ous|en|i[sz]e|or|ar|our|y|t|d|ough|ight)\b)/g, '$1')
        .replace(/(^|\s)--?(?=[A-Za-z])/g, '$1dash ')
        .replace(/\band\/or\b/gi, 'and or')
        .replace(/\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/g, '$1, $2, $3')
        .replace(/([\d)]|\b[a-z])\s?\/\s?(?=[\d(]|[a-z]\b)/g, '$1 over ')
        .replace(/\b(pi|theta|sigma|mu|lambda)\s?\/\s?/g, '$1 over ')
        .replace(/([\d)])\s?\/\s?(?=[a-z])/g, '$1 over ')
        .replace(/ \/ /g, /equals|\d/.test(text) ? ' divided by ' : ', ')
        .replace(/([A-Za-z]{2,}) ?\/ ?(?=[A-Za-z]{2,})/g, '$1 or ')
        .replace(/\//g, ' slash ')
        .replace(/ [–—-] /g, ', ')
        .replace(/[—–]/g, ' ')
        // file names, web addresses and code such as cats.age
        .replace(/(\w)\.(?=[A-Za-z_])/g, '$1 dot ')
        .replace(/(^|\s)\.(?=[a-z])/g, '$1dot ')
        .replace(/dot uk\b/g, 'dot UK')
        .replace(/\bwww\b/g, 'WWW')
        .replace(/_{2,}/g, ' blank ')
        .replace(/_/g, ' ')
}

function stripFormatting(text) {
    return text
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/`([^`]*)`/g, '$1')
        .replace(/\$([A-Z]{1,2})\$(\d+)/g, 'dollar $1 dollar $2')
        .replace(/\b([A-Z]{1,2})\$(\d+)/g, '$1 dollar $2')
        .replace(/\$([^$\s\d][^$]*)\$(?!\w)/g, '$1')
        .replace(/([\d)\]%]) - (?=[£$€]?\d)/g, '$1 − ')
        .replace(/(\d) x (?=[£$€]?\d)/g, '$1 × ')
        .replace(/\[([^\]]+)\]\((?:https?:|\/|#|mailto:)[^)]*\)/g, '$1')
        .replace(/https?:\/\/(?:www\.)?([^\s/),]+)\S*/g, (_, site) => site.replace(/[.,;:]+$/, ''))
        .replace(/\b(?:[\w-]+\.)+(?:uk|com|org|net|io|example)\/[\w\-./]*\w/g, (address) => address.replace(/\//g, ' slash '))
        .replace(/\*\*/g, '')
        .replace(/(^|[\s("'])\*([^\s*][^*]*)\*(?=[\s.,;:!?)"']|$)/g, '$1$2')
        .replace(/(\w) \* (?=\w)/g, '$1 times ')
        .replace(/\*/g, ' star ')
        .replace(/^\s*(?:#+|>)\s+/gm, '')
        .replace(/#{2,}/g, ' a row of hash signs ')
        .replace(/(^|[^C])#/g, '$1 hash ')
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}©®™]/gu, '')
        .replace(/\p{Cf}|\ufe0f/gu, '')
        .replace(/\be\.g\./gi, 'for example')
        .replace(/\bi\.e\./gi, 'that is')
        .replace(/\ba\.m\.?/g, 'am')
        .replace(/\bp\.m\.?/g, 'pm')
        .replace(/\b([A-Z])\.(?=[A-Z]\b)/g, '$1 ')
        .replace(/\bvs\.?(?=\s)/g, 'versus')
        .replace(/\b([a-z])\.([a-z])\.(?=\W|$)/g, '$1 $2')
        .replace(/\b(20\d\d)\/(\d\d)\b(?!\/)/g, '$1 to $2')
        .replace(/…|\.{3,}/g, ', ')
        .replace(/\s+/g, ' ')
        .trim()
}

/** Make one piece of text speakable. */
export function toSpeakable(text) {
    if (typeof text !== 'string') return ''
    return expandAcronyms(expandRoman(expandCode(expandMaths(expandNumbers(expandChemistry(stripFormatting(sayNotation(text))))))))
        .replace(/\s+/g, ' ')
        .replace(/ ([.,;:!?)])/g, '$1')
        .replace(/\( /g, '(')
        .replace(/\(\s*\)/g, '')
        .replace(/([,:;])(\s*,)+/g, '$1')
        .replace(/,\s*([.!?])/g, '$1')
        .trim()
}

/** Split into sentences so playback can start quickly and be skipped through. */
export function splitSentences(text) {
    const parts = text.split(/(?<=[.!?]|[.!?]["”’)])\s+(?=[^a-z]|a [A-Z]\b)/).map((part) => part.trim()).filter(Boolean)
    // keep "3." with the step it numbers
    for (let i = parts.length - 2; i >= 0; i--) {
        if (/^\(?(?:\d{1,2}|[A-Za-z])[.)]$/.test(parts[i])) parts.splice(i, 2, `${parts[i]} ${parts[i + 1]}`)
    }
    return parts.length ? parts : (text.trim() ? [text.trim()] : [])
}

const withStop = (text) => (/[.!?:]$/.test(text) ? text : `${text}.`)

/**
 * Lesson content blocks -> pieces to read aloud, in order, each with its sentences.
 * Code, interactive widgets and activities (which have their own controls) are skipped.
 */
export function lessonToPieces(lesson) {
    const pieces = []
    const add = (text, heading = false) => {
        const speakable = toSpeakable(text)
        if (speakable) pieces.push({ heading, sentences: splitSentences(withStop(speakable)) })
    }

    add(lesson?.title, true)
    add(lesson?.summary)
    for (const block of lesson?.contentBlocks || []) {
        switch (block?.type) {
            case 'heading':
            case 'subheading':
                add(block.content, true)
                break
            case 'paragraph':
                add(block.content)
                break
            case 'list':
                for (const item of block.items || []) add(item)
                break
            case 'callout':
                add(`${CALLOUT_LABELS[block.variant] || 'Key idea'}: ${block.content ?? ''}`)
                break
            case 'figure':
                add(`Picture: ${block.alt ?? ''}`)
                break
            case 'file':
                add(`Practice file: ${block.content ?? ''}`)
                break
            default:
                break
        }
    }
    return pieces
}

/** Every sentence of a lesson, in order. */
export const lessonToSentences = (lesson) => lessonToPieces(lesson).flatMap((piece) => piece.sentences)

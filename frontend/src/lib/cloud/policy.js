// Reads permission policies the way AWS describes the decision: a Deny always wins, then an Allow,
// and silence means no. Only the parts taught in the lessons are supported, and the rest is refused.
const list = (value) => (Array.isArray(value) ? value : [value])
const same = (pattern, text) => new RegExp(`^${String(pattern).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`).test(text)

/** Finds where JSON stops making sense. Browsers word this differently, and some do not say where. */
function wrongAt(text) {
    let i = 0
    const space = () => { while (/\s/.test(text[i] ?? '')) i += 1 }
    const fail = () => { throw i }
    function word() {
        const match = /^"(?:[^"\\\n]|\\.)*"/.exec(text.slice(i))
        if (!match) fail()
        i += match[0].length
    }
    function group(close, one) {
        i += 1
        space()
        if (text[i] === close) { i += 1; return }
        for (;;) {
            one()
            space()
            if (text[i] === close) { i += 1; return }
            if (text[i] !== ',') fail()
            i += 1
            space()
        }
    }
    function value() {
        space()
        if (text[i] === '{') group('}', () => { word(); space(); if (text[i] !== ':') fail(); i += 1; value() })
        else if (text[i] === '[') group(']', value)
        else if (text[i] === '"') word()
        else {
            const match = /^(?:true|false|null|-?\d+(?:\.\d+)?)\b/.exec(text.slice(i))
            if (!match) fail()
            i += match[0].length
        }
    }
    try { value(); space() } catch { /* i is where it stopped */ }
    return i
}

/** Turns typed JSON into data, or explains the slip with its line. */
export function readJson(text) {
    try {
        return { data: JSON.parse(text) }
    } catch {
        const at = wrongAt(text)
        const before = text.slice(0, at).trimEnd()
        const found = text.slice(at).trimStart()[0]
        const last = before.at(-1)
        // A missing comma or quotation mark belongs to the line before the place where it shows.
        const line = before.split('\n').length
        let help = 'Check that every { [ and " has its partner.'
        if (/[“”‘’]/.test(text)) help = 'Use straight quotation marks, not curly ones.'
        else if (!found) help = 'The text ends too soon. A } or ] is missing.'
        else if ((found === '}' || found === ']') && last === ',') help = 'There is a comma after the last item. Take it out.'
        else if ((found === '"' || found === '{') && /["}\]el\d]/.test(last || '')) help = 'A comma is missing between two items.'
        return { error: `This is not complete JSON. Look near line ${line}. ${help}` }
    }
}

const CONDITIONS = {
    Bool: (want, got) => list(want).some((one) => String(one) === String(got)),
    StringEquals: (want, got) => got !== undefined && list(want).includes(got),
    StringNotEquals: (want, got) => !list(want).includes(got),
}

function applies(rule, request) {
    if (!list(rule.Action).some((one) => same(String(one).toLowerCase(), request.action.toLowerCase()))) return false
    if (!list(rule.Resource).some((one) => same(one, request.resource))) return false
    return Object.entries(rule.Condition || {}).every(([kind, keys]) => Object.entries(keys).every(([key, want]) => CONDITIONS[kind](want, request.about?.[key])))
}

export function readPolicy(text) {
    const { data, error } = readJson(text)
    if (error) return { error }
    const rules = list(data?.Statement ?? [])
    if (!rules.length) return { error: 'The policy has no Statement, so it has no rules.' }
    for (const [i, rule] of rules.entries()) {
        const name = `Statement ${i + 1}`
        if (!rule || typeof rule !== 'object') return { error: `${name} should be a rule inside { }.` }
        if (rule.Effect !== 'Allow' && rule.Effect !== 'Deny') return { error: `${name} needs an Effect of "Allow" or "Deny", with a capital letter.` }
        if (!rule.Action) return { error: `${name} has no Action.` }
        if (!rule.Resource) return { error: `${name} has no Resource.` }
        const odd = Object.keys(rule).find((key) => !['Sid', 'Effect', 'Action', 'Resource', 'Condition', 'Principal'].includes(key))
        if (odd) return { error: `${name} uses ${odd}, which this practice page does not read.` }
        const kind = Object.keys(rule.Condition || {}).find((key) => !CONDITIONS[key])
        if (kind) return { error: `${name} uses the condition ${kind}, which this practice page does not read. Use ${Object.keys(CONDITIONS).join(', ')}.` }
    }
    return { rules }
}

/** Decides one request against all the rules. `where` says whose rule decided. */
export function decide(rules, request) {
    const at = (effect) => rules.findIndex((rule) => rule.Effect === effect && applies(rule, request))
    const deny = at('Deny')
    if (deny >= 0) return { allowed: false, by: rules[deny], index: deny }
    const allow = at('Allow')
    if (allow >= 0) return { allowed: true, by: rules[allow], index: allow }
    return { allowed: false }
}

// The program writes American spellings, and learners here should not copy them.
// Only words with one meaning are changed: "meter", "program", "practice" and "check" can be right as they are.
const CHANGES = [
    [/\b(neighb|col|fav|flav|hon|hum|lab|harb|behavi|rum|endeav|sav|vap|arm|od|vig|splend)or(s|ed|ing|ite|ites|able|ably|ful|less|hood|hoods|y|al)?\b/gi, '$1our$2'],
    [/\b(cent|theat|lit|kilomet|centimet|millimet|fib|somb)er(s)?\b/gi, '$1re$2'],
    [/\b(cent)ered\b/gi, '$1red'],
    [/\b(trave|cance|labe|mode|counse|fue|signa|leve|marve|quarre)l(ed|ing|er|ers|or|ors)\b/gi, '$1ll$2'],
    [/\b(def|off|pret)ense(s)?\b/gi, '$1ence$2'],
    [/\b(ski|wi)llful(ly)?\b/gi, '$1lful$2'],
    [/\b(fulfi|enro)ll(s|ment|ments)?\b/gi, (word, start, end = '') => (/^enro/i.test(start) && end !== 'ment' && end !== 'ments' ? word : `${start}l${end}`)],
    [/\b(jewel)ry\b/gi, '$1lery'],
    [/\b(p)ajamas\b/gi, '$1yjamas'],
    [/\b(m)ustache(s)?\b/gi, '$1oustache$2'],
    [/\b(co)zy\b/gi, '$1sy'],
    [/\b(catalo|dialo)g(s)?\b/gi, '$1gue$2'],
    [/\b(analy|paraly)z(e|ed|es|ing)\b/gi, '$1s$2'],
    [/\bgray(er|est)?\b/g, 'grey$1'], // Not "Gray", which may be a name.
]

export const inBritishSpelling = (text) => CHANGES.reduce((so, [american, british]) => so.replace(american, british), text)

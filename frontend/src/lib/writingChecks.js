/**
 * Simple checks on a learner's writing, made in their own browser. They only
 * point out things that can be found for certain, such as length or a sentence
 * that starts without a capital. They cannot judge ideas or give a mark.
 */

const LONG_SENTENCE = 40
const ONE_BLOCK = 170

const wordsIn = (text) => text.match(/[\p{L}\p{N}£$€%]+(?:['’.,:@/-][\p{L}\p{N}]+)*/gu) || []
export const countWords = (text) => wordsIn(text).length

/** "80 to 120 words" -> { least: 80, most: 120 }. A guide for each of several parts gives nothing. */
export function readWordGuide(guide) {
    const text = String(guide || '').replace(/,/g, '')
    if (!/word/i.test(text) || /\b(each|per|every)\b/i.test(text)) return null
    const range = text.match(/(\d+)\s*(?:to|-|–|and)\s*(\d+)/)
    if (range) return { least: Number(range[1]), most: Number(range[2]) }
    const one = text.match(/\d+/)
    if (!one) return null
    const number = Number(one[0])
    if (/at least|or more|minimum/i.test(text)) return { least: number, most: null }
    if (/up to|no more|maximum|at most/i.test(text)) return { least: null, most: number }
    return { least: Math.round(number * 0.8), most: Math.round(number * 1.25) }
}

const start = (sentence, count = 6) => {
    const words = sentence.trim().split(/\s+/)
    return `“${words.slice(0, count).join(' ')}${words.length > count ? '…' : ''}”`
}

// Lines that are a list, a heading or part of an address are not full sentences.
function sentencesOf(text) {
    return text.split(/\n+/).flatMap((line) => {
        const tidy = line.trim()
        if (!tidy || /^([-*•]|\d+[.)])\s/.test(tidy)) return []
        return tidy
            .replace(/\b(Mr|Mrs|Ms|Dr|St|Prof|etc|vs|No|approx|e\.g|i\.e|a\.m|p\.m)\./g, '$1\u2024')
            .split(/(?<=[.!?]["”’')]?)\s+/)
            .map((sentence) => sentence.replace(/\u2024/g, '.').trim())
            .filter(Boolean)
            // “Is it far?” she said. That is one sentence, and so is one with a pause ... in it.
            .reduce((list, sentence) => {
                if (list.length && /^[a-z]/.test(sentence) && /(["”’']|\.\.|…)$/.test(list[list.length - 1])) list[list.length - 1] += ` ${sentence}`
                else list.push(sentence)
                return list
            }, [])
    })
}

const SMALL_I = /(?:^|\s)i(?:['’](?:m|ve|ll|d)\b|\s+(?:am|was|have|had|will|would|can|cannot|could|should|think|thought|want|need|like|do|don['’]?t|did|went|feel|felt|hope|know|work|live|love|go|get|got|saw|said|also|just|never|always|really)\b)/m
const PLAIN_STARTS = new Set(['the', 'a', 'an'])

const SLIPS = [
    [/\b(could|should|would|might|must) of\b(?! course)/i, (found) => `“${found}” should be “${found.replace(/of$/i, 'have')}”.`],
    [/\balot\b/i, () => '“alot” is two words: “a lot”.'],
    [/\byour welcome\b/i, () => '“your welcome” should be “you’re welcome”.'],
    [/\b(?:definately|definatly|defiantly need)\b/i, () => 'Check the spelling of “definitely”.'],
    [/\brecieve/i, () => 'Check the spelling of “receive”: e comes before i.'],
    [/\bseperate/i, () => 'Check the spelling of “separate”.'],
    [/\baccomodat/i, () => 'Check the spelling of “accommodation”: two c’s and two m’s.'],
    [/\bneccess|\bnecces/i, () => 'Check the spelling of “necessary”: one c and two s’s.'],
    [/\btommorow|\btommorrow|\btomorow\b/i, () => 'Check the spelling of “tomorrow”.'],
    [/\buntill\b/i, () => '“until” has one l at the end.'],
    [/\bwich\b/i, () => 'Check the spelling of “which”.'],
    [/\bbecuase\b|\bbecasue\b/i, () => 'Check the spelling of “because”.'],
]

/** @returns {{ ok: boolean, say: string }[]} good points first, then things to look at */
export function checkWriting(text, { wordGuide, prompt = '' } = {}) {
    const good = []
    const look = []
    const words = countWords(text)
    if (!words) return [{ ok: false, say: 'Write something first, then check it.' }]

    const guide = readWordGuide(wordGuide)
    if (guide?.least && words < guide.least) look.push(`You have ${words} words and the guide is ${wordGuide}. What else does your reader need to know?`)
    else if (guide?.most && words > guide.most * 1.15) look.push(`You have ${words} words and the guide is ${wordGuide}. Which sentence could go without losing anything?`)
    else if (guide) good.push(`The length is right: ${words} words.`)

    const sentences = sentencesOf(text)
    const small = sentences.filter((sentence) => /^["“‘'(]?[a-z]/.test(sentence) && !/^(https?:|www\.)/.test(sentence))
    if (small.length) look.push(`Start each sentence with a capital letter. Look at ${start(small[0])}`)
    else if (sentences.length > 1) good.push('Every sentence starts with a capital letter.')

    if (SMALL_I.test(text)) look.push('Write “I” with a capital when you mean yourself.')

    const long = sentences.filter((sentence) => countWords(sentence) > LONG_SENTENCE)
    if (long.length) look.push(`One sentence has ${countWords(long[0])} words: ${start(long[0])} Could you split it in two?`)

    const twice = text.match(/\b(the|a|an|and|to|of|in|is|it|for|on|we|my|your|with|at|be|this) \1\b/i)
    if (twice) look.push(`You have written “${twice[0]}”. One of them can go.`)

    const gap = text.match(/\p{L}{2,}\s+[,.!?;](?=\s|$)/u)
    if (gap) look.push('Take out the space before a comma or full stop.')

    // Three that begin with the same two words, or four with the same first word.
    const openings = sentences.map((sentence) => wordsIn(sentence).slice(0, 2).map((word) => word.toLowerCase()))
    const repeated = (count, take) => openings.findIndex((_, from) => {
        const run = openings.slice(from, from + count).map((words) => words.slice(0, take).join(' '))
        return run.length === count && run[0] && !(take === 1 && PLAIN_STARTS.has(run[0])) && run.every((one) => one === run[0])
    })
    const three = repeated(3, 2)
    const four = repeated(4, 1)
    if (three >= 0) look.push(`Three sentences in a row start with ${start(sentences[three], 2)} Try starting one of them another way.`)
    else if (four >= 0) look.push(`Four sentences in a row start with ${start(sentences[four], 1)} Try starting one of them another way.`)

    const paragraphs = text.trim().split(/\n\s*\n|\n/).filter((part) => part.trim())
    if (words > ONE_BLOCK && paragraphs.length === 1) look.push('This is one long block. Start a new paragraph when the time, place, person or topic changes.')
    else if (words > ONE_BLOCK && paragraphs.length > 2) good.push(`You have used ${paragraphs.length} paragraphs.`)

    for (const [pattern, say] of SLIPS) {
        const found = text.match(pattern)
        if (found) look.push(say(found[0]))
    }

    if (/^\s*(please )?(write|reply|send)[^.]{0,60}\b(letter|email)\b/i.test(prompt)) {
        const greets = /^\s*(subject:[^\n]*\n+\s*)?(dear|hello|hi|good (morning|afternoon|evening))\b/im.test(text)
        const ends = /(yours sincerely|yours faithfully|(kind|best|warm) (regards|wishes)|regards|many thanks|thank you|thanks|best wishes)[,.!]?\s*(\n[^\n]{0,60}){0,3}\s*$/i.test(text)
        if (!greets) look.push('Begin with a greeting, such as “Dear Ms Khan,” or “Hello Tom,”.')
        if (!ends) look.push('Finish with an ending that suits the reader, then your name.')
        if (greets && ends) good.push('You have a greeting and an ending.')
        if (/dear (sir|madam)/i.test(text) && /yours sincerely/i.test(text)) look.push('“Dear Sir or Madam” goes with “Yours faithfully”.')
        else if (/dear (mr|mrs|ms|miss|mx|dr)\b/i.test(text) && /yours faithfully/i.test(text)) look.push('When you use the person’s name, end with “Yours sincerely”.')
    }

    return [...good.map((say) => ({ ok: true, say })), ...look.map((say) => ({ ok: false, say }))]
}

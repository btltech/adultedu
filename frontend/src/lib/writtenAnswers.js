/**
 * Marks a short written answer in the learner's own browser, by looking for the
 * ideas a marker would look for. It reads one sentence at a time, so words that
 * only happen to appear in the same answer do not count.
 *
 * An idea is { say, find, hint }. `find` lists the parts the sentence needs, and
 * each part lists the ways it can be put: [['particle*', 'molecule*'], ['faster']].
 * A star stands for any ending. Two words in one entry may have up to two others
 * between them, so 'hit* walls' finds "hit the walls".
 */

const NOT = new Set(['not', 'never', 'no', 'without', 'cannot', 'nor', 'neither', 'cant', 'dont', 'doesnt', 'didnt', 'isnt', 'wasnt', 'arent', 'werent', 'wont', 'hasnt', 'hadnt', 'havent', 'couldnt', 'wouldnt'])
const NEW_CLAUSE = new Set(['and', 'but', 'so', 'because', 'while', 'whereas', 'although', 'though', 'which', 'then', 'therefore', 'instead'])
const SMALL = new Set(['a', 'an', 'the', 'of', 'to', 'in', 'on', 'at', 'is', 'are', 'was', 'were', 'be', 'been', 'it', 'its', 'they', 'their', 'them', 'this', 'that', 'these', 'as', 'by', 'for', 'from', 'with', 'and', 'or', 'but', 'so', 'because', 'when', 'if', 'than', 'has', 'have', 'had', 'will', 'would', 'can', 'could', 'more', 'each', 'there', 'he', 'she', 'his', 'her', 'who', 'which', 'you', 'we', 'i', 'into', 'not', 'also', 'do', 'does', 'did', 'then', 'all', 'one', 'up', 'along', 'like', 'both', 'without', 'through', 'between', 'out'])
const CARRIES_ON = /^(this|that|these|those|it|its|they|their|he|she|his|her|so|therefore|because|which|as a result|also|then|both|such|here|instead)\b/

export function splitAnswer(text) {
    return String(text || '')
        .replace(/\b(e\.g|i\.e|etc|vs|approx|Mr|Mrs|Dr|St)\./gi, '$1')
        .split(/(?<=[.!?;])\s+|\n+/)
        .map((said) => said.trim())
        .filter((said) => /\p{L}/u.test(said))
}

const wordsOf = (said) => said.toLowerCase()
    .replace(/[’']/g, '')
    .replace(/(\d),(?=\d{3})/g, '$1')
    // A mark between two parts of a sentence ends the reach of "not".
    .replace(/[,:;()]|\s[-–—]\s/g, ' | ')
    .match(/[\p{L}\p{N}]+(?:\.\p{N}+)?|\|/gu) || []

const within = (left, right, most) => {
    // Edit distance, for one slip in a long word.
    if (Math.abs(left.length - right.length) > most) return false
    let row = Array.from({ length: right.length + 1 }, (_, n) => n)
    for (let i = 1; i <= left.length; i += 1) {
        const next = [i]
        for (let j = 1; j <= right.length; j += 1) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1))
        row = next
    }
    return row[right.length] <= most
}

function sameWord(word, wanted) {
    const stem = wanted.endsWith('*') ? wanted.slice(0, -1) : null
    if (stem === null ? word === wanted : word.startsWith(stem)) return true
    const part = stem ?? wanted
    // One slip in a long word is still the right word: "accelarates".
    if (part.length < 7 || word[0] !== part[0]) return false
    if (stem === null) return within(word, part, 1)
    return [-1, 0, 1].some((more) => word.length >= part.length + more && within(word.slice(0, part.length + more), part, 1))
}

/** True when the phrase is there and the sentence does not say the opposite. */
function says(words, phrase, mayDeny = false) {
    const wanted = phrase.toLowerCase().replace(/[’']/g, '').split(/\s+/)
    const ownNot = wanted.some((word) => NOT.has(word))
    for (let from = 0; from < words.length; from += 1) {
        if (!sameWord(words[from], wanted[0])) continue
        let at = from
        const all = wanted.slice(1).every((word) => {
            for (let next = at + 1; next <= at + 3 && next < words.length && words[next] !== '|'; next += 1) {
                if (sameWord(words[next], word)) { at = next; return true }
            }
            return false
        })
        if (!all) continue
        if (ownNot || mayDeny) return true
        let denied = false
        for (let back = from - 1; back >= Math.max(0, from - 4) && words[back] !== '|' && !NEW_CLAUSE.has(words[back]); back -= 1) {
            if (NOT.has(words[back]) && words[back + 1] !== 'only' && words[back + 1] !== 'just') denied = true
        }
        // "not" can also come inside the phrase: "energy is not lost".
        for (let inside = from + 1; inside < at; inside += 1) if (NOT.has(words[inside])) denied = true
        if (!denied) return true
    }
    return false
}

const hasNot = (way) => way.split(' ').some((word) => NOT.has(word.replace(/[’']/g, '')))

function saysAll(words, find) {
    // When the idea itself is that something does not happen, "not" is expected.
    const denies = find.some((ways) => ways.some((way) => hasNot(way) && says(words, way)))
    return find.every((ways) => ways.some((way) => says(words, way, denies)))
}

const clausesOf = (words) => words.join(' ').split(' | ').map((part) => part.split(' '))

/** A row of key words with nothing joining them is not an answer. */
function isWordList(words) {
    const real = words.filter((word) => word !== '|')
    return real.length >= 8 && real.filter((word) => SMALL.has(word)).length / real.length < 0.1
}

const BECAUSE = ['because', 'therefore', 'so', 'since', 'as a result', 'this mean*', 'which mean*', 'meaning', 'meant', 'led to', 'leads to', 'lead to', 'leading', 'result* in', 'cause*', 'causing', 'this made', 'which made', 'making', 'in order', 'consequently', 'allow*', 'forc*', 'due to', 'why', 'to stop', 'to prevent']
const VERDICT = ['overall', 'in conclusion', 'to conclude', 'on balance', 'in my view', 'in my opinion', 'i think', 'i believe', 'i agree', 'i disagree', 'i would', 'most important', 'main reason', 'biggest', 'more important', 'mattered most', 'matters most', 'large extent', 'some extent', 'best choice', 'better choice', 'best option', 'partly', 'mostly', 'greatest']

function read(text, prompt) {
    // Copying out the question earns nothing.
    const asked = ` ${wordsOf(prompt || '').join(' ')} `
    const said = splitAnswer(text).filter((sentence) => !asked.includes(` ${wordsOf(sentence).join(' ')} `))
    const lines = said.map(wordsOf)
    return said.map((sentence, index) => {
        const joined = index > 0 && CARRIES_ON.test(sentence.toLowerCase())
        return {
            sentence,
            joined,
            words: joined ? [...lines[index - 1], '|', ...lines[index]] : lines[index],
            own: lines[index],
            list: isWordList(lines[index]),
        }
    })
}

const levelNeeds = (kind) => (kind === 'judge' ? 4 : 3)

function levelOf(block, { ideas, linked, details, sides, verdict }) {
    const judge = block.kind === 'judge'
    const steps = [
        [ideas >= 1, 'Make one clear point that answers the question.'],
        [ideas >= 2, 'Add a second point.'],
        [linked >= 1, 'Explain a point. Say why it mattered or what it led to, using a word such as because, so or this meant.'],
        [ideas >= 3, 'Add a third point.'],
        [linked >= 2, 'Explain a second point, not only the first.'],
        [details >= 1, 'Add a fact, such as a date, a name, a place or a figure.'],
        ...(judge ? [
            [sides, 'Give the other side as well.'],
            [verdict, 'Finish with your own judgement and the reason for it.'],
        ] : []),
    ]
    const passes = (from, to) => steps.slice(from, to).every(([ok]) => ok)
    let level = 0
    if (passes(0, 1)) level = 1
    if (passes(0, 3)) level = 2
    if (passes(0, judge ? 7 : 6)) level = 3
    if (judge && passes(0, 8)) level = 4
    return { level, next: steps.filter(([ok]) => !ok).slice(0, 2).map(([, say]) => say) }
}

/**
 * @returns {{ points: { ok, where, stopped }[], warnings: string[], lists: boolean, words: number, features }}
 */
export function readAnswer(block, text) {
    const lines = read(text, block.prompt)
    const usable = lines.filter(({ list }) => !list)
    const wrong = (block.wrong || []).filter(({ find }) => usable.some(({ own }) => clausesOf(own).some((words) => saysAll(words, find))))
    const stopped = new Set(wrong.flatMap(({ stops }) => stops || []))
    const points = block.points.map((point, index) => {
        const found = usable.filter(({ words }) => [point.find, ...(point.or || [])].some((find) => saysAll(words, find)))
        return { ok: found.length > 0 && !stopped.has(index), where: found[0]?.sentence || null, stopped: found.length > 0 && stopped.has(index), found }
    })
    const good = points.filter(({ ok }) => ok)
    const gives = ({ words }) => BECAUSE.some((way) => says(words, way))
    // The reason can follow in the next sentence: "This meant that ...".
    const explains = (line) => gives(line) || (lines[lines.indexOf(line) + 1]?.joined && gives(lines[lines.indexOf(line) + 1]))
    const explained = good.map(({ found }) => found.filter(explains)).filter((found) => found.length)
    const linked = Math.min(explained.length, new Set(explained.flat()).size)
    const detail = (line) => line.own.some((word) => /^\d/.test(word)) || (block.details || []).some((way) => says(line.own, way))
    return {
        points: points.map(({ ok, where, stopped: no }) => ({ ok, where, stopped: no })),
        warnings: wrong.map(({ say }) => say),
        lists: lines.length !== usable.length,
        words: lines.flatMap(({ own }) => own).filter((word) => word !== '|').length,
        features: {
            linked,
            details: usable.filter(detail).length,
            verdict: usable.some((line) => VERDICT.some((way) => says(line.own, way)) && (gives(line) || (lines[lines.indexOf(line) + 1] && gives(lines[lines.indexOf(line) + 1])))),
        },
    }
}

/** Turns what was found, plus any idea the learner says is there, into a mark. */
export function markAnswer(block, result, claimed = new Set()) {
    const has = result.points.map(({ ok }, index) => ok || claimed.has(index))
    const ideas = has.filter(Boolean).length
    const marks = block.marks || block.points.length
    if (!block.kind || block.kind === 'points') return { score: Math.min(marks, ideas), marks }

    const sides = new Set(block.points.filter((_, index) => has[index]).map(({ side }) => side).filter(Boolean))
    const { level, next } = levelOf(block, { ...result.features, ideas, sides: sides.size > 1 })
    const levels = levelNeeds(block.kind)
    const each = marks / levels
    return {
        level, levels, marks, next,
        range: level ? [Math.round(each * (level - 1)) + 1, Math.round(each * level)] : [0, 0],
    }
}

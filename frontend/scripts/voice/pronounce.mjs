// Spellings that make Kokoro's sound dictionary say single letters properly. On its own it reads
// the letter A as the word "a", so "A W S" came out as "uh W S".
const LETTER_A = 'eigh'
// Written as words, or the voice says "driver G's route" as "driver G S route", and "CVs" as "C V tick S".
const OWNERS = { B: 'Bee', C: 'Cee', D: 'Dee', F: 'Eff', G: 'Gee', H: 'Aitch', J: 'Jay', K: 'Kay', L: 'Ell', M: 'Em', N: 'En', P: 'Pee', Q: 'Cue', R: 'Ar', S: 'Ess', T: 'Tee', V: 'Vee', W: 'Double-you', X: 'Ex', Z: 'Zed' }
const WORD_A = /(?:^|[.!?:;,"“‘(]\s?)A (?=[a-z\d]|[A-Z][a-z])(?!(?:levels?|equals|squared|cubed|plus|minus|times|over|is|or|and|to|union|intersection|divided|inverse|transpose|dash|given)\b)/g

export function pronounce(text) {
    return text
        .replace(WORD_A, (match) => match.replace('A ', '\u0001 '))
        .replace(/ A (?=[A-Z][a-z]+)(?! ?[A-Z]\b)/g, ' \u0001 ')
        .replace(/\bA I\b(?! [A-Z]\b)/g, 'AI')
        .replace(/\b[A-Z](?: [A-Z]\b)+/g, (run) => run.replace(/ /g, '-').replace(/(?<=-)I\b/g, 'eye'))
        .replace(/\b([BCDFGHJ-NP-TV-Z])(?=['’]s\b)/g, (letter) => OWNERS[letter])
        .replace(/\bA\b(?!['’])/g, LETTER_A)
        .replace(/\bA(?=['’]s\b)/g, LETTER_A)
        .replace(/\u0001/g, 'A')
}

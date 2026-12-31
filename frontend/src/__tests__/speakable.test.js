import { describe, expect, it } from 'vitest'
import { lessonToSentences, splitSentences, toSpeakable } from '../lib/speech/speakable'

describe('toSpeakable', () => {
    it('reads money, percentages and fractions in words', () => {
        expect(toSpeakable('It costs £1,250.50 with 20% off.')).toBe('It costs 1,250 pounds and 50 pence with 20 percent off.')
        expect(toSpeakable('Half is 1/2 of the total')).toBe('Half is 1 over 2 of the total')
    })

    it('reads arithmetic symbols between numbers', () => {
        expect(toSpeakable('3 × 4 = 12')).toBe('3 times 4 equals 12')
        expect(toSpeakable('5 + 6')).toBe('5 plus 6')
        expect(toSpeakable('9 ÷ 3')).toBe('9 divided by 3')
        expect(toSpeakable('x² and y³')).toBe('x squared and y cubed')
    })

    it('reads A-Level notation the way a teacher would', () => {
        const spoken = {
            'dy/dx = 2x and d²y/dx² = 2': 'd y by d x equals 2x and d 2 y by d x squared equals 2',
            'P(A | B)': 'P(A given B)',
            '|x − 3| < 5': 'the size of x minus 3 is less than 5',
            'fg(x) means f(g(x))': 'f g of x means f of g of x',
            "f⁻¹(x), f'(x)": 'f inverse of x, f dash of x',
            '−1 ≤ x < 4': 'minus 1 is less than or equal to x, which is less than 4',
            'x = 3 ⇒ x² = 9': 'x equals 3 implies x squared equals 9',
            '9.8 m s⁻²': '9.8 metres per second squared',
            '⁵C₂': '5 C 2',
            'log₂ 8 and ln x': 'log base 2 of 8 and natural log of x',
            'sin²θ + cos²θ = 1': 'sine squared theta plus cos squared theta equals 1',
            'sec²4x and sin⁵x': 'sec squared 4x and sine to the power of 5 x',
            'He/she likes a sin tax': 'He or she likes a sin tax',
        }
        for (const [written, said] of Object.entries(spoken)) expect(toSpeakable(written)).toBe(said)
    })

    it('reads maths symbols in words', () => {
        const spoken = {
            'An angle of 50° at −4°C': 'An angle of 50 degrees at minus 4 degrees Celsius',
            'x² − 5x + 6 = 0': 'x squared minus 5x plus 6 equals 0',
            '√49 = 7 and π ≈ 3.14': 'the square root of 49 equals 7 and pi is about 3.14',
            '12 cm² or 8 m³': '12 square centimetres or 8 cubic metres',
            '10⁻³ and x⁴': '10 to the power of minus 3 and x to the power of 4',
            '2½ hours, 2–4 hours': '2 and a half hours, 2 to 4 hours',
            '5 > x and x < 7': '5 is greater than x and x is less than 7',
        }
        for (const [text, words] of Object.entries(spoken)) expect(toSpeakable(text)).toBe(words)
    })

    it('spells out acronyms but keeps words and special pronunciations', () => {
        expect(toSpeakable('GCSE and HMRC')).toBe('G C S E and H M R C')
        expect(toSpeakable('Apply through UCAS')).toBe('Apply through You-cass')
        expect(toSpeakable('Life in the UK')).toBe('Life in the U K')
    })

    it('says other lesson text the way a person would', () => {
        const spoken = {
            'Henry VIII, James I and World War II': 'Henry the eighth, James the first and World War two',
            'copper(II) sulfate': 'copper two sulfate',
            'C₂H₄ + H₂ → C₂H₆': 'C 2 H 4 plus H 2 makes C 2 H 6',
            'Mg²⁺ + 2e⁻ → Mg': 'M G two plus plus 2 electrons makes M G',
            'Type =SUM(D2:D4)': 'Type equals sum(D2 to D4)',
            'Do NOT reply': 'Do not reply',
            'Ring 0808 2000 247': 'Ring 0 8 0 8, 2 0 0 0, 2 4 7',
            'Email report@phishing.gov.uk': 'Email report at phishing dot gov dot U K',
            '£1.45, £0.99 and £3m': '1 pound and 45 pence, 99 pence and 3 million pounds',
            '£360 - £40 = £320': '360 pounds minus 40 pounds equals 320 pounds',
            'at 08:52, 10:05 and 18:00': "at 8 52, 10 oh 5 and 18 hundred hours",
            'in the ratio 12:18': 'in the ratio 12 to 18',
            '1.5 m/s and 1 kg': '1.5 metres per second and 1 kilogram',
            'a 25 kg bag': 'a 25 kilogram bag',
            'x ≤ 3, a >= b': 'x is less than or equal to 3, a is greater than or equal to b',
            'A PDF and two MPs': "a P D F and two M P's",
            'Add -ing to walk': 'Add ing to walk',
        }
        for (const [text, words] of Object.entries(spoken)) expect(toSpeakable(text)).toBe(words)
    })

    it('removes markdown, links, emoji and inline code markers', () => {
        expect(toSpeakable('**Bold** and `code` and [a link](https://example.com) 🎉')).toBe('Bold and code and a link')
        expect(toSpeakable('See https://example.com/page now')).toBe('See example dot com now')
    })

    it('returns an empty string for non-text input', () => {
        expect(toSpeakable(undefined)).toBe('')
        expect(toSpeakable(42)).toBe('')
    })
})

describe('splitSentences', () => {
    it('splits on sentence ends and keeps text without punctuation whole', () => {
        expect(splitSentences('One. Two! Three?')).toEqual(['One.', 'Two!', 'Three?'])
        expect(splitSentences('No stop')).toEqual(['No stop'])
        expect(splitSentences('')).toEqual([])
        expect(splitSentences('1. Open it. 2. Close it.')).toEqual(['1. Open it.', '2. Close it.'])
    })
})

describe('lessonToSentences', () => {
    const lesson = {
        title: 'Using email',
        summary: 'Send your first email',
        contentBlocks: [
            { type: 'heading', content: 'Getting started' },
            { type: 'paragraph', content: 'Open your inbox. Then click new.' },
            { type: 'list', items: ['Add a subject', 'Write a message'] },
            { type: 'callout', variant: 'tip', content: 'Check the address twice' },
            { type: 'callout', content: 'Emails are not private' },
            { type: 'code', content: 'print("hello")' },
            { type: 'interactive', widget: 'FractionLab' },
            { type: 'writing_activity', prompt: 'Write something' },
        ],
    }

    it('reads title, summary and text blocks in order, skipping code and activities', () => {
        expect(lessonToSentences(lesson)).toEqual([
            'Using email.',
            'Send your first email.',
            'Getting started.',
            'Open your inbox.',
            'Then click new.',
            'Add a subject.',
            'Write a message.',
            'Tip: Check the address twice.',
            'Key idea: Emails are not private.',
        ])
    })

    it('says help line numbers one digit at a time', () => {
        expect(toSpeakable('Call NHS 111 today.')).toMatch(/ 1 1 1 today/)
        expect(toSpeakable('Phone your doctor instead of 111.')).toMatch(/instead of 1 1 1\./)
        expect(toSpeakable('Call Samaritans on 116 123, free at any time.')).toMatch(/on 1 1 6, 1 2 3, free/)
        expect(toSpeakable('There were 90 chairs instead of 111 chairs.')).toMatch(/instead of 111 chairs/)
    })

    it('copes with missing content', () => {
        expect(lessonToSentences({})).toEqual([])
        expect(lessonToSentences(null)).toEqual([])
    })
})

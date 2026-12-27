import { describe, it } from 'mocha'
import { expect } from 'chai'
import { scoreQuestionAnswer, typedSpec } from '../src/lib/scoring.js'

const ask = (options, answer, prompt = 'Work it out.', extra = {}) => ({
    type: 'mcq', prompt, options: JSON.stringify(options), answer: JSON.stringify(answer), sourceMeta: '{"typed":{}}', ...extra,
})
const mark = (question, typed) => {
    const result = scoreQuestionAnswer({ question, userAnswer: `typed:${typed}` })
    return result.retry ? 'again' : result.isCorrect
}
const markAll = (question, typed) => typed.map((entry) => mark(question, entry))

describe('Typed answers', () => {
    it('accepts the right number however it is written', () => {
        const metres = ask(['50 m', '35 m', '60 m', '70 m'], 0)
        expect(markAll(metres, ['50', ' 50 ', '50.0', '50m', '50 M', '050'])).to.deep.equal(Array(6).fill(true))
        const money = ask(['£1,204.50', '£1,300.00', '£99.00', '£12.00'], 0)
        expect(markAll(money, ['1204.5', '1,204.50', '£1204.50', '£ 1,204.50'])).to.deep.equal(Array(4).fill(true))
        const solve = ask(['x = −3', 'x = 3', 'x = 5', 'x = −5'], 0)
        expect(markAll(solve, ['-3', '−3', 'x=-3', 'X = −3'])).to.deep.equal(Array(4).fill(true))
        expect(markAll(ask(['25 cm²', '20 cm²'], 0), ['25', '25cm²', '25 cm2', '25cm^2'])).to.deep.equal(Array(4).fill(true))
        expect(markAll(ask(['7 mm', '5 mm'], 1), ['5mm', '5 mm'])).to.deep.equal([true, true])
        expect(mark(ask(['15 minutes', '20 minutes'], 0), '15 minutes')).to.equal(true)
    })

    it('marks a wrong number wrong, even when it is the position of the right choice', () => {
        const question = ask(['8', '4', '6', '10'], 2)
        expect(markAll(question, ['2', '8', '-6', '60', '6.01'])).to.deep.equal(Array(5).fill(false))
        expect(mark(question, '6')).to.equal(true)
        // The same question still works when a choice is picked.
        expect(scoreQuestionAnswer({ question, userAnswer: '2' }).isCorrect).to.equal(true)
        expect(scoreQuestionAnswer({ question, userAnswer: '0' }).isCorrect).to.equal(false)
    })

    it('treats equal fractions, decimals and percentages as the same probability', () => {
        const chance = ask(['5/8', '2/5', '3/8', '1/20'], 2, 'What is the probability?')
        expect(markAll(chance, ['3/8', '6/16', '0.375', '.375', '37.5%'])).to.deep.equal(Array(5).fill(true))
        expect(markAll(chance, ['8/3', '0.3', '3'])).to.deep.equal([false, false, false])
        expect(markAll(ask(['1/3', '1/2'], 0), ['0.33', '0.3'])).to.deep.equal(['again', false])
        expect(markAll(ask(['33⅓ minutes', '30 minutes'], 0), ['33.3', '33', '33 1/3', '100/3'])).to.deep.equal(['again', false, true, true])
        expect(markAll(ask(['4⅓', '3'], 0), ['4 1/3', '13/3', '4⅓'])).to.deep.equal([true, true, true])
    })

    it('asks again when the form is not the one in the question', () => {
        const simplify = ask(['2/3', '3/4'], 0, 'Simplify 12/18. Give a fraction in its simplest form.')
        expect(markAll(simplify, ['12/18', '4/6', '2/3', '3/2'])).to.deep.equal(['again', 'again', true, false])
        expect(markAll(ask(['3/4', '1/4'], 0, 'Write 0.75 as a fraction.'), ['0.75', '3/4'])).to.deep.equal(['again', true])
        expect(markAll(ask(['0.375', '0.38'], 0, 'Write 3/8 as a decimal.'), ['3/8', '0.375'])).to.deep.equal(['again', true])
        expect(markAll(ask(['20%', '25%'], 0), ['0.2', '20', '20%'])).to.deep.equal(['again', true, true])
    })

    it('accepts any correct form of a decimal probability', () => {
        const chance = ask(['0.3', '0.4'], 0, 'What is the probability that it rains?')
        expect(markAll(chance, ['0.3', '3/10', '30%', '6/20', '30'])).to.deep.equal([true, true, true, true, false])
    })

    it('tells mixed numbers from improper fractions', () => {
        const improper = ask(['7/2', '5/2'], 0, 'Convert the mixed number 3½ to an improper fraction.')
        expect(markAll(improper, ['3 1/2', '3½', '3.5', '7/2'])).to.deep.equal(['again', 'again', 'again', true])
        const mixed = ask(['3½', '2½'], 0, 'Write 7/2 as a mixed number.')
        expect(markAll(mixed, ['7/2', '3.5', '3 1/2'])).to.deep.equal(['again', 'again', true])
    })

    it('expects money to the nearest penny', () => {
        const money = ask(['£93.96', '£91.67'], 0)
        expect(markAll(money, ['93.958', '93.96', '£93.96', '94'])).to.deep.equal(['again', true, true, false])
    })

    it('asks for rounding only when the question does', () => {
        const rounded = ask(['14.9 cm', '18.1 cm'], 1, 'Find PR, to 1 decimal place.')
        expect(markAll(rounded, ['18.1', '18.06', '18.1432', '18', '18.2'])).to.deep.equal([true, 'again', 'again', false, false])
        const exact = ask(['5', '6'], 0)
        expect(markAll(exact, ['5.2', '4.9'])).to.deep.equal([false, false])
        const hundreds = ask(['1200', '1300'], 0, 'Round to the nearest hundred.')
        expect(markAll(hundreds, ['1234', '1200', '1260'])).to.deep.equal(['again', true, false])
        expect(mark(ask(['2.25', '2.5'], 0), '2.3')).to.equal('again')
    })

    it('accepts a longer science answer when nobody said how to round', () => {
        const science = (options, answer, prompt, close = true) => ask(options, answer, prompt, { sourceMeta: JSON.stringify({ typed: { close } }) })
        const amps = science(['6.5 A', '0.65 A', '345 A', '1.5 A'], 0)
        expect(markAll(amps, ['6.5', '6.52', '6.5217', '6.50', '7', '6.4', '6.6', '0.65'])).to.deep.equal([true, true, true, true, 'again', false, false, false])
        expect(mark(ask(['6.5 A', '0.65 A'], 0), '6.52')).to.equal(false)
        expect(mark(science(['0.3 J', '3 J'], 0), '0.34')).to.equal(false)
        expect(mark(science(['1.45 m/s²', '9.8 m/s²'], 0), '1')).to.equal(false)
        const watts = ['About 130 W', 'About 14 W', 'About 2,600 W']
        expect(markAll(science(watts, 0, 'Q', 2), ['132.3', '130', '126', '140'])).to.deep.equal([true, true, false, false])
        expect(mark(science(watts, 0), '132.3')).to.equal(false)
        expect(mark(science(['2.1 g', '1.5 g'], 0, 'Find the mass, to 2 significant figures.'), '2.0768')).to.equal('again')
        expect(mark(science(['20.0 cm³', '40.0 cm³'], 0), '20')).to.equal(true)
    })

    it('does not count something that is not a number', () => {
        const question = ask(['50 m', '35 m'], 0)
        for (const typed of ['', '  ', 'fifty', '1/0', '5 cm', '50%', '5+5', '2,5', '1.2.3', '9'.repeat(40)]) expect(mark(question, typed), typed).to.equal('again')
    })

    it('never sends the answer with the words beside the box', () => {
        const spec = typedSpec(ask(['£5.00', '£6.00'], 1))
        expect([spec.before, spec.after]).to.deep.equal(['£', ''])
    })

    it('is off unless the question asks for it and its choices match', () => {
        expect(typedSpec(ask(['5', '6'], 0, 'Q', { sourceMeta: null }))).to.equal(null)
        expect(typedSpec(ask(['5 cm', '6 m'], 0))).to.equal(null)
        expect(typedSpec(ask(['6√3', '2√3', '√2'], 0))).to.equal(null)
        expect(mark(ask(['Red', 'Blue'], 0), '5')).to.equal('again')
    })

    it('marks short answers by value', () => {
        const short = { type: 'short_answer', prompt: 'Simplify 12/18.', options: null, answer: '"2/3"', sourceMeta: '{"typed":{}}' }
        expect(scoreQuestionAnswer({ question: short, userAnswer: '2 / 3' })).to.include({ isCorrect: true, correctAnswer: '2/3' })
        expect(scoreQuestionAnswer({ question: short, userAnswer: '4/6' }).retry).to.equal(true)
    })
})

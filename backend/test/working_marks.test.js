import { expect } from 'chai'
import { markWorking, readStep, workingSteps } from '../src/lib/workingMarks.js'

const explanation = 'Adult tickets raise 12 × £15 = £180. That leaves £300 − £180 = £120, and £120 ÷ £8 = 15 child tickets.'
const typed = { steps: ['12 × £15 = £180', '£300 − £180 = £120'] }
const steps = workingSteps({ typed }, explanation)
const prompt = 'A club sells 12 adult tickets at £15 and some child tickets at £8. It takes £300. How many child tickets?'
const mark = (working, isCorrect = false) => markWorking({ steps, working, isCorrect, prompt })
const got = (working) => mark(working).got

describe('marks for working', () => {
    it('gives one mark for each right step when the answer is wrong', () => {
        expect(mark('12 x 15 = 180\n300 - 180 = 120\n120 / 8 = 14')).to.include({ got: 2, outOf: 3, shown: true })
        expect(got('12 × £15 = £180')).to.equal(1)
        expect(got('12x15=180, 300-180=120')).to.equal(2)
        expect(got('300 - 12 x 15 = 120')).to.equal(2)
        expect(got('adult money = £180\nleft = £120')).to.equal(2)
    })

    it('gives every mark for a right answer, with or without working', () => {
        expect(mark('', true)).to.include({ got: 3, outOf: 3, shown: false })
    })

    it('gives nothing for numbers or words copied from the question', () => {
        expect(got('')).to.equal(0)
        expect(got(undefined)).to.equal(0)
        expect(got(prompt)).to.equal(0)
        expect(got('12, 15, 8, 300')).to.equal(0)
        expect(got('12 + 15 = 27')).to.equal(0)
    })

    it('does not count a sum copied from the question until it is worked out', () => {
        const only = [readStep('4.7² + 3.86 = 25.95')]
        const score = (working) => markWorking({ steps: only, working, isCorrect: false, prompt: 'Work out 4.7² + 3.86' }).got
        expect(score('4.7² + 3.86')).to.equal(0)
        expect(score('4.7^2 + 3.86 = 25.95')).to.equal(1)
    })

    it('takes one slip as one slip, and points it out', () => {
        const result = mark('12 x 15 = 170\n300 - 170 = 130')
        expect(result.got).to.equal(2)
        expect(result.slips).to.deep.equal([{ sum: '12 × 15', is: 180, not: 170 }])
        expect(mark('12 x 15 = 180').slips).to.deep.equal([])
    })

    it('does not call rounding, units or an equation a slip', () => {
        for (const working of ['100 / 3 = 33.3', '6x = 12', '24 mins = 24/60 = 0.4 h', '0.5 x 12 x 8 = 48 cm²', '1/4 = 25%', '4 1/2 x 20 = 90']) {
            expect(mark(working).slips, working).to.deep.equal([])
        }
    })

    it('reads powers, roots, pi, angles and fractions', () => {
        for (const show of ['√(8² + 6²) = 10', '2π × 4.5² = 127.2', '½ × 8 × 8 × sin 110° = 30.07', '4/12 + 9/12 = 13/12', '4½ × 20 = 90', '4,600 × 1.15 = 5290']) {
            expect(readStep(show), show).to.not.equal(null)
        }
        expect(readStep('12 × 15 = 170')).to.equal(null)
    })

    it('drops a step that is no longer in the explanation', () => {
        expect(workingSteps({ typed }, 'Adult tickets raise 12 × £15 = £180.')).to.have.length(1)
        expect(markWorking({ steps: [], working: '1 + 1', isCorrect: false })).to.equal(null)
    })

    it('copes with odd and very long working', () => {
        for (const working of ['((((', '= = =', '1/0 = 5', '^^^ √', 'x'.repeat(5000), '9^9^9^9', {}, ['12 x 15']]) expect(() => mark(working)).to.not.throw()
    })
})

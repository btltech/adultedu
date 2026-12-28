import { expect } from 'chai'
import { markMethod, methodOf } from '../src/lib/methodMarks.js'
import { markTyped, typedQuestion } from '../src/lib/typedAnswers.js'

const prompt = 'The curve C has equation y = x³ − 6x² + 5. Use calculus to find the x-coordinate of its minimum point.'
const explanation = 'Differentiate: dy/dx = 3x² − 12x. At a turning point 3x² − 12x = 0, so 3x(x − 4) = 0 and x = 0 or x = 4. Then d²y/dx² = 6x − 12, which is positive at x = 4.'
const method = { routes: [[
    { mark: 'M', why: 'Differentiate', show: 'dy/dx = 3x² − 12x', form: ['x²', 'x'] },
    { mark: 'A', why: 'Both terms right', show: 'dy/dx = 3x² − 12x' },
    { mark: 'M', why: 'Set the gradient to 0', show: '3x² − 12x = 0' },
    { mark: 'M', why: 'Use the second derivative', show: 'd²y/dx² = 6x − 12' },
]] }
const mark = (working, isCorrect = false) => markMethod({ method, working, isCorrect, prompt, answer: 'x = 4' })
const seen = (working) => mark(working).steps.map((step) => (step.seen ? 1 : 0)).join('')

describe('method marks', () => {
    it('gives nothing for the method when only the answer is right', () => {
        for (const working of ['', '4', 'x = 4', 'x=4', 'y = x^3 - 6x^2 + 5', prompt, 'the answer is 4', '4 = x']) {
            expect(mark(working, true).got, working).to.equal(1)
        }
    })

    it('gives a mark for each step that is shown, however it is written', () => {
        for (const working of [
            'dy/dx = 3x^2 - 12x\n3x^2 - 12x = 0\nd2y/dx2 = 6x-12\nx=4'.replace('d2y/dx2 = ', ''),
            "y' = 3x² − 12x = 0\n6x - 12",
            'dy/dx = 3x(x-4)\nso 3x(x-4) = 0\nsecond derivative 6(x - 2)',
        ]) expect(seen(working), working).to.equal('1111')
        expect(mark('dy/dx = 3x^2 - 12x', true).got).to.equal(3)
    })

    it('keeps the method mark after a slip, but not the accuracy mark', () => {
        expect(seen('dy/dx = 3x^2 - 6x')).to.equal('1000')
        expect(seen('dy/dx = 3x^2 - 12')).to.equal('0000')
    })

    it('marks the best route when there is more than one', () => {
        const two = { routes: [[{ why: 'a', show: '(x − 1)(x − 5) = 0' }], [{ why: 'b', show: '(x − 3)² = 4' }]] }
        const result = markMethod({ method: two, working: '(x-3)^2 = 4', isCorrect: true, prompt: 'Solve x² − 6x + 5 = 0.', answer: 'x = 1 or x = 5' })
        expect(result.got).to.equal(2)
        expect(result.steps[0].why).to.equal('b')
    })

    it('stops counting when the explanation has been rewritten', () => {
        expect(methodOf({ typed: { method } }, explanation)).to.equal(method)
        expect(methodOf({ typed: { method } }, 'Something else.')).to.equal(null)
        expect(methodOf({ typed: {} }, explanation)).to.equal(null)
    })

    it('reads the part before an integral as a step of its own', () => {
        const parts = { routes: [[{ mark: 'M', why: 'Use the formula', show: '2x sin x − ∫ 2 sin x dx', accept: ['2x sin x'] }]] }
        const got = (working) => markMethod({ method: parts, working, isCorrect: false, prompt: 'Find ∫ 2x cos x dx.', answer: '2x sin x + 2 cos x + c' }).got
        for (const working of ['2x sin x - ∫ 2 sin x dx', '= 2x sin(x) − ∫2 sin(x) dx']) expect(got(working), working).to.equal(1)
        expect(got('2x cos x - ∫ 2 cos x dx')).to.equal(0)
    })

    it('copes with odd and very long working', () => {
        for (const working of ['((((', '= = =', '|||', '∫∫ dx', 'x'.repeat(5000), '9^9^9^9!!', {}, ['x']]) expect(() => mark(working)).to.not.throw()
    })
})

describe('typed algebra', () => {
    const spec = (answerText) => typedQuestion({ type: 'mcq', options: ['a', 'b'], answerText, meta: { typed: { algebra: true } } })
    const check = (answer, typed) => markTyped(spec(answer), typed)

    it('accepts the same algebra written another way', () => {
        for (const [answer, typed] of [['y = 3x − 5', '-5+3x'], ['y = 3x − 5', 'y = 3x-5'], ['(3, −2)', '(3,-2)'], ['x²eˣ', 'x^2 e^x'], ['(x − 3)² + (y + 2)² = 25', 'x^2 + y^2 - 6x + 4y = 12'], ['−2 < x < 5', '-2<x<5'], ['2 ln 3', 'ln 9'], ['f⁻¹(x) = (x + 5)/3', '(5+x)/3']]) {
            expect(check(answer, typed).isCorrect, `${answer} ${typed}`).to.equal(true)
        }
    })

    it('does not accept different algebra', () => {
        for (const [answer, typed] of [['y = 3x − 5', '3x+5'], ['(3, −2)', '(-2,3)'], ['−2 < x < 5', '-2 < x'], ['−2 < x < 5', '-2 ≤ x ≤ 5'], ['2 ln 3', 'ln 6']]) {
            const result = check(answer, typed)
            expect(result.isCorrect || !!result.retry, `${answer} ${typed}`).to.equal(false)
        }
    })

    it('asks again when it cannot read the answer or the constant is missing', () => {
        expect(check('y = 3x − 5', 'dunno').retry).to.equal(true)
        expect(check('x³ + 2x + c', 'x^3 + 2x').retry).to.equal(true)
        expect(check('x³ + 2x + c', 'x^3 + 2x + C').isCorrect).to.equal(true)
    })
})

describe('a step worth the same as the answer', () => {
    const attempt = (show, answer, working, prompt = 'Work it out.') => markMethod({ method: { routes: [[{ why: 'a', show }]] }, working, isCorrect: true, prompt, answer }).got
    it('is only seen in its own layout', () => {
        for (const [show, answer, good] of [
            ['2(x² + 1) − 3', '2x² − 1', '2(x^2 + 1) - 3'],
            ['√(6² + 3²) = √45', '3√5', '√(6^2+3^2)'],
            ['y − 5 = −2(x − 2)', 'y = −2x + 9', 'y - 5 = -2(x-2)'],
            ['(1 − 7)/(5 − (−3)) = −6/8', '−3/4', '(1-7)/(5--3)'],
        ]) {
            expect(attempt(show, answer, good), good).to.equal(2)
            for (const only of [answer, `x = ${answer}`, `the answer is ${answer}`]) expect(attempt(show, answer, only), only).to.equal(1)
        }
    })
    it('is seen inside a longer line, but not when the answer is only dressed up', () => {
        const route = (...shows) => ({ routes: [shows.map((show) => ({ mark: 'M', why: 'a step', show }))] })
        const got = (method, prompt, answer, working) => markMethod({ method, working, isCorrect: true, prompt, answer }).got
        const parts = ['Find ∫ x e^(3x) dx.', '(1/3)x e^(3x) − (1/9)e^(3x) + c']
        for (const working of ['x e^(3x)/3 - ∫ e^(3x)/3 dx', '(x/3)e^(3x) - (1/3)∫ e^(3x) dx', 'v = 1/3 e^(3x)']) expect(got(route('(1/3)e^(3x)'), ...parts, working), working).to.equal(2)
        expect(got(route('(1/3)e^(3x)'), ...parts, '= x e^(3x)/3 - e^(3x)/9 + c')).to.equal(1)

        const series = ['Expand (1 − x)⁻³ up to the term in x².', '1 + 3x + 6x²']
        expect(got(route('(−3)(−x)', '(−3)(−4)/2 × (−x)²'), ...series, '1 + (-3)(-x) + (-3)(-4)/2! (-x)^2')).to.equal(3)
        expect(got(route('(−3)(−x)', '(−3)(−4)/2 × (−x)²'), ...series, '1 + 3x + 6x^2')).to.equal(1)

        const chance = ['Two counters are taken from 6 green and 4 yellow.', '1/3']
        for (const working of ['6/10 x 5/9', '6/10 * 5/9 = 30/90']) expect(got(route('6/10 × 5/9'), ...chance, working), working).to.equal(2)
        const sum = ['Find the 25th term.', '153']
        for (const working of ['153', '1 x 153', '153 + 0', '= 1 x 153 + 0']) expect(got(route('9 + 24 × 6'), ...sum, working), working).to.equal(1)
    })

    it('counts either side of a line that is always true', () => {
        for (const working of ['4(4x-1)-1', '16x - 5', 'ff(x) = 16x - 5']) expect(attempt('4(4x − 1) − 1 = 16x − 5', 'x = 2', working), working).to.equal(2)
    })
})

describe('one piece of evidence, one mark', () => {
    const marks = (method, working, extra = {}) => markMethod({ method, working, isCorrect: false, prompt: 'Find the answer.', answer: 'x = 99', ...extra }).steps.map((step) => (step.seen ? 1 : 0)).join('')
    const expand = { routes: [[
        { mark: 'M', why: 'Multiply out', show: '9x² + 12x + 4 − 5' },
        { mark: 'A', why: 'Collect terms', show: '9x² + 12x − 1' },
    ]] }

    it('does not count one expansion as two steps', () => {
        expect(marks(expand, '9x^2 + 12x + 4 - 5')).to.equal('10')
        expect(marks(expand, '9x² + 6x + 6x + 4 − 5')).to.equal('10')
        expect(marks(expand, '9x^2 + 12x + 4 - 5\n9x^2 + 12x - 1')).to.equal('11')
    })
    it('gives nothing for an expression that has nothing to do with the question', () => {
        const proof = { routes: [[
            { mark: 'M', why: 'Square', show: '4n² + 4n + 1' },
            { mark: 'M', why: 'Take out 4', show: '4(n² + n) + 1' },
        ]] }
        for (const working of ['n² + 5n + 7', '4n', 'n² + n', '4 + 1', 'x² + 4x + 1']) expect(marks(proof, working), working).to.equal('00')
    })
    it('does not take clearing a fraction for collecting terms', () => {
        const inverse = { routes: [[
            { mark: 'M', why: 'Clear the fraction', show: 'y(x − 2) = x + 5', accept: ['x(y − 2) = y + 5'] },
            { mark: 'M', why: 'Collect the terms', show: 'xy − x = 2y + 5', accept: ['xy − y = 2x + 5', 'x(y − 1) = 2y + 5', 'y(x − 1) = 2x + 5'] },
        ]] }
        expect(marks(inverse, 'y(x − 2) = x + 5')).to.equal('10')
        expect(marks(inverse, 'y(x − 2) = x + 5\nxy − x = 2y + 5')).to.equal('11')
        expect(marks(inverse, 'y(x − 2) = x + 5\nx(y − 1) = 2y + 5')).to.equal('11')
        expect(marks(inverse, 'x(y − 2) = y + 5\ny(x − 1) = 2x + 5')).to.equal('11')
    })
    it('still accepts a shorter method that is right', () => {
        // Going straight to the tidy line shows that the brackets were multiplied out.
        expect(marks(expand, '9x² + 12x − 1')).to.equal('11')
    })
})

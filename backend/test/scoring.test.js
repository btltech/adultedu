import { describe, it } from 'mocha'
import { expect } from 'chai'
import { isCorrectOptionText, scoreQuestionAnswer } from '../src/lib/scoring.js'

describe('Option text comparison', () => {
    const options = ['I went to London Yesterday.', 'I went to London yesterday.', 'i went to london yesterday.']
    const correctAnswer = options[1]

    it('tells apart options that differ only in capital letters', () => {
        expect(options.map((userAnswer) => isCorrectOptionText({ options, correctAnswer, userAnswer })))
            .to.deep.equal([false, true, false])
    })

    it('ignores case and outer spaces when the text is not one of the options', () => {
        expect(isCorrectOptionText({ options: ['Paris', 'Rome'], correctAnswer: 'Paris', userAnswer: ' paris ' })).to.equal(true)
        expect(isCorrectOptionText({ options: [], correctAnswer: 'Paris', userAnswer: 'PARIS' })).to.equal(true)
        expect(isCorrectOptionText({ options: ['Paris', 'Rome'], correctAnswer: 'Paris', userAnswer: 'rome' })).to.equal(false)
    })

    it('compares numeric options as text', () => {
        expect(isCorrectOptionText({ options: ['5', '10'], correctAnswer: '10', userAnswer: '10' })).to.equal(true)
        expect(isCorrectOptionText({ options: [5, 10], correctAnswer: 10, userAnswer: 5 })).to.equal(false)
    })
})

describe('Interactive scoring', () => {
    it('scores ordering questions (index-based correct answer)', () => {
        const question = {
            type: 'ordering',
            options: JSON.stringify(['Subtract 5', '3x = 15', 'Divide by 3', 'x = 5']),
            answer: JSON.stringify([0, 1, 2, 3]),
        }

        const ok = scoreQuestionAnswer({
            question,
            userAnswer: ['Subtract 5', '3x = 15', 'Divide by 3', 'x = 5'],
        })
        expect(ok.ok).to.equal(true)
        expect(ok.isCorrect).to.equal(true)

        const wrong = scoreQuestionAnswer({
            question,
            userAnswer: ['3x = 15', 'Subtract 5', 'Divide by 3', 'x = 5'],
        })
        expect(wrong.ok).to.equal(true)
        expect(wrong.isCorrect).to.equal(false)
        expect(wrong.correctAnswer).to.deep.equal(['Subtract 5', '3x = 15', 'Divide by 3', 'x = 5'])
    })

    it('scores slider questions with tolerance', () => {
        const question = {
            type: 'slider',
            options: JSON.stringify([0, 10, 0.1, '']),
            answer: JSON.stringify(6.6),
            sourceMeta: JSON.stringify({ slider: { tolerance: 0.2 } }),
        }

        const within = scoreQuestionAnswer({ question, userAnswer: '6.5' })
        expect(within.ok).to.equal(true)
        expect(within.isCorrect).to.equal(true)
        expect(within.correctAnswer).to.equal(6.6)

        const outside = scoreQuestionAnswer({ question, userAnswer: '6.2' })
        expect(outside.ok).to.equal(true)
        expect(outside.isCorrect).to.equal(false)
    })

    it('scores image label questions from JSON mapping', () => {
        const question = {
            type: 'image_label',
            options: JSON.stringify(['A', 'B']),
            answer: JSON.stringify({ t1: 'A', t2: 'B' }),
            assets: JSON.stringify({ answer: { t1: 'A', t2: 'B' } }),
        }

        const res = scoreQuestionAnswer({
            question,
            userAnswer: JSON.stringify({ t1: 'A', t2: 'B' }),
        })

        expect(res.ok).to.equal(true)
        expect(res.isCorrect).to.equal(true)
    })

    it('gives the mark for all the right answers and nothing else', () => {
        const question = { type: 'multi_select', options: JSON.stringify(['A', 'B', 'C', 'D']), answer: '[0,2]' }
        const right = (userAnswer) => scoreQuestionAnswer({ question, userAnswer }).isCorrect
        expect(right('0,2')).to.equal(true)
        expect(right('2,0')).to.equal(true)
        for (const wrong of ['0', '0,1', '0,1,2', '0,1,2,3', '', '1,3', 'A,C']) expect(right(wrong), wrong).to.equal(false)
        expect(scoreQuestionAnswer({ question, userAnswer: '' }).correctAnswer).to.deep.equal(['A', 'C'])
        for (const answer of ['[0]', '[0,4]', '[1,1]', '0']) {
            expect(scoreQuestionAnswer({ question: { ...question, answer }, userAnswer: '0' }).ok, answer).to.equal(false)
        }
    })

    it('scores multi_step MCQ-style questions', () => {
        const question = {
            type: 'multi_step',
            options: JSON.stringify(['Option A', 'Option B']),
            answer: JSON.stringify(1),
        }

        const res = scoreQuestionAnswer({ question, userAnswer: 'Option B' })
        expect(res.ok).to.equal(true)
        expect(res.isCorrect).to.equal(true)
    })
})


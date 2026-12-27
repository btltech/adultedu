import { expect } from 'chai'
import { questionCreateSchema } from '../src/middleware/validate.js'

describe('questions with more than one answer', () => {
    const check = (answer, options = ['A', 'B', 'C', 'D']) => questionCreateSchema.safeParse({
        topicId: '7cb6de43-bea5-4f0e-9400-406dba941c30', ukLevelId: '607e46c3-f2cf-48f1-b54d-9e18369d6b80',
        type: 'multi_select', prompt: 'Which TWO of these are right?', options, answer, explanation: 'Because.', difficulty: 3,
    })

    it('takes the positions of two or more right answers', () => {
        expect(check([0, 2]).success, JSON.stringify(check([0, 2]).error?.issues)).to.equal(true)
        for (const answer of [[0], [], [0, 0], [0, 4], [0, 1, 2, 3], 'A', ['A', 'B']]) expect(check(answer).success, JSON.stringify(answer)).to.equal(false)
        expect(check([0, 1], []).success).to.equal(false)
    })
})

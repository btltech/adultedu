// Questions with more than one right answer. The choice is kept as positions
// in order, such as "0,2", so it can be saved and sent like any other answer.

export const takesSeveral = (question) => question?.type === 'multi_select'

export const pickCount = (question) => question?.pick || 2

export function chosenOnes(value) {
    return String(value ?? '').split(',').filter((part) => /^\d+$/.test(part)).map(Number)
}

/** The new choice, or the same one when enough are already chosen. */
export function toggleOne(question, value, index) {
    const chosen = chosenOnes(value)
    if (chosen.includes(index)) return chosen.filter((one) => one !== index).join(',')
    if (chosen.length >= pickCount(question)) return chosen.join(',')
    return [...chosen, index].sort((left, right) => left - right).join(',')
}

/** Whether a question has a full answer, for any kind of question. */
export function isAnswered(question, value) {
    if (value === undefined || value === null || value === '') return false
    return !takesSeveral(question) || chosenOnes(value).length === pickCount(question)
}

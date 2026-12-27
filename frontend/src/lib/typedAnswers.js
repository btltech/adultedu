/** Sent in front of a typed answer, because a bare "2" means the third choice. */
export const TYPED_PREFIX = 'typed:'

export const isTypedAnswer = (answer) => typeof answer === 'string' && answer.startsWith(TYPED_PREFIX)

/** What was typed, without the prefix. Empty when nothing was. */
export const typedText = (answer) => (isTypedAnswer(answer) ? answer.slice(TYPED_PREFIX.length) : '')

const NUMBER_CHARACTERS = /[\d\s.,/%=^²³⁄¼½¾⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞−–—-]/g

/**
 * Says when the text cannot be read as a number, without saying anything about
 * whether it is right. The words printed beside the box may be typed as well.
 */
export function typedProblem({ before, after }, text) {
    const printed = `${before}${after}`.toLowerCase()
    const strange = [...text.toLowerCase().replace(NUMBER_CHARACTERS, '')].some((letter) => !printed.includes(letter))
    if (!strange) return ''
    const unit = [before, after].filter(Boolean).join(' ')
    return unit ? `Type only a number. “${unit}” is already there for you.` : 'Type only a number, such as 12, 2.5, −3 or 3/4.'
}

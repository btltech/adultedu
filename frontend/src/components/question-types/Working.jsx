import { useRef } from 'react'
import { CheckCircle2, Circle } from 'lucide-react'
import { addAtCursor } from '../../lib/addAtCursor'
import SymbolKeys from './SymbolKeys'

const ALGEBRA_KEYS = [['^', 'Type a power sign'], ['√', 'Type a square root'], ['(', 'Type an opening bracket'], [')', 'Type a closing bracket'], ['=', 'Type an equals sign'], ['∫', 'Type an integral sign'], ['π', 'Type pi'], ['θ', 'Type theta']]

/** Room for the steps of a question that has marks for them. */
export function WorkingBox({ question, value, onChange, disabled }) {
    const id = `working-${question.id}`
    const box = useRef(null)
    const { marks, method } = question.typed
    const forSteps = marks - 1

    return (
        <div className="mb-5">
            <label htmlFor={id} className="mb-1 block text-sm font-semibold text-dark-100">Your working</label>
            {!disabled && (
                <p id={`${id}-help`} className="mb-2 text-sm leading-6 text-dark-300">
                    This question has {marks} marks: 1 for the answer and {forSteps} for your {method ? 'method' : 'working'}.
                    {method
                        ? ' Put each step on a new line, like dy/dx = 3x^2 - 4. For an integral, end with dx.'
                        : ' Right steps earn marks even if your final answer is wrong. Put each step on a new line, like 12 x 5 = 60.'}
                </p>
            )}
            <textarea
                ref={box}
                id={id}
                rows={method ? 5 : 3}
                maxLength={2000}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck="false"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                disabled={disabled}
                aria-describedby={disabled ? undefined : `${id}-help`}
                className="block w-full rounded-2xl border border-dark-600 bg-dark-800 px-4 py-3 text-lg leading-7 text-dark-50"
            />
            {method && !disabled && <SymbolKeys keys={ALGEBRA_KEYS} onKey={(key) => addAtCursor(box.current, value, key, onChange)} />}
        </div>
    )
}

function introduction({ got, outOf, shown, method }, isCorrect) {
    if (got === outOf) return method ? 'Your answer is right and your method is all there.' : 'Your answer is right, and your working shows how you got it.'
    if (isCorrect) {
        const start = shown ? 'Your answer is right. Some of the method is not in your working.' : 'Your answer is right, which is 1 mark. The others are for showing how you got it.'
        return method
            ? `${start} Exam questions that say “show that” or “fully justify” need every step.`
            : `${start} A real exam often gives full marks for a right answer, but if you make a slip, only your working can earn marks.`
    }
    return shown ? 'There is 1 mark for each of these steps and 1 for the final answer.' : 'You could have earned marks by showing these steps, even with a wrong final answer.'
}

/** The marks for a typed question, step by step. */
export function WorkingMarks({ marks, isCorrect }) {
    const { got, outOf, steps, slips, shown, method } = marks
    const isFull = got === outOf

    return (
        <section aria-label="Your marks" className="mt-4 rounded-2xl border border-dark-600 bg-dark-800/60 p-4">
            <p className="text-lg font-semibold text-dark-50">{got} out of {outOf} marks</p>
            <p className="mt-1 text-sm leading-6 text-dark-300">{introduction(marks, isCorrect)}</p>
            {(!isFull || method) && (
                <>
                    <ul className="mt-3 space-y-2">
                        {steps.map(({ show, seen, why, mark }) => (
                            <li key={`${why}${show}`} className="flex items-start gap-2 text-base text-dark-100">
                                {seen
                                    ? <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-accent-400" aria-hidden="true" />
                                    : <Circle className="mt-1 h-4 w-4 shrink-0 text-dark-400" aria-hidden="true" />}
                                <span className="min-w-0 break-words">
                                    {why && <span className="block text-sm text-dark-300">{why} ({mark === 'A' ? 'accuracy' : 'method'})</span>}
                                    {show} <span className="text-sm text-dark-300">({seen ? '1 mark' : 'not in your working'})</span>
                                </span>
                            </li>
                        ))}
                    </ul>
                    {slips.map(({ sum, is, not }) => (
                        <p key={`${sum}${not}`} className="mt-3 text-sm leading-6 text-dark-100">Check this one: {sum} is {is}, not {not}.</p>
                    ))}
                    {shown && !isFull && <p className="mt-3 text-sm leading-6 text-dark-300">This is a guide. {method ? 'It looks for algebra, so it cannot read sentences or diagrams. ' : ''}If you used a different right method, an examiner would give marks for that too.</p>}
                </>
            )}
        </section>
    )
}

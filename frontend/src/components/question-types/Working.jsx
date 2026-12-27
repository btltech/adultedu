import { CheckCircle2, Circle } from 'lucide-react'

/** Room for the steps of a question that has marks for them. */
export function WorkingBox({ question, value, onChange, disabled }) {
    const id = `working-${question.id}`

    return (
        <div className="mb-5">
            <label htmlFor={id} className="mb-1 block text-sm font-semibold text-dark-100">
                {disabled ? 'Your working' : 'Your working (optional)'}
            </label>
            {!disabled && (
                <p id={`${id}-help`} className="mb-2 text-sm leading-6 text-dark-300">
                    This question has {question.typed.marks} marks. Right steps earn marks even if your final answer is wrong. Put each step on a new line, like 12 x 5 = 60.
                </p>
            )}
            <textarea
                id={id}
                rows={3}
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
        </div>
    )
}

/** The marks for a typed question, step by step. */
export function WorkingMarks({ marks, isCorrect }) {
    const { got, outOf, steps, slips, shown } = marks

    return (
        <section aria-label="Your marks" className="mt-4 rounded-2xl border border-dark-600 bg-dark-800/60 p-4">
            <p className="text-lg font-semibold text-dark-50">{got} out of {outOf} marks</p>
            {isCorrect ? (
                <p className="mt-1 text-sm leading-6 text-dark-300">
                    A right answer earns every mark here. {shown ? 'Keep showing your steps in the real exam too.' : 'In the real exam, show your steps too, in case you make a slip.'}
                </p>
            ) : (
                <>
                    <p className="mt-1 text-sm leading-6 text-dark-300">
                        {shown ? 'There is 1 mark for each of these steps and 1 for the final answer.' : 'You could have earned marks by showing these steps, even with a wrong final answer.'}
                    </p>
                    <ul className="mt-3 space-y-2">
                        {steps.map(({ show, seen }) => (
                            <li key={show} className="flex items-start gap-2 text-base text-dark-100">
                                {seen
                                    ? <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-accent-400" aria-hidden="true" />
                                    : <Circle className="mt-1 h-4 w-4 shrink-0 text-dark-400" aria-hidden="true" />}
                                <span className="min-w-0 break-words">{show} <span className="text-sm text-dark-300">({seen ? '1 mark' : 'not in your working'})</span></span>
                            </li>
                        ))}
                    </ul>
                    {slips.map(({ sum, is, not }) => (
                        <p key={`${sum}${not}`} className="mt-3 text-sm leading-6 text-dark-100">Check this one: {sum} is {is}, not {not}.</p>
                    ))}
                    {shown && <p className="mt-3 text-sm leading-6 text-dark-300">This is a guide. If you used a different right method, an examiner would give marks for that too.</p>}
                </>
            )}
        </section>
    )
}

import { CheckCircle2, CircleAlert } from 'lucide-react'

const OUTPUT = 'mt-1 overflow-x-auto whitespace-pre rounded-xl border border-dark-700 bg-dark-950/80 px-3 py-2 font-mono text-sm leading-5 text-dark-200'

function Compare({ label, text }) {
    return (
        <div className="mt-2 min-w-0">
            <p className="text-sm text-dark-300">{label}</p>
            <pre className={OUTPUT} tabIndex={0} aria-label={label}>{text || '(nothing)'}</pre>
        </div>
    )
}

function Reason({ check, result }) {
    if (result.why === 'asks') return <p className="mt-1 text-sm leading-6 text-dark-200">Your program asked for more answers than this task gives it. Count your uses of input().</p>
    if (result.why === 'too-much') return <p className="mt-1 text-sm leading-6 text-dark-200">Your program printed too much. Look for a loop that never ends.</p>
    if (result.why === 'error') return <Compare label="Python stopped with this message:" text={result.got} />
    if (check.uses) return <p className="mt-1 text-sm leading-6 text-dark-200">{check.help || 'This part of the task is not in your code yet.'}</p>
    if (check.expr) {
        return (
            <>
                <Compare label={`${check.expr} should give:`} text={check.value} />
                <Compare label="Yours gives:" text={result.got} />
                {result.got === 'None' && <p className="mt-2 text-sm leading-6 text-dark-200">None usually means the function has no return line.</p>}
            </>
        )
    }
    if (check.prints) {
        return (
            <>
                <Compare label="It should print:" text={check.prints} />
                <Compare label="Yours prints:" text={result.got} />
                {result.close && <p className="mt-2 text-sm leading-6 text-dark-200">Very close. Only the spaces, line breaks or capital letters are different.</p>}
            </>
        )
    }
    return (
        <>
            <Compare label="This should be in what it prints:" text={(result.missing || check.shows || []).join('\n')} />
            <Compare label="Yours prints:" text={result.got} />
        </>
    )
}

/** What passed and what did not. Only the first problem is opened up, so there is one thing to fix at a time. */
export default function ExerciseResults({ checks, results }) {
    const passed = results.filter((one) => one.ok).length
    const all = passed === results.length
    const first = results.findIndex((one) => !one.ok)

    return (
        <section role="status" aria-label="Results of the check" className={`mt-4 rounded-2xl border p-4 ${all ? 'border-accent-500/40 bg-accent-500/10' : 'border-amber-500/40 bg-amber-500/10'}`}>
            <p className="font-semibold text-dark-50">{all ? 'Your code does what the task asks. Well done.' : `${passed} of ${results.length} checks passed.`}</p>
            <ul className="mt-3 space-y-3">
                {results.map((result, index) => (
                    <li key={index} className="flex items-start gap-2 text-dark-100">
                        {result.ok
                            ? <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-accent-400" aria-hidden="true" />
                            : <CircleAlert className="mt-1 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />}
                        <div className="min-w-0 flex-1">
                            <p className="leading-6"><span className="sr-only">{result.ok ? 'Passed: ' : 'Not yet: '}</span>{checks[index].say}</p>
                            {index === first && <Reason check={checks[index]} result={result} />}
                        </div>
                    </li>
                ))}
            </ul>
        </section>
    )
}

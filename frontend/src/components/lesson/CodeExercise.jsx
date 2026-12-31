import { useState } from 'react'
import { Code2, Lightbulb } from 'lucide-react'
import Program from './Program'
import { languageOf } from '../../lib/languages'

/** A coding task: the learner writes the code, and it is checked in their own browser. */
export default function CodeExercise({ block }) {
    const [hints, setHints] = useState(0)
    const [showAnswer, setShowAnswer] = useState(false)
    const [passed, setPassed] = useState(false)
    const all = Array.isArray(block.hints) ? block.hints : []
    const checks = Array.isArray(block.checks) ? block.checks : []
    const language = languageOf(block.language)

    return (
        <section aria-label={block.title} className="mb-8 rounded-[1.5rem] border border-accent-500/30 bg-accent-500/5 p-5 sm:p-6">
            <div className="mb-3 flex items-start gap-3">
                <Code2 className="mt-1 h-5 w-5 shrink-0 text-accent-300" aria-hidden="true" />
                <div>
                    <p className="text-sm font-semibold text-accent-300">Exercise: write the code</p>
                    <h3 className="text-lg font-semibold text-dark-50">{block.title}</h3>
                </div>
            </div>
            <p className="mb-4 whitespace-pre-line leading-7 text-dark-200">{block.prompt}</p>
            {block.example && (
                <div className="mb-4">
                    <p className="text-sm text-dark-300">{block.exampleLabel || 'It should print:'}</p>
                    <pre tabIndex={0} className="mt-1 overflow-x-auto rounded-xl border border-dark-700 bg-dark-950/80 px-4 py-3 font-mono text-sm leading-6 text-dark-200">{block.example}</pre>
                </div>
            )}

            {language.canRun() && checks.length > 0
                ? <Program code={block.starter || ''} language={block.language} checks={checks} onPass={() => setPassed(true)} />
                : <p className="mb-4 text-sm leading-6 text-dark-300">This browser cannot run {language.name}. You can write the program on your own computer, then compare it with the example answer.</p>}

            {all.slice(0, hints).map((hint, index) => (
                <p key={hint} className="mb-3 flex items-start gap-2 leading-7 text-dark-200">
                    <Lightbulb className="mt-1.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                    <span><span className="font-semibold text-dark-50">Hint {index + 1}:</span> {hint}</span>
                </p>
            ))}
            <div className="flex flex-wrap gap-2">
                {hints < all.length && <button type="button" className="btn-secondary min-h-11 px-4 py-2 text-sm" onClick={() => setHints(hints + 1)}>{hints ? 'Another hint' : 'Give me a hint'}</button>}
                {block.solution && <button type="button" aria-expanded={showAnswer} className="btn-secondary min-h-11 px-4 py-2 text-sm" onClick={() => setShowAnswer(!showAnswer)}>{showAnswer ? 'Hide the answer' : passed ? 'Compare with our answer' : 'Show an answer'}</button>}
            </div>
            {showAnswer && (
                <div className="mt-4">
                    <p className="text-sm leading-6 text-dark-300">One way to do it. Yours can be different and still be right.</p>
                    <pre tabIndex={0} className="mt-1 overflow-x-auto rounded-xl border border-dark-700 bg-dark-950/80 px-4 py-3 text-sm leading-6 text-dark-200"><code>{block.solution}</code></pre>
                </div>
            )}
        </section>
    )
}

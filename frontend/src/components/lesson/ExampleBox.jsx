import { hangOf, isTable } from '../../lib/exampleLines'

/** A worked example. On a phone the lines wrap, except in a table, which says that it scrolls. */
export default function ExampleBox({ content = '' }) {
    const table = isTable(content)
    const wide = table && content.split('\n').some((line) => line.length > 40)
    return (
        <div className="mb-6">
            <pre tabIndex={0} className="overflow-x-auto rounded-2xl border border-dark-800 bg-dark-950/95 p-4 text-[13px] leading-6 text-dark-200 sm:p-5 sm:text-sm">
                <code>
                    {table ? content : content.split('\n').map((line, index, lines) => (
                        <span key={index} className="example-line" style={{ '--hang': `${hangOf(line)}ch` }}>{index < lines.length - 1 ? `${line}\n` : line}</span>
                    ))}
                </code>
            </pre>
            {wide && <p className="mt-2 text-sm text-dark-400 sm:hidden">Swipe the table sideways to see all of it.</p>}
        </div>
    )
}

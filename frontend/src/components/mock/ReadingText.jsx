/** The text or texts for a reading question. Plain text, with `## ` for sub-headings and `- ` for lists. */
function Body({ body }) {
    return body.split(/\n\s*\n/).map((part, index) => {
        const lines = part.split('\n')
        const nodes = []
        let list = []
        const flush = () => {
            if (list.length) nodes.push(<ul key={`l${nodes.length}`} className="list-disc space-y-1 pl-5">{list.map((item) => <li key={item}>{item}</li>)}</ul>)
            list = []
        }
        for (const line of lines) {
            if (line.startsWith('- ')) {
                list.push(line.slice(2))
                continue
            }
            flush()
            if (line.startsWith('## ')) nodes.push(<h4 key={`h${nodes.length}`} className="font-semibold text-dark-50">{line.slice(3)}</h4>)
            else if (line.trim()) nodes.push(<p key={`p${nodes.length}`}>{line}</p>)
        }
        flush()
        return <div key={index} className="space-y-2">{nodes}</div>
    })
}

export default function ReadingText({ texts }) {
    return (
        <div className="space-y-5">
            {texts.map((text) => (
                <article key={text.n} aria-label={`Text ${text.n}: ${text.title}`} className="progress-panel">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-300">Text {text.n}{text.kind ? `: ${text.kind}` : ''}</p>
                    <h3 className="mt-2 text-lg font-semibold text-dark-50">{text.title}</h3>
                    <div className="mt-4 space-y-4 break-words leading-8 text-dark-200"><Body body={text.body} /></div>
                    {text.source && <p className="mt-5 text-sm text-dark-400">{text.source}</p>}
                </article>
            ))}
        </div>
    )
}

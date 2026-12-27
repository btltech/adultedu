/** Symbols that are hard to find on a phone's keyboard. */
export default function SymbolKeys({ keys, onKey }) {
    return (
        <div className="mt-2 flex flex-wrap gap-2">
            {keys.map(([key, label]) => (
                <button key={key} type="button" onClick={() => onKey(key)} aria-label={label} className="flex h-11 min-w-11 items-center justify-center rounded-xl border border-dark-600 bg-dark-800 px-3 text-lg text-dark-100 hover:border-dark-500">
                    {key}
                </button>
            ))}
        </div>
    )
}

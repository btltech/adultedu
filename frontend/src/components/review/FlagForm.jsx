export default function FlagForm({ note, setNote, busy, onSend }) {
    return (
        <form className="mt-7 border-t border-dark-700 pt-5" onSubmit={(event) => { event.preventDefault(); onSend() }}>
            <label htmlFor="flag-note" className="text-sm font-semibold text-dark-300">What is wrong?</label>
            <textarea id="flag-note" rows={3} className="input mt-2" required minLength={5} maxLength={1000} autoFocus value={note} onChange={(event) => setNote(event.target.value)} />
            <div className="mt-4 flex flex-wrap gap-3">
                <button type="submit" disabled={busy} className="btn-primary">Send to the admin</button>
                <button type="button" onClick={() => setNote(null)} className="btn-secondary">Cancel</button>
            </div>
        </form>
    )
}

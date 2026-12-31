import { Mic, Square, Trash2 } from 'lucide-react'
import SaidWords from './SaidWords'

/** Record, stop, play back, see the words and delete, for useRecorder. */
export default function RecorderControls({ recorder, label = 'Record practice', onRemove }) {
    const { status, url, recording, error, start, stop, remove } = recorder
    return (
        <>
            <div className="flex flex-wrap gap-3">
                {status === 'recording' ? (
                    <button type="button" className="btn-secondary min-h-11" onClick={stop}><Square className="mr-2 h-4 w-4" aria-hidden="true" />Stop recording</button>
                ) : (
                    <button type="button" className="btn-primary min-h-11" disabled={status === 'asking'} onClick={start}><Mic className="mr-2 h-4 w-4" aria-hidden="true" />{status === 'asking' ? 'Waiting for your microphone…' : label}</button>
                )}
            </div>
            {error && <p className="mt-3 text-sm leading-6 text-amber-300" role="status">{error}</p>}
            {url && (
                <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-dark-700 bg-dark-950/70 p-3">
                    <audio className="w-full min-w-0 sm:w-auto sm:flex-1" controls src={url} aria-label="Your recording">Your browser cannot play this recording.</audio>
                    <button type="button" className="btn-secondary min-h-11 px-3 py-2 text-sm" onClick={() => { remove(); onRemove?.() }}><Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />Delete</button>
                </div>
            )}
            {recording && status === 'idle' && <SaidWords key={url} recording={recording} />}
        </>
    )
}

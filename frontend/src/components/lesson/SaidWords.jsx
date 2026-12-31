import { useEffect, useRef, useState } from 'react'
import { FileText } from 'lucide-react'
import { canShowWords, wordsFrom } from '../../lib/speech/listener'
import { alreadyDownloaded, DOWNLOAD_SIZE } from '../../lib/speech/listenerFiles'

/** "Show what I said": puts the learner's own recording into words on their device. Practice help, never a mark. */
export default function SaidWords({ recording }) {
    const [stage, setStage] = useState('ready') // ready, downloading, listening, done or failed
    const [done, setDone] = useState(0)
    const [words, setWords] = useState('')
    const [kept, setKept] = useState(false)
    const job = useRef(null)
    const able = canShowWords()

    useEffect(() => {
        let here = true
        if (able) alreadyDownloaded().then((is) => { if (here) setKept(is) })
        return () => {
            here = false
            job.current?.cancel()
            job.current = null
        }
    }, [able])

    if (!able) return null

    async function show() {
        const mine = wordsFrom(recording, (now) => {
            setStage(now.stage)
            setDone(now.done)
        })
        job.current = mine
        setStage('listening')
        setDone(0)
        try {
            const text = await mine.words
            if (job.current !== mine) return
            setWords(text)
            setKept(true)
            setStage('done')
        } catch {
            if (job.current === mine) setStage('failed')
        }
    }

    function cancel() {
        job.current?.cancel()
        job.current = null
        setStage('ready')
    }

    const busy = stage === 'downloading' || stage === 'listening'
    const doing = stage === 'downloading' ? 'Downloading, the first time only…' : 'Turning your recording into words…'

    return (
        <div className="mt-4">
            {(stage === 'ready' || stage === 'failed') && (
                <>
                    {stage === 'failed' && <p role="status" className="mb-3 text-sm leading-6 text-amber-300">That did not work. Check your connection and try again. If it keeps failing, this device may not have enough free memory. Your recording is still here.</p>}
                    <button type="button" className="btn-secondary min-h-11 px-4 py-2 text-sm" onClick={show}><FileText className="mr-2 h-4 w-4" aria-hidden="true" />{stage === 'failed' ? 'Try again' : 'Show what I said'}</button>
                    <p className="mt-2 text-sm leading-6 text-dark-300">
                        See your words in writing. This happens on your device, and your recording is not sent anywhere.
                        {!kept && ` The first time, it downloads about ${DOWNLOAD_SIZE}, so use wi-fi if you can.`}
                    </p>
                </>
            )}
            {busy && (
                <div className="rounded-2xl border border-dark-600 bg-dark-800/60 p-4">
                    <p role="status" className="text-sm text-dark-100">{doing}</p>
                    <progress className="mt-3 h-2 w-full accent-violet-400" max="1" value={done} aria-label={doing} />
                    <button type="button" className="btn-secondary mt-3 min-h-11 px-4 py-2 text-sm" onClick={cancel}>Cancel</button>
                </div>
            )}
            {stage === 'done' && (
                <div className="rounded-2xl border border-dark-600 bg-dark-800/60 p-4">
                    {/* Only this is announced. A long talk would be too much to hear at once. */}
                    <p role="status" className="text-sm font-semibold text-dark-100">What the computer heard</p>
                    {words
                        ? <p className="mt-2 whitespace-pre-line break-words leading-7 text-dark-100">{words}</p>
                        : <p className="mt-2 leading-7 text-dark-100">It could not pick out any words. Move closer to the microphone, or find a quieter place, and record again.</p>}
                    <p className="mt-3 text-sm leading-6 text-dark-300">This is not a mark. The computer can miss words or get them wrong, especially with accents, names and background noise, and it leaves out most “ums”. If a word looks wrong, play your recording to check. It may be the computer’s mistake, not yours.</p>
                </div>
            )}
        </div>
    )
}

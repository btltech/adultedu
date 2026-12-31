import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SaidWords from '../components/lesson/SaidWords'
import { inBritishSpelling } from '../lib/speech/britishSpelling'
import { canShowWords } from '../lib/speech/listener'
import { MODEL, VERSION } from '../lib/speech/listenerFiles'
import { onRequestGet } from '../../functions/listener/[[path]].js'

let workers
class FakeWorker {
    constructor() { this.postMessage = vi.fn(); this.terminate = vi.fn(); workers.push(this) }
    say(data) { act(() => this.onmessage({ data })) }
}
const recording = { arrayBuffer: async () => new ArrayBuffer(8) }

beforeEach(() => {
    workers = []
    vi.stubGlobal('Worker', FakeWorker)
    vi.stubGlobal('DecompressionStream', class {})
    vi.stubGlobal('OfflineAudioContext', class { async decodeAudioData() { return { getChannelData: () => new Float32Array(16) } } })
})
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

async function press() {
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Show what I said' }))
    await vi.waitFor(() => expect(workers).toHaveLength(1))
    return user
}

describe('show what I said', () => {
    it('downloads nothing until asked, and says how big it is first', () => {
        render(<SaidWords recording={recording} />)
        expect(screen.getByText(/downloads about 35 MB/)).toBeVisible()
        expect(workers).toHaveLength(0)
    })

    it('shows the words in British spelling, says it is not a mark, and frees the memory', async () => {
        render(<SaidWords recording={recording} />)
        await press()
        workers[0].say({ stage: 'downloading', done: 0.5 })
        expect(screen.getByRole('progressbar')).toHaveValue(0.5)
        workers[0].say({ stage: 'finished', text: 'My neighbor is 78.' })
        expect(await screen.findByText('My neighbour is 78.')).toBeVisible()
        expect(screen.getByText(/This is not a mark/)).toBeVisible()
        expect(workers[0].terminate).toHaveBeenCalled()
    })

    it('says so when it heard no words', async () => {
        render(<SaidWords recording={recording} />)
        await press()
        workers[0].say({ stage: 'finished', text: '' })
        expect(await screen.findByText(/could not pick out any words/)).toBeVisible()
    })

    it('can be tried again after a problem', async () => {
        render(<SaidWords recording={recording} />)
        const user = await press()
        workers[0].say({ stage: 'failed', message: 'no connection' })
        await user.click(await screen.findByRole('button', { name: 'Try again' }))
        await vi.waitFor(() => expect(workers).toHaveLength(2))
    })

    it('gives up when the phone stops it without a word', async () => {
        render(<SaidWords recording={recording} />)
        vi.useFakeTimers({ shouldAdvanceTime: true })
        await press()
        await act(() => vi.advanceTimersByTimeAsync(61_000))
        expect(await screen.findByText(/That did not work/)).toBeVisible()
        expect(workers[0].terminate).toHaveBeenCalled()
    })

    it('stops when cancelled, and when the recording is deleted', async () => {
        const page = render(<SaidWords recording={recording} />)
        const user = await press()
        await user.click(screen.getByRole('button', { name: 'Cancel' }))
        expect(workers[0].terminate).toHaveBeenCalled()
        await user.click(screen.getByRole('button', { name: 'Show what I said' }))
        await vi.waitFor(() => expect(workers).toHaveLength(2))
        page.unmount()
        expect(workers[1].terminate).toHaveBeenCalled()
    })

    it('is hidden where it cannot work', () => {
        vi.stubGlobal('DecompressionStream', undefined)
        expect(canShowWords()).toBe(false)
        const { container } = render(<SaidWords recording={recording} />)
        expect(container).toBeEmptyDOMElement()
    })
})

describe('British spelling', () => {
    it('changes American spellings and keeps capitals', () => {
        expect(inBritishSpelling('My neighbor likes the Center. Neighbors traveled, organizing colorful favorites.')).toBe('My neighbour likes the Centre. Neighbours travelled, organizing colourful favourites.')
        expect(inBritishSpelling('Enrollment, a skillful defense, gray cozy pajamas, analyzed, fulfill, canceled')).toBe('Enrolment, a skilful defence, grey cosy pyjamas, analysed, fulfil, cancelled')
    })

    it('leaves names, British words and words with two meanings alone', () => {
        const fine = 'Mrs Gray read the meter, enrolled in a program, filled a doctor’s form, fulfilled a modelled plan, and had a practice check for the humorous labourer at the later hour.'
        expect(inBritishSpelling(fine)).toBe(fine)
    })
})

describe('the files', () => {
    const ask = (path, get) => onRequestGet({ env: { LESSON_AUDIO: { get } }, params: { path: path.split('/') } })

    it('serves only the files it knows', async () => {
        const get = vi.fn().mockResolvedValue({ body: 'x', size: 1, httpEtag: '"a"' })
        expect((await ask(`${VERSION}/${MODEL.name}`, get)).headers.get('Cache-Control')).toContain('immutable')
        expect(get).toHaveBeenCalledWith(`listener/${VERSION}/${MODEL.name}`)
        expect((await ask(`${VERSION}/other.gz`, get)).status).toBe(404)
        expect(get).toHaveBeenCalledTimes(1)
    })

    it('does not let a browser remember that a file was missing', async () => {
        const answer = await ask(`${VERSION}/${MODEL.name}`, async () => null)
        expect(answer.status).toBe(404)
        expect(answer.headers.get('Cache-Control')).toBe('no-store')
    })
})

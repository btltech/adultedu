import { describe, expect, it, vi } from 'vitest'
import { answerVersion, holdRefresh } from '../lib/pageRefresh'

const mine = 'https://adult-edu.org/assets/index-old.js'

describe('Reloading a page after an update', () => {
    it('gives its version when nothing is under way', () => {
        expect(answerVersion(mine, 'assets/index-new.js')).toBe(mine)
    })

    it('waits for the test to end, then reloads once', () => {
        const reload = vi.fn()
        const release = holdRefresh(reload)
        const second = holdRefresh(reload)
        expect(answerVersion(mine, 'assets/index-new.js')).toBe('busy')
        release()
        release()
        expect(reload).not.toHaveBeenCalled()
        second()
        expect(reload).toHaveBeenCalledTimes(1)
        holdRefresh(reload)()
        expect(reload).toHaveBeenCalledTimes(1)
    })

    it('does not reload a page that is already the newest', () => {
        const reload = vi.fn()
        const release = holdRefresh(reload)
        expect(answerVersion(mine, 'assets/index-old.js')).toBe('busy')
        release()
        expect(reload).not.toHaveBeenCalled()
    })
})

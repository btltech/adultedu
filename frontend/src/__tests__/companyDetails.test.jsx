import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import About from '../pages/About'
import Contact from '../pages/Contact'
import PrivacyPolicy from '../pages/PrivacyPolicy'
import Terms from '../pages/Terms'
import Footer from '../components/Footer'
import { OPERATOR } from '../lib/operator'

describe('who runs AdultEdu', () => {
    it.each([['About', About], ['Contact', Contact], ['Privacy', PrivacyPolicy], ['Terms', Terms]])('%s gives the same company details', (_, Page) => {
        const { container } = render(<MemoryRouter><Page /></MemoryRouter>)
        for (const detail of [OPERATOR.name, OPERATOR.number, OPERATOR.office]) expect(container.textContent).toContain(detail)
        expect(container.querySelector(`a[href="${OPERATOR.register}"]`)).toBeTruthy()
        expect(container.querySelector('dl a[href^="mailto:"]')).toBeTruthy()
    })

    it('names the company at the foot of every page', () => {
        const { container } = render(<MemoryRouter><Footer /></MemoryRouter>)
        expect(container.textContent).toContain(`${OPERATOR.name}, company number ${OPERATOR.number}`)
    })
})

// Courses with timed mock exams, for the link on the course page.
export const MOCK_COURSES = new Set([
    'a-level-maths', 'aws-cloud-practitioner', 'functional-skills-english', 'functional-skills-maths', 'gcse-biology', 'gcse-chemistry', 'gcse-computer-science', 'gcse-english-language',
    'gcse-english-literature', 'gcse-geography', 'gcse-history', 'gcse-maths', 'gcse-physics',
])

// Keeps a mock that is under way on this device, so a closed tab or a flat
// battery does not lose the answers. It is removed when the mock is marked.
const KEY = 'adultedu:mock-in-progress'

export function loadSavedMock() {
    try {
        const saved = JSON.parse(window.localStorage.getItem(KEY))
        return saved?.mock?.id && Array.isArray(saved.mock.sections) ? saved : null
    } catch {
        return null
    }
}

export function saveMock(state) {
    try {
        window.localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
        // Private browsing or full storage: the mock still works, but cannot be resumed.
    }
}

export function clearSavedMock() {
    try {
        window.localStorage.removeItem(KEY)
    } catch {
        // Nothing was saved.
    }
}

export const EXTRA_TIME = [
    { value: 0, label: 'No extra time' },
    { value: 25, label: '25% extra time' },
    { value: 50, label: '50% extra time' },
]

export const withExtra = (minutes, extra) => Math.ceil(minutes * (1 + extra / 100))

export function formatMinutes(minutes) {
    if (minutes < 60) return `${minutes} minutes`
    const hours = Math.floor(minutes / 60)
    const rest = minutes % 60
    return `${hours} hour${hours === 1 ? '' : 's'}${rest ? ` ${rest} minutes` : ''}`
}

/** Minutes and questions for a whole mock, at the length the learner picked. */
export function mockSize(mock, length = 'full') {
    const half = mock.halfLength && length === 'half' ? 0.5 : 1
    return mock.sections.reduce((sum, { minutes, questions }) => ({
        minutes: sum.minutes + Math.ceil(minutes * half),
        questions: sum.questions + Math.ceil(questions * half),
    }), { minutes: 0, questions: 0 })
}

export function formatRemainingTime(totalSeconds) {
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    return `${minutes}:${String(seconds).padStart(2, '0')}`
}

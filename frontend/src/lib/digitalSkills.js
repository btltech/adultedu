// The 59 tasks in the government's Essential Digital Skills Framework, in our own
// short words, each with the lesson that practises it. Contains public sector
// information licensed under the Open Government Licence v3.0.
export const FRAMEWORK_URL = 'https://www.gov.uk/government/publications/the-essential-digital-skills-framework'
export const FRAMEWORK_CHECKED = '27 December 2026'

export const SKILL_GROUPS = [
    {
        title: 'Getting started',
        note: 'You need these first.',
        skills: [
            { id: 'F1', text: 'Turn on a device and sign in', lesson: 'lesson-eds-1-1' },
            { id: 'F2', text: 'Use a touchscreen, keyboard, mouse or trackpad', lesson: 'lesson-eds-1-1' },
            { id: 'F3', text: 'Change settings to make a device easier to use', lesson: 'generated-eds-l1-device-settings-accessibility' },
            { id: 'F4', text: 'Find, install, update and remove apps', lesson: 'eds-online-and-apps' },
            { id: 'F5', text: 'Get online by Wi-Fi or mobile data', lesson: 'eds-online-and-apps' },
            { id: 'F6', text: 'Keep track of mobile data', lesson: 'eds-online-and-apps' },
            { id: 'F7', text: 'Open a browser and use websites', lesson: 'lesson-eds-3-1' },
            { id: 'F8', text: 'Keep passwords and login details safe', lesson: 'lesson-eds-6-1' },
            { id: 'F9', text: 'Get back into an account when locked out', lesson: 'eds-back-in-and-identity' },
            { id: 'F10', text: 'Prove who I am when a trusted service asks', lesson: 'eds-back-in-and-identity' },
            { id: 'F11', text: 'Know when an online service is using AI', lesson: 'eds-ai-tools' },
            { id: 'F12', text: 'Try simple steps when something is not working', lesson: 'generated-eds-l1-troubleshooting-help' },
            { id: 'F13', text: 'Find help that I can trust', lesson: 'generated-eds-l1-troubleshooting-help' },
        ],
    },
    {
        title: 'Everyday life: communicating',
        skills: [
            { id: 'LC1', text: 'Set up and manage an account, such as email', lesson: 'lesson-eds-2-1' },
            { id: 'LC2', text: 'Send messages', lesson: 'generated-eds-l1-communication-tools' },
            { id: 'LC3', text: 'Make and edit documents, such as a CV or letter', lesson: 'generated-eds-l1-create-accessible-documents' },
            { id: 'LC4', text: 'Share files, photos and links', lesson: 'generated-eds-l1-online-collaboration' },
            { id: 'LC5', text: 'Make voice and video calls', lesson: '3243fda2-b137-5b78-87e7-bb7a249695f5' },
            { id: 'LC6', text: 'Use social media to keep in touch and join groups', lesson: 'generated-eds-l1-respect-wellbeing-reporting' },
        ],
    },
    {
        title: 'Everyday life: finding and using information',
        skills: [
            { id: 'LI1', text: 'Search online, and know that AI summaries can be wrong', lesson: 'lesson-eds-3-1' },
            { id: 'LI2', text: 'Judge what is reliable, and check it', lesson: 'generated-eds-l1-search-evaluate-ai' },
            { id: 'LI3', text: 'Store, back up and find my files', lesson: 'generated-eds-l1-files-storage-backups' },
            { id: 'LI4', text: 'Open my files on more than one device', lesson: 'generated-eds-l1-files-storage-backups' },
            { id: 'LI5', text: 'Watch, listen to or download things I enjoy', lesson: 'eds-watch-listen-feeds' },
            { id: 'LI6', text: 'Plan a journey with maps, apps and timetables', lesson: 'eds-journeys-qr' },
            { id: 'LI7', text: 'Understand why people are shown different things', lesson: 'eds-watch-listen-feeds' },
            { id: 'LI8', text: 'Scan QR codes with care', lesson: 'eds-journeys-qr' },
        ],
    },
    {
        title: 'Everyday life: money and services',
        skills: [
            { id: 'LM1', text: 'Set up an account to order things', lesson: 'generated-eds-l1-online-accounts-security' },
            { id: 'LM2', text: 'Use online services and fill in forms', lesson: 'generated-eds-l1-online-accounts-security' },
            { id: 'LM3', text: 'Pay online, and confirm the payment', lesson: 'lesson-eds-4-1' },
            { id: 'LM4', text: 'Manage money online', lesson: 'lesson-eds-4-1' },
        ],
    },
    {
        title: 'Everyday life: solving problems',
        skills: [
            { id: 'LP1', text: 'Use the internet to solve a problem', lesson: 'abcd0b75-26d5-4c4c-97da-7e137f32e888' },
            { id: 'LP2', text: 'Learn something new online', lesson: 'generated-eds-l1-digital-learning-resources' },
            { id: 'LP3', text: 'Give an AI tool clear instructions', lesson: 'eds-ai-tools' },
            { id: 'LP4', text: 'Manage my time online', lesson: 'eds-watch-listen-feeds' },
            { id: 'LP5', text: 'Connect devices, such as headphones or a printer', lesson: 'eds-connect-devices' },
        ],
    },
    {
        title: 'Work',
        note: 'Skip these if they do not fit your life at the moment.',
        skills: [
            { id: 'WC1', text: 'Use workplace messages, calls and online meetings', lesson: 'eds-work-systems' },
            { id: 'WC2', text: 'Use approved tools to share and work on documents', lesson: 'generated-eds-l1-online-collaboration' },
            { id: 'WC3', text: 'Search and apply for jobs', lesson: 'eds-jobs-online' },
            { id: 'WI1', text: 'Follow the rules for handling work information', lesson: 'eds-work-systems' },
            { id: 'WI2', text: 'Get to work information securely', lesson: 'eds-work-systems' },
            { id: 'WM1', text: 'Use systems for rotas, timesheets and leave', lesson: 'eds-work-systems' },
            { id: 'WM2', text: 'Look at my pay and tax details, and claim expenses', lesson: 'eds-work-systems' },
            { id: 'WP1', text: 'Find information online for a problem at work', lesson: '2b09c5fb-dde8-53e2-be4f-12de131d4b77' },
            { id: 'WP2', text: 'Use the software that a job needs', lesson: 'generated-eds-l1-spreadsheets-data' },
            { id: 'WP3', text: 'Improve my digital skills for work', lesson: '2b09c5fb-dde8-53e2-be4f-12de131d4b77' },
            { id: 'WP4', text: 'Organise my time with a calendar or planner', lesson: 'generated-eds-l1-multistep-digital-problems' },
            { id: 'WP5', text: 'Use approved AI tools for a work task', lesson: 'eds-ai-tools' },
        ],
    },
    {
        title: 'Being safe and responsible',
        note: 'For life and work.',
        skills: [
            { id: 'S1', text: 'Protect my device and my private information', lesson: 'generated-eds-l1-cybersecurity' },
            { id: 'S2', text: 'Set privacy, cookie and marketing choices', lesson: 'generated-eds-l1-privacy-notices-agreements' },
            { id: 'S3', text: 'Take care of other people’s personal information', lesson: 'generated-eds-l1-privacy-sharing-footprint' },
            { id: 'S4', text: 'Check that a website is genuine', lesson: 'generated-eds-l1-secure-online-buying' },
            { id: 'S5', text: 'Spot suspicious messages, links and files', lesson: 'generated-eds-l1-cybersecurity' },
            { id: 'S6', text: 'Keep my device and apps up to date', lesson: 'generated-eds-l1-device-settings-accessibility' },
            { id: 'S7', text: 'Take care with Wi-Fi that is new to me', lesson: 'eds-online-and-apps' },
            { id: 'S8', text: 'Think before I share', lesson: 'generated-eds-l1-privacy-sharing-footprint' },
            { id: 'S9', text: 'Check what AI tells me before I use it', lesson: 'eds-ai-tools' },
            { id: 'S10', text: 'Keep private and work details out of AI tools', lesson: 'eds-ai-tools' },
            { id: 'S11', text: 'Turn on extra security, such as two-step verification', lesson: 'generated-eds-l1-cybersecurity' },
        ],
    },
]

export const SKILLS = Object.fromEntries(SKILL_GROUPS.flatMap((group) => group.skills).map((skill) => [skill.id, skill]))

const KEY = 'adultedu:digital-skills'

/** The skills this learner has ticked. Kept on their device only. */
export function readSkillsDone() {
    try {
        const saved = JSON.parse(window.localStorage.getItem(KEY))
        return Array.isArray(saved) ? saved.filter((id) => SKILLS[id]) : []
    } catch {
        return []
    }
}

export function setSkillDone(id, done) {
    const next = readSkillsDone().filter((one) => one !== id)
    if (done) next.push(id)
    try {
        if (next.length) window.localStorage.setItem(KEY, JSON.stringify(next))
        else window.localStorage.removeItem(KEY)
    } catch {
        // The tick still shows until the page closes.
    }
    return next
}

export function clearSkillsDone() {
    try { window.localStorage.removeItem(KEY) } catch { /* Nothing was kept. */ }
    return []
}

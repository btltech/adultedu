export const SITE_NAME = 'AdultEdu'
export const SITE_ORIGIN = 'https://adult-edu.org'
export const DEFAULT_TITLE = 'AdultEdu - UK Adult Learning Platform'
export const DEFAULT_DESCRIPTION = 'AdultEdu helps adults in the UK find structured pathways for digital confidence, GCSE preparation, Life in the UK revision, workplace skills, and tech foundations.'
const LOGO_IMAGE = `${SITE_ORIGIN}/logo.png`
export const DEFAULT_IMAGE = `${SITE_ORIGIN}/share.jpg`

export const ROUTE_META = [
    {
        pattern: /^\/$/,
        title: 'Free GCSE, Functional Skills and Life in the UK Practice - AdultEdu',
        description: 'Free lessons, practice questions and timed mock exams for adults in the UK. Prepare for GCSEs, Functional Skills or the Life in the UK test. No account needed.',
    },
    {
        pattern: /^\/tracks\/?$/,
        title: 'Free Online Courses for Adults - AdultEdu',
        description: 'Browse UK adult learning pathways across digital skills, GCSE and Functional Skills preparation, Life in the UK, workplace skills, and technology.',
    },
    {
        pattern: /^\/life-in-the-uk-test\/?$/,
        title: 'Free Life in the UK Mock Test - AdultEdu',
        description: 'Take a free Life in the UK mock test with exam-style questions, explanations, and revision links across values, history, society, geography, and government.',
    },
    {
        pattern: /^\/digital-skills\/?$/,
        title: 'Digital Skills Checklist: 59 Everyday Tasks - AdultEdu',
        description: 'Check which everyday digital tasks you can do, from getting online to spotting scams, and practise the rest with free lessons. No account needed.',
    },
    {
        pattern: /^\/mock-exams\/?$/,
        title: 'Free Timed Mock Exams: GCSE, A-Level Maths and AWS - AdultEdu',
        description: 'Take free timed mock exams for GCSE, Functional Skills, A-Level Maths and AWS Cloud Practitioner, with every answer explained and the topics to revise first. No account needed.',
    },
    {
        pattern: /^\/mock-exams\/[^/]+\/?$/,
        title: 'Timed Mock Exam - AdultEdu',
        description: 'Take a free timed mock exam, with every answer explained and the topics to revise first. No account needed.',
        generic: true,
    },
    {
        pattern: /^\/track\/life-in-the-uk-test\/?$/,
        title: 'Life in the UK Test Preparation Course - AdultEdu',
        description: 'Prepare for the Life in the UK test with structured revision topics, practice questions, explanations, and a free public mock test.',
    },
    {
        pattern: /^\/track\/essential-digital-skills\/?$/,
        title: 'Essential Digital Skills Course - AdultEdu',
        description: 'Build everyday digital confidence with short lessons on online services, email, forms and everyday work tasks.',
    },
    {
        pattern: /^\/track\/python-foundations\/?$/,
        title: 'Python Foundations Course - AdultEdu',
        description: 'Start learning Python with a calm, structured route for adult learners building coding confidence from the foundations.',
    },
    {
        pattern: /^\/track\/gcse-maths\/?$/,
        title: 'GCSE Maths Preparation Course - AdultEdu',
        description: 'Revise GCSE maths through structured topics, guided practice, and explanations designed for adult learners.',
    },
    // `generic: true` marks placeholder metadata shared by every URL matching
    // the pattern. Pages that know their own name replace these at runtime via
    // usePageSeo; the hand-written entries above are left alone.
    {
        pattern: /^\/track\/[^/]+\/?$/,
        title: 'Free Online Course - AdultEdu',
        description: 'Explore this AdultEdu course with structured topics, guided lessons, and practice for adult learners in the UK.',
        generic: true,
    },
    {
        pattern: /^\/topic\/[^/]+\/?$/,
        title: 'Learning Topic - AdultEdu',
        description: 'Review this AdultEdu topic with lessons, practice, and progress guidance in a free course for adults.',
        generic: true,
    },
    {
        pattern: /^\/lesson\/[^/]+\/?$/,
        title: 'Learning Lesson - AdultEdu',
        description: 'Study this AdultEdu lesson in a free course for adults in the UK.',
        generic: true,
    },
    {
        pattern: /^\/about\/?$/,
        title: 'About AdultEdu - UK Adult Learning Platform',
        description: 'AdultEdu is a free, independent website that helps adults in the UK learn and get ready for GCSEs, Functional Skills and the Life in the UK test.',
    },
    {
        pattern: /^\/contact\/?$/,
        title: 'Contact AdultEdu',
        description: 'Contact AdultEdu for learner support, partner enquiries, data requests, or platform questions.',
    },
    {
        pattern: /^\/accessibility\/?$/,
        title: 'Accessibility Statement - AdultEdu',
        description: 'Read the AdultEdu accessibility statement and learn how the platform supports keyboard navigation, readable layouts, and inclusive access.',
    },
    {
        pattern: /^\/privacy-policy\/?$/,
        title: 'Privacy Policy - AdultEdu',
        description: 'Read how AdultEdu collects, uses, and protects learner data in line with UK data protection expectations.',
    },
    {
        pattern: /^\/terms\/?$/,
        title: 'Terms of Use - AdultEdu',
        description: 'Read the terms for using AdultEdu, including account responsibilities, acceptable use, and learning platform limitations.',
    },
    {
        pattern: /^\/cookies\/?$/,
        title: 'Cookie Policy - AdultEdu',
        description: 'Read which strictly necessary cookies AdultEdu uses for secure sessions and CSRF protection.',
    },
    {
        pattern: /^\/practice\/.*$/,
        title: 'Practice questions - AdultEdu',
        description: 'Practise a topic and check your answers. No account needed.',
        robots: 'noindex, nofollow',
    },
    {
        pattern: /^\/start\/?$/,
        title: 'Find the right course for you - AdultEdu',
        description: 'Answer a few questions and we will suggest a course to start with. No account needed.',
        robots: 'noindex, nofollow',
    },
    ...[
        ['login', 'Log in'],
        ['signup', 'Create an account'],
        ['forgot-password', 'Reset your password'],
        ['reset-password', 'Choose a new password'],
        ['dashboard', 'Your dashboard'],
        ['progress', 'Your progress'],
        ['review', 'Review your mistakes'],
        ['daily', 'Daily challenge'],
        ['teacher-review', 'Teacher review'],
        ['admin.*', 'Admin'],
    ].map(([path, name]) => ({
        pattern: new RegExp(`^/${path}/?$`),
        title: `${name} - AdultEdu`,
        description: DEFAULT_DESCRIPTION,
        robots: 'noindex, nofollow',
    })),
]

/**
 * Build a page title from most-specific part outwards, e.g.
 * ('Working with Fractions', 'GCSE Maths Preparation') ->
 * 'Working with Fractions - GCSE Maths Preparation - AdultEdu'.
 * Drops the middle part when the result would be long enough for search
 * engines to truncate the page's own name away.
 */
export function formatPageTitle(...parts) {
    const clean = parts.map((p) => (typeof p === 'string' ? p.trim() : '')).filter(Boolean)
    if (clean.length === 0) return DEFAULT_TITLE

    const full = [...clean, SITE_NAME].join(' - ')
    if (full.length <= 60 || clean.length === 1) return full

    return [clean[0], SITE_NAME].join(' - ')
}

/**
 * Prefer real page copy for the meta description, falling back to a sentence
 * built from the page's own name rather than a shared generic string.
 */
export function formatPageDescription(text, fallback) {
    const clean = typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : ''
    const chosen = clean || fallback || DEFAULT_DESCRIPTION
    if (chosen.length <= 160) return chosen

    // Cut on a word boundary so the description does not end mid-word.
    return `${chosen.slice(0, 157).replace(/\s+\S*$/, '')}…`
}

export const NOT_FOUND_TITLE = 'Page not found - AdultEdu'
export const NOT_FOUND_DESCRIPTION = 'This AdultEdu page could not be found. Browse the pathways catalogue to pick up where you left off.'
export const NOT_FOUND_ROBOTS = 'noindex, nofollow'

export const NOT_FOUND_TAGS = {
    title: NOT_FOUND_TITLE,
    description: NOT_FOUND_DESCRIPTION,
    robots: NOT_FOUND_ROBOTS,
}

/**
 * Tags for a single entity. Shared by the React pages and the Pages Function
 * so a lesson's title is identical whether it was rendered at the edge or in
 * the browser.
 */
export function lessonSeoTags(lesson) {
    if (!lesson) return {}
    return {
        title: formatPageTitle(lesson.title, lesson.track?.title),
        description: formatPageDescription(
            lesson.summary,
            `Study "${lesson.title}" as part of the ${lesson.track?.title || SITE_NAME} course for UK adult learners.`
        ),
    }
}

export function topicSeoTags(topic) {
    if (!topic) return {}
    return {
        title: formatPageTitle(topic.title, topic.trackTitle),
        description: formatPageDescription(
            topic.description,
            `Work through "${topic.title}" with lessons and practice in the ${topic.trackTitle || SITE_NAME} course.`
        ),
    }
}

export function trackSeoTags(track) {
    if (!track) return {}
    return {
        title: formatPageTitle(`${track.title} Course`),
        description: formatPageDescription(
            track.description,
            `Follow the ${track.title} course on ${SITE_NAME} with structured topics, lessons, and practice for UK adult learners.`
        ),
    }
}

/**
 * Combine baseline route metadata with a page override. Curated copy wins for
 * title/description; `robots` always defers to the override because it reports
 * whether the content exists, which curated copy has no say over.
 */
export function mergeSeoTags(base, override) {
    const useOverride = base.generic && override
    const tags = {
        ...base,
        title: (useOverride && override.title) || base.title,
        description: (useOverride && override.description) || base.description,
        robots: override?.robots || base.robots,
    }

    // Structured data advertises a real page, so it goes when robots does.
    if (!tags.robots.startsWith('index')) tags.jsonLd = null

    return tags
}

export function resolveRouteMeta(pathname) {
    return ROUTE_META.find((entry) => entry.pattern.test(pathname)) || {
        title: DEFAULT_TITLE,
        description: DEFAULT_DESCRIPTION,
        generic: true,
    }
}

export function buildCanonicalUrl(pathname) {
    return `${SITE_ORIGIN}${pathname === '/' ? '/' : pathname.replace(/\/$/, '')}`
}

export function buildOrganizationJsonLd() {
    return {
        '@context': 'https://schema.org',
        '@type': 'EducationalOrganization',
        name: SITE_NAME,
        url: SITE_ORIGIN,
        logo: LOGO_IMAGE,
        description: DEFAULT_DESCRIPTION,
        areaServed: 'United Kingdom',
        sameAs: [],
        potentialAction: {
            '@type': 'SearchAction',
            target: `${SITE_ORIGIN}/tracks?search={search_term_string}`,
            'query-input': 'required name=search_term_string',
        },
    }
}

export function getSeoTags(pathname) {
    const meta = resolveRouteMeta(pathname)
    const robots = meta.robots || 'index, follow'

    return {
        title: meta.title || DEFAULT_TITLE,
        description: meta.description || DEFAULT_DESCRIPTION,
        generic: !!meta.generic,
        robots,
        canonicalUrl: buildCanonicalUrl(pathname),
        image: DEFAULT_IMAGE,
        siteName: SITE_NAME,
        jsonLd: robots.startsWith('index') ? buildOrganizationJsonLd() : null,
    }
}

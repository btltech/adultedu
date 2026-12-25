const CATEGORY_ALIASES = Object.freeze({
    qualifications: 'qual_prep',
})

export function normalizeTrackCategory(value) {
    const category = String(value || '').trim().toLowerCase()
    return CATEGORY_ALIASES[category] || category
}

export function normalizeFrameworkSlug(value) {
    return String(value || '').trim().toUpperCase()
}

const FRAMEWORK_LABELS = Object.freeze({
    EDS: 'Digital skills',
    FS: 'Functional Skills',
    ALEVEL: 'A-Level',
    TECH: 'Tech',
    LIFEUK: 'Life in the UK',
})

/** A course label in words, or an empty string when the course has none. */
export function frameworkLabel(value) {
    const slug = normalizeFrameworkSlug(value)
    return FRAMEWORK_LABELS[slug] || slug
}

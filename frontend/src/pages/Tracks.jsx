import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { getTracks } from '../lib/api'
import { categoryConfig } from '../lib/trackCategories'
import TrackCard from '../components/TrackCard'
import { TrackSkeleton } from '../components/Skeleton'
import { frameworkLabel, normalizeFrameworkSlug, normalizeTrackCategory } from '../lib/curriculumTaxonomy'

const categoryOrder = ['workplace', 'qual_prep', 'tech', 'he']

function categoryFromSearch(searchParams) {
    const value = searchParams.get('category') || 'all'
    return value === 'all' ? value : normalizeTrackCategory(value)
}

function frameworkFromSearch(searchParams) {
    const value = searchParams.get('framework') || 'all'
    return value === 'all' ? value : normalizeFrameworkSlug(value)
}

function SelectFilter({ label, value, onChange, options }) {
    return (
        <label className="block">
            <span className="mb-2 block text-sm font-medium text-dark-500">{label}</span>
            <select value={value} onChange={(event) => onChange(event.target.value)} className="input">
                {options.map((option) => (
                    <option key={option.key} value={option.key}>{option.label}</option>
                ))}
            </select>
        </label>
    )
}

export default function Tracks() {
    const [searchParams, setSearchParams] = useSearchParams()
    const [tracks, setTracks] = useState([])
    const [loading, setLoading] = useState(true)
    const [failed, setFailed] = useState(false)
    const [showFilters, setShowFilters] = useState(false)
    const [categoryFilter, setCategoryFilter] = useState(categoryFromSearch(searchParams))
    const [frameworkFilter, setFrameworkFilter] = useState(frameworkFromSearch(searchParams))
    const [goalFilter, setGoalFilter] = useState(searchParams.get('goal') || 'all')
    const [studyTimeFilter, setStudyTimeFilter] = useState(searchParams.get('studyTime') || 'all')
    const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || searchParams.get('search') || '')
    const deferredSearchTerm = useDeferredValue(searchTerm)

    useEffect(() => {
        setCategoryFilter(categoryFromSearch(searchParams))
        setFrameworkFilter(frameworkFromSearch(searchParams))
        setGoalFilter(searchParams.get('goal') || 'all')
        setStudyTimeFilter(searchParams.get('studyTime') || 'all')
        setSearchTerm(searchParams.get('q') || searchParams.get('search') || '')
    }, [searchParams])

    useEffect(() => {
        async function fetchTracks() {
            try {
                const data = await getTracks()
                setTracks(data || [])
                setFailed(false)
            } catch (err) {
                console.error('Failed to load tracks:', err)
                // A failed request is not an empty catalogue — say so.
                setFailed(true)
            } finally {
                setLoading(false)
            }
        }
        fetchTracks()
    }, [])

    const categories = [
        { key: 'all', label: 'All courses' },
        { key: 'workplace', label: 'Workplace' },
        { key: 'qual_prep', label: 'Qualification Prep' },
        { key: 'tech', label: 'Tech' },
        { key: 'he', label: 'Higher Education' },
    ].filter(({ key }) => key !== 'he' || tracks.some((track) => normalizeTrackCategory(track.category) === key))

    const studyTimeOptions = [
        { key: 'all', label: 'Any study time' },
        { key: 'short', label: 'Short' },
        { key: 'medium', label: 'Medium' },
        { key: 'long', label: 'Long' },
        { key: 'tbd', label: 'Not yet set' },
    ]

    const frameworkOptions = useMemo(() => {
        const unique = new Map()

        tracks.forEach((track) => {
            const frameworks = Array.isArray(track.frameworks)
                ? track.frameworks
                : track.framework
                    ? [{ slug: track.framework, title: track.framework }]
                    : []

            frameworks.forEach((framework) => {
                if (!framework?.slug) return
                const slug = normalizeFrameworkSlug(framework.slug)
                if (!slug || unique.has(slug)) return
                unique.set(slug, frameworkLabel(slug))
            })
        })

        return [{ key: 'all', label: 'All types' }, ...[...unique.entries()].map(([key, label]) => ({ key, label }))]
    }, [tracks])

    const goalOptions = useMemo(() => {
        const unique = new Map()
        tracks.forEach((track) => {
            if (!track.learningGoal?.key) return
            unique.set(track.learningGoal.key, track.learningGoal.label || track.learningGoal.key)
        })

        return [{ key: 'all', label: 'All goals' }, ...[...unique.entries()].map(([key, label]) => ({ key, label }))]
    }, [tracks])

    const filteredTracks = useMemo(() => {
        const query = deferredSearchTerm.trim().toLowerCase()

        return tracks.filter((track) => {
            const frameworks = Array.isArray(track.frameworks)
                ? track.frameworks.map((framework) => `${framework.slug} ${framework.title || ''}`.toLowerCase())
                : []
            const topicTitles = Array.isArray(track.topics)
                ? track.topics.map((topic) => (typeof topic === 'string' ? topic : topic?.title || '').toLowerCase())
                : []
            const haystack = [
                track.title,
                track.description || '',
                track.framework || '',
                track.learningGoal?.label || '',
                ...frameworks,
                ...topicTitles,
            ].join(' ').toLowerCase()

            if (query && !haystack.includes(query)) return false
            if (categoryFilter !== 'all' && normalizeTrackCategory(track.category) !== normalizeTrackCategory(categoryFilter)) return false
            if (frameworkFilter !== 'all') {
                const frameworkSlugs = Array.isArray(track.frameworks)
                    ? track.frameworks.map((framework) => normalizeFrameworkSlug(framework.slug))
                    : [normalizeFrameworkSlug(track.framework)]
                if (!frameworkSlugs.includes(normalizeFrameworkSlug(frameworkFilter))) return false
            }
            if (goalFilter !== 'all' && track.learningGoal?.key !== goalFilter) return false
            if (studyTimeFilter !== 'all' && track.expectedStudyBand !== studyTimeFilter) return false

            return true
        })
    }, [categoryFilter, deferredSearchTerm, frameworkFilter, goalFilter, studyTimeFilter, tracks])

    const liveTracks = filteredTracks.filter(t => t.isLive)
    const comingSoonTracks = filteredTracks.filter(t => !t.isLive)

    const groupedLiveTracks = categoryOrder
        .map((categoryKey) => ({
            key: categoryKey,
            ...categoryConfig[categoryKey],
            tracks: liveTracks
                .filter((track) => normalizeTrackCategory(track.category) === categoryKey)
                .sort((left, right) => left.title.localeCompare(right.title)),
        }))
        .filter((group) => group.tracks.length > 0)
    const hasActiveFilters = categoryFilter !== 'all'
        || frameworkFilter !== 'all'
        || goalFilter !== 'all'
        || studyTimeFilter !== 'all'
        || searchTerm.trim().length > 0

    // Choosing a filter is asking to see courses, so bring them into view.
    // Without this a phone shows only the filters, with every result below.
    const revealResults = () => {
        window.requestAnimationFrame(() => {
            document.getElementById('pathway-results')?.scrollIntoView?.({ block: 'start' })
        })
    }

    const updateFilter = (key, value, setter, { reveal = true } = {}) => {
        setter(value)
        const next = new URLSearchParams(searchParams)
        next.delete('search')
        if (!value || value === 'all') next.delete(key)
        else next.set(key, value)
        // Without preventScrollReset the router jumps back to the top of the page.
        setSearchParams(next, { replace: true, preventScrollReset: true })
        if (reveal) revealResults()
    }

    const clearFilters = () => {
        setCategoryFilter('all')
        setFrameworkFilter('all')
        setGoalFilter('all')
        setStudyTimeFilter('all')
        setSearchTerm('')
        setSearchParams({}, { replace: true, preventScrollReset: true })
    }

    return (
        <div className="py-6 sm:py-16 animate-fade-slide-up">
            <div className="container-app">
                <header className="mb-4 sm:mb-8">
                    <h1 className="text-3xl font-bold text-dark-50 sm:text-5xl">Choose a course</h1>
                    <p className="mt-2 max-w-2xl text-dark-300 sm:mt-3 sm:text-lg sm:leading-8">
                        Every course is free, with no account needed.
                    </p>
                </header>

                {/* Filters over a catalogue we failed to load would just report
                    "0 pathways shown" next to the error panel. */}
                {!failed && (
                <section id="pathway-finder" className="editorial-panel mb-4 scroll-mt-4 p-4 sm:mb-6 sm:p-6">
                    {/* Links to this page land on this panel, so the offer of help has to be inside it. */}
                    <p className="mb-3 text-sm leading-6 text-dark-200 sm:mb-4 sm:text-base">
                        Not sure where to begin? <Link to="/start" className="font-medium text-primary-300 underline underline-offset-4">Answer a few questions</Link> and we will suggest a course.
                    </p>
                    <div className="grid gap-3 lg:grid-cols-[minmax(0,1.1fr)_repeat(3,minmax(160px,0.55fr))] lg:items-end">
                        <label className="block">
                            <span className="sr-only">Search</span>
                            <span className="relative block">
                                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-dark-500" />
                                <input
                                    type="search"
                                    value={searchTerm}
                                    onChange={(event) => updateFilter('q', event.target.value, setSearchTerm, { reveal: false })}
                                    placeholder="Search for a subject or topic"
                                    aria-label="Search courses"
                                    className="w-full rounded-2xl border border-dark-700 bg-dark-900/80 py-3 pl-11 pr-4 text-sm text-dark-100 outline-none transition-all placeholder:text-dark-500 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
                                />
                            </span>
                        </label>

                        <button type="button" aria-expanded={showFilters} aria-controls="more-filters" onClick={() => setShowFilters((open) => !open)} className="btn-secondary justify-center lg:hidden">
                            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />{showFilters ? 'Fewer filters' : 'More filters'}
                        </button>
                        <div id="more-filters" className={`${showFilters ? 'grid' : 'hidden'} gap-4 lg:contents`}>
                            <SelectFilter label="Learning goal" value={goalFilter} onChange={(value) => updateFilter('goal', value, setGoalFilter)} options={goalOptions} />
                            <SelectFilter label="Type" value={frameworkFilter} onChange={(value) => updateFilter('framework', value, setFrameworkFilter)} options={frameworkOptions} />
                            <SelectFilter label="Study time" value={studyTimeFilter} onChange={(value) => updateFilter('studyTime', value, setStudyTimeFilter)} options={studyTimeOptions} />
                        </div>
                    </div>

                </section>
                )}

                <div id="pathway-results" className="scroll-mt-4">
                {!failed && (
                    <div className="mb-5">
                        <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
                            {categories.map((category) => (
                                <button
                                    key={category.key}
                                    type="button"
                                    aria-pressed={categoryFilter === category.key}
                                    onClick={() => updateFilter('category', category.key, setCategoryFilter)}
                                    className={`min-h-11 rounded-full px-4 py-2 text-sm font-medium transition-colors ${categoryFilter === category.key
                                        ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/20'
                                        : 'border border-dark-700 bg-dark-900/70 text-dark-200 hover:border-dark-500 hover:text-dark-100'
                                        }`}
                                >
                                    {category.label}
                                </button>
                            ))}
                        </div>

                        {hasActiveFilters && !loading && (
                            <p className="mt-2 flex flex-wrap items-center gap-3 text-sm text-dark-300">
                                <span role="status">{filteredTracks.length} course{filteredTracks.length === 1 ? '' : 's'} found</span>
                                <button type="button" onClick={clearFilters} className="inline-flex min-h-11 items-center gap-1 font-medium text-primary-300 hover:text-primary-200">Clear filters<X className="h-4 w-4" aria-hidden="true" /></button>
                            </p>
                        )}
                    </div>
                )}
                {loading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                        {[1, 2, 3, 4, 5, 6].map(i => (
                            <TrackSkeleton key={i} />
                        ))}
                    </div>
                ) : (
                    <>
                        {groupedLiveTracks.length > 0 && (
                            <div className="space-y-10">
                                {groupedLiveTracks.map((group) => {
                                    const Icon = group.icon

                                    return (
                                        <section key={group.key}>
                                            <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                                                <div>
                                                    <h2 className="flex items-center gap-2 text-lg font-semibold text-dark-100">
                                                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent-500/12 text-accent-300">
                                                            <Icon className="h-4 w-4" />
                                                        </span>
                                                        {group.label}
                                                    </h2>
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
                                                {group.tracks.map(track => (
                                                    <TrackCard key={track.id} track={track} />
                                                ))}
                                            </div>
                                        </section>
                                    )
                                })}
                            </div>
                        )}

                        {/* Coming soon tracks */}
                        {comingSoonTracks.length > 0 && (
                            <div>
                                <h2 className="text-lg font-semibold text-dark-300 mb-2">Building Next</h2>
                                <p className="mb-5 max-w-xl text-sm text-dark-500">
                                    Future tracks are visible early so learners can see where the platform is heading.
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                                    {comingSoonTracks.map(track => (
                                        <TrackCard key={track.id} track={track} />
                                    ))}
                                </div>
                            </div>
                        )}

                        {tracks.length === 0 && (
                            <div className="editorial-panel p-12 text-center text-dark-300">
                                {failed ? (
                                    <>
                                        <h2 className="text-2xl font-semibold text-dark-50">Courses aren't loading right now</h2>
                                        <p className="mt-3">This is a problem on our side, not yours. Please try again in a few minutes.</p>
                                        <button type="button" onClick={() => window.location.reload()} className="btn-secondary mt-5">
                                            Try again
                                        </button>
                                    </>
                                ) : (
                                    <p>No courses available yet. Check back soon.</p>
                                )}
                            </div>
                        )}

                        {tracks.length > 0 && filteredTracks.length === 0 && (
                            <div className="editorial-panel p-12 text-center text-dark-300">
                                <h2 className="text-2xl font-semibold text-dark-50">No courses match the current filters</h2>
                                <p className="mt-3">Try a broader search or clear one or more filters.</p>
                                <button type="button" onClick={clearFilters} className="btn-secondary mt-5">
                                    Reset filters
                                    <X className="h-4 w-4" />
                                </button>
                            </div>
                        )}
                    </>
                )}
                </div>
            </div>
        </div>
    )
}

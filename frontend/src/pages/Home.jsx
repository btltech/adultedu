import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { checkHealth, getTracks } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import TrackCard from '../components/TrackCard'

const defaultTracks = [
    { id: 1, slug: 'essential-digital-skills', title: 'Essential Digital Skills', description: 'Master the digital skills you need for everyday life and work.', category: 'workplace', isLive: true, framework: 'EDS', estimatedMinutes: null, expectedStudyMinutes: null, questionCount: 0, learningGoal: { label: 'Work readiness' }, topics: 6 },
    { id: 2, slug: 'gcse-maths', title: 'GCSE Maths Preparation', description: 'Build strong maths foundations with guided practice and confidence-building revision.', category: 'qual_prep', isLive: true, framework: 'GCSE', estimatedMinutes: null, expectedStudyMinutes: null, questionCount: 0, learningGoal: { label: 'Exam preparation' }, topics: 8 },
    { id: 3, slug: 'python-foundations', title: 'Python Foundations', description: 'Learn programming from scratch with practical projects and structured support.', category: 'tech', isLive: true, framework: 'TECH', estimatedMinutes: null, expectedStudyMinutes: null, questionCount: 0, learningGoal: { label: 'Career and digital skills' }, topics: 8 },
]

function TrackSkeleton() {
    return (
        <div className="skeleton-card h-20 overflow-hidden rounded-2xl p-4 sm:h-[18rem] sm:p-6">
            <div className="flex justify-between">
                <div className="skeleton h-10 w-10 rounded-2xl" />
                <div className="skeleton h-5 w-12 rounded-md" />
            </div>
            <div className="mt-6 space-y-3">
                <div className="skeleton-title" />
                <div className="skeleton-text w-full" />
                <div className="skeleton-text w-4/5" />
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3">
                <div className="skeleton h-16 rounded-2xl" />
                <div className="skeleton h-16 rounded-2xl" />
            </div>
        </div>
    )
}

function Hero() {
    const { user } = useAuth()

    const primaryCta = user
        ? (user.needsOnboarding
            ? { to: '/start', label: 'Find your starting point' }
            : { to: '/dashboard', label: 'Continue learning' })
        : { to: '/tracks#pathway-finder', label: 'Choose a course' }

    return (
        <section className="pt-8 sm:pt-14">
            <div className="container-app">
                <div className="marketing-shell px-5 py-8 sm:px-8 sm:py-12 lg:px-12">
                    <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-12">
                        <div>
                            <p className="section-eyebrow">For adults learning in the UK</p>
                            <h1 className="mt-4 text-4xl font-bold tracking-tight text-dark-50 sm:text-5xl">
                                Free GCSE, Functional Skills and Life in the UK practice
                            </h1>
                            <p className="mt-5 max-w-xl text-lg leading-8 text-dark-200">
                                Short lessons, practice questions with every answer explained, and timed mock exams. No account needed.
                            </p>
                            <p className="mt-3 max-w-xl leading-7 text-dark-200">
                                Not studied for years? That is fine. Go at your own pace.
                            </p>
                            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                                <Link to={primaryCta.to} className="btn-primary px-6 py-3 text-base">
                                    {primaryCta.label}
                                    <ArrowRight className="h-4 w-4" />
                                </Link>
                                <Link to="/mock-exams" className="btn-secondary px-6 py-3 text-base">Take a mock exam</Link>
                            </div>
                        </div>
                        <Screenshot {...SCREENSHOTS.practice} eager />
                    </div>
                </div>
            </div>
        </section>
    )
}

// Pictures of this site's own pages, taken again for phones so the words in them can be read.
// Take them again if those pages change.
const SCREENSHOTS = {
    lesson: { name: 'lesson', size: [960, 720], phone: [750, 940], alt: 'A GCSE Biology lesson about diffusion, osmosis and active transport.' },
    practice: { name: 'practice', size: [922, 713], phone: [686, 1435], alt: 'A practice question that has been answered. The right answer is marked, with an explanation below it.' },
    mock: { name: 'mock', size: [960, 643], phone: [750, 1180], alt: 'A question in a timed GCSE Maths mock exam, with the time left shown below it.' },
}

function Screenshot({ name, size, phone, alt, eager = false }) {
    return (
        <picture>
            <source media="(max-width: 639px)" srcSet={`/screens/${name}-phone.webp`} width={phone[0]} height={phone[1]} />
            <img
                src={`/screens/${name}.webp`}
                alt={alt}
                width={size[0]}
                height={size[1]}
                loading={eager ? 'eager' : 'lazy'}
                className="h-auto w-full rounded-2xl border border-dark-700"
            />
        </picture>
    )
}

function WhatYouGet() {
    const items = [
        { shot: 'lesson', title: 'Learn it in short lessons', text: 'Plain explanations, worked examples and diagrams. Any lesson can be read aloud.', to: '/tracks#pathway-finder', link: 'See the courses' },
        { shot: 'mock', title: 'Test yourself against the clock', text: 'Timed mocks for GCSE, Functional Skills, A-Level Maths and AWS. At the end you see which topics to revise first.', to: '/mock-exams', link: 'See the mock exams' },
    ]

    return (
        <section className="section-padding" aria-labelledby="what-you-get">
            <div className="container-app">
                <h2 id="what-you-get" className="text-3xl font-semibold text-dark-50 sm:text-4xl">How it works</h2>
                <div className="mt-8 grid gap-8 md:grid-cols-2">
                    {items.map(({ shot, title, text, to, link }) => (
                        <div key={shot}>
                            <Screenshot {...SCREENSHOTS[shot]} />
                            <h3 className="mt-5 text-xl font-semibold text-dark-50">{title}</h3>
                            <p className="mt-2 max-w-md leading-7 text-dark-300">{text}</p>
                            <Link to={to} className="mt-2 inline-flex min-h-11 items-center gap-2 font-medium text-primary-300 hover:text-primary-200">{link}<ArrowRight className="h-4 w-4" /></Link>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    )
}

/**
 * Fetched once for the whole page so the headline stats and the pathway grid
 * can never disagree about how much catalogue exists.
 */
function useTrackCatalogue() {
    const demoMode = import.meta.env.VITE_DEMO_MODE === 'true'
    const [tracks, setTracks] = useState(demoMode ? defaultTracks : [])
    const [loading, setLoading] = useState(true)
    const [failed, setFailed] = useState(false)

    useEffect(() => {
        let cancelled = false

        async function fetchTracks() {
            try {
                const data = await getTracks()
                if (cancelled) return
                setTracks(data && data.length > 0 ? data : [])
                setFailed(false)
            } catch (err) {
                if (cancelled) return
                console.error('Failed to load tracks:', err)
                if (!demoMode) {
                    setTracks([])
                    // A failed request is not an empty catalogue — say so.
                    setFailed(true)
                }
            } finally {
                if (!cancelled) setLoading(false)
            }
        }

        fetchTracks()
        return () => { cancelled = true }
    }, [demoMode])

    return { tracks, loading, failed }
}

const POPULAR = ['gcse-maths', 'functional-skills-english', 'essential-digital-skills']

function TracksSection({ tracks, loading, failed }) {
    const liveTracks = tracks.filter((track) => track.isLive)
    const popular = POPULAR.map((slug) => liveTracks.find((track) => track.slug === slug)).filter(Boolean)
    const featuredTracks = popular.length ? popular : liveTracks.slice(0, 3)

    return (
        <section className="section-padding pt-0">
            <div className="container-app">
                <h2 className="mb-6 text-3xl font-semibold text-dark-50 sm:text-4xl">Good places to start</h2>

                {loading ? (
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {[1, 2, 3].map((item) => <TrackSkeleton key={item} />)}
                    </div>
                ) : (
                    <>
                        {featuredTracks.length > 0 && (
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
                                {featuredTracks.map((track) => (
                                    <TrackCard key={track.id} track={track} />
                                ))}
                            </div>
                        )}

                        {liveTracks.length > featuredTracks.length && (
                            <div className="mt-8 flex justify-center">
                                <Link to="/tracks#pathway-finder" className="btn-secondary">
                                    See all {liveTracks.length} courses
                                    <ArrowRight className="h-4 w-4" />
                                </Link>
                            </div>
                        )}

                        {tracks.length === 0 && !loading && (
                            <div className="editorial-panel p-10 text-center">
                                {failed ? (
                                    <>
                                        <h3 className="text-2xl font-semibold text-dark-50">Courses aren't loading right now</h3>
                                        <p className="mt-3 text-dark-300">This is a problem on our side, not yours. Please try again in a few minutes.</p>
                                    </>
                                ) : (
                                    <>
                                        <h3 className="text-2xl font-semibold text-dark-50">The catalogue is still being prepared</h3>
                                        <p className="mt-3 text-dark-300">No courses are available yet. Please check back soon.</p>
                                    </>
                                )}
                            </div>
                        )}
                    </>
                )}
            </div>
        </section>
    )
}

function TrustSection() {
    const facts = [
        { title: 'Independent', text: 'AdultEdu is not an exam board and does not award qualifications. It helps you learn and get ready for the real exam.' },
        { title: 'Every answer explained', text: 'Each question comes with a reason, not just a tick or a cross.' },
        { title: 'Easy to correct', text: 'Every question has a report button. If something looks wrong, tell us and we will look into it.' },
        { title: 'No account needed', text: 'Your progress is saved on your own device. Make an account only if you want it on others too.' },
    ]

    return (
        <section className="section-padding pt-0" aria-labelledby="about-the-site">
            <div className="container-app">
                <div className="editorial-panel grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:p-10">
                    <div>
                        <h2 id="about-the-site" className="text-3xl font-semibold text-dark-50">What you can expect from us</h2>
                        <p className="mt-4 leading-7 text-dark-300">
                            Questions or problems? Write to <a href="mailto:hello@adult-edu.org" className="text-primary-300 underline underline-offset-4">hello@adult-edu.org</a>.
                        </p>
                        <Link to="/about" className="mt-2 inline-flex min-h-11 items-center gap-2 font-medium text-primary-300 hover:text-primary-200">More about AdultEdu<ArrowRight className="h-4 w-4" /></Link>
                    </div>
                    <dl className="grid gap-6 sm:grid-cols-2">
                        {facts.map(({ title, text }) => (
                            <div key={title}>
                                <dt className="font-semibold text-dark-50">{title}</dt>
                                <dd className="mt-1 leading-7 text-dark-300">{text}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </div>
        </section>
    )
}

function LifeInTheUk() {
    return (
        <section className="section-padding pt-0">
            <div className="container-app">
                <div className="marketing-shell flex flex-col gap-5 px-5 py-8 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:px-12">
                    <div className="relative z-10">
                        <h2 className="text-2xl font-semibold text-dark-50 sm:text-3xl">Taking the Life in the UK test?</h2>
                        <p className="mt-2 max-w-xl leading-7 text-dark-300">Try a free mock now: 24 questions in 45 minutes, like the real test.</p>
                    </div>
                    <Link to="/life-in-the-uk-test" className="btn-primary relative z-10 shrink-0 px-6 py-3 text-base">Take the mock test<ArrowRight className="h-4 w-4" /></Link>
                </div>
            </div>
        </section>
    )
}

function HealthStatus() {
    const [status, setStatus] = useState(null)

    useEffect(() => {
        if (!import.meta.env.DEV) return

        async function check() {
            try {
                const result = await checkHealth()
                setStatus({ ok: true, data: result })
            } catch (error) {
                setStatus({ ok: false, error: error.message })
            }
        }

        check()
    }, [])

    if (!import.meta.env.DEV || !status) return null

    return (
        <div className="fixed bottom-4 right-4 z-50">
            <div className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${status.ok
                ? 'border-accent-500/30 bg-accent-500/20 text-accent-200'
                : 'border-red-500/30 bg-red-500/20 text-red-200'
                }`}>
                API: {status.ok ? 'Connected' : 'Offline'}
            </div>
        </div>
    )
}

export default function Home() {
    const { tracks, loading, failed } = useTrackCatalogue()

    return (
        <>
            <Hero />
            <WhatYouGet />
            <TracksSection tracks={tracks} loading={loading} failed={failed} />
            <LifeInTheUk />
            <TrustSection />
            <HealthStatus />
        </>
    )
}

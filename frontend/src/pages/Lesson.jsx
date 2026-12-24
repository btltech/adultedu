import { useState, useEffect, useRef } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Bookmark, BookOpenCheck, CheckCircle2, Clock3, GraduationCap, ListChecks, NotebookPen, Play, Target } from 'lucide-react'
import { api, getUserMessage } from '../lib/api'
import LearningPathPanel from '../components/LearningPathPanel'
import ListenButton from '../components/ListenButton'
import NotFound from './NotFound'
import LessonBlock from '../components/lesson/LessonBlock'
import { canRunPython } from '../lib/python/pythonClient'
import { recordUse } from '../lib/usage'
import { usePageSeo } from '../components/SEO'
import { lessonSeoTags } from '../lib/seo/meta'
import { useAuth } from '../context/AuthContext'
import { localLearnerProgressStore, syncLocalProgressToCloud } from '../lib/learnerProgress'

export default function Lesson() {
    const { id } = useParams()
    const { isAuthenticated } = useAuth()
    const [lesson, setLesson] = useState(null)
    const [loading, setLoading] = useState(true)
    const [missing, setMissing] = useState(false)
    const [loadError, setLoadError] = useState(null)
    const [completed, setCompleted] = useState(false)
    const [bookmarked, setBookmarked] = useState(false)
    const [savedLessonCount, setSavedLessonCount] = useState(0)
    const [saveMessage, setSaveMessage] = useState('')
    const countedLesson = useRef(null)

    usePageSeo(lessonSeoTags(lesson))

    useEffect(() => {
        async function fetchLesson() {
            setLoading(true)
            setMissing(false)
            setLoadError(null)

            try {
                const data = await api(`/lessons/${id}`)
                setLesson(data)
            } catch (err) {
                console.error('Failed to load lesson:', err)
                // Only a 404 means the lesson is genuinely gone. Treating a
                // network or server failure the same way would tell crawlers a
                // real lesson had been removed during a temporary outage.
                if (err.status === 404) setMissing(true)
                else setLoadError(getUserMessage(err, "We couldn't load this lesson."))
            } finally {
                setLoading(false)
            }
        }
        fetchLesson()
    }, [id])

    useEffect(() => {
        if (!lesson || countedLesson.current === lesson.id) return
        countedLesson.current = lesson.id
        recordUse('lesson', lesson.track.slug)
    }, [lesson])

    useEffect(() => {
        if (!lesson) return undefined
        let cancelled = false
        const input = {
            lessonId: lesson.id,
            lessonTitle: lesson.title,
            topicId: lesson.topic.id,
            topicTitle: lesson.topic.title,
            trackId: lesson.track.id,
            trackSlug: lesson.track.slug,
            trackTitle: lesson.track.title,
            totalLessons: lesson.track.lessonCount,
        }

        async function restoreAndSavePosition() {
            const [progress, bookmarks] = await Promise.all([
                localLearnerProgressStore.getLessonProgress(lesson.id),
                localLearnerProgressStore.getBookmarks(),
            ])
            if (!cancelled) {
                setCompleted(!!progress?.completed)
                setBookmarked(bookmarks.some((bookmark) => bookmark.itemId === lesson.id))
            }
            await localLearnerProgressStore.saveCurrentPosition(input)
            const pathway = await localLearnerProgressStore.getPathwayProgress(lesson.track.id)
            if (!cancelled) setSavedLessonCount(pathway?.completedLessonIds?.length || 0)
            if (isAuthenticated) syncLocalProgressToCloud().catch(() => {})
        }

        restoreAndSavePosition().catch((error) => console.error('Could not save lesson position:', error))
        return () => { cancelled = true }
    }, [lesson, isAuthenticated])

    const progressInput = lesson ? {
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        topicId: lesson.topic.id,
        topicTitle: lesson.topic.title,
        trackId: lesson.track.id,
        trackSlug: lesson.track.slug,
        trackTitle: lesson.track.title,
        totalLessons: lesson.track.lessonCount,
    } : null

    const handleCompleteLesson = async () => {
        if (!progressInput) return
        await localLearnerProgressStore.completeLesson(progressInput)
        const pathway = await localLearnerProgressStore.getPathwayProgress(lesson.track.id)
        setCompleted(true)
        setSavedLessonCount(pathway?.completedLessonIds?.length || 1)
        setSaveMessage('Lesson complete. Your progress is saved on this device.')
        if (isAuthenticated) {
            try {
                await syncLocalProgressToCloud()
                setSaveMessage('Lesson complete and synced to your account.')
            } catch {
                setSaveMessage('Lesson complete and safe on this device. Account sync will retry later.')
            }
        }
    }

    const handleBookmark = async () => {
        if (!lesson) return
        if (bookmarked) {
            await localLearnerProgressStore.removeBookmark(lesson.id)
            setBookmarked(false)
        } else {
            await localLearnerProgressStore.addBookmark({
                itemId: lesson.id,
                type: 'lesson',
                title: lesson.title,
                subtitle: `${lesson.track.title} · ${lesson.topic.title}`,
                route: `/lesson/${lesson.id}`,
                trackId: lesson.track.id,
            })
            setBookmarked(true)
        }
        if (isAuthenticated) syncLocalProgressToCloud().catch(() => {})
    }

    if (loading) {
        return (
            <div className="py-12">
                <div className="container-app max-w-4xl">
                    <div className="skeleton h-8 w-64 mb-4" />
                    <div className="skeleton h-96 w-full" />
                </div>
            </div>
        )
    }

    if (missing) return <NotFound />

    if (!lesson) {
        return (
            <div className="py-12">
                <div className="container-app max-w-4xl text-center">
                    <h1 className="text-2xl font-bold text-dark-50 mb-4">We couldn't load this lesson</h1>
                    <p className="mx-auto mb-6 max-w-md text-sm leading-7 text-dark-300">
                        {loadError || 'Something went wrong. Please try again.'}
                    </p>
                    <Link to="/tracks#pathway-finder" className="btn-primary">Browse pathways</Link>
                </div>
            </div>
        )
    }

    const contentBlocks = lesson.contentBlocks || []
    const readingSections = contentBlocks.filter((block) => block.type === 'heading' || block.type === 'subheading').length
    const lessonPathItems = (lesson.topic.lessons || []).map((entry) => ({
        id: entry.id,
        title: entry.title,
        meta: `${entry.estMinutes || 0} min lesson`,
    }))

    return (
        <div className="section-padding animate-fade-slide-up">
            <div className="container-app max-w-6xl">
                <nav className="mb-6 text-sm">
                    <Link to={`/track/${lesson.track.slug}#topic-outline`} className="text-dark-400 hover:text-dark-200">
                        {lesson.track.title}
                    </Link>
                    <span className="mx-2 text-dark-600">/</span>
                    <Link to={`/topic/${lesson.topic.id}`} className="text-dark-400 hover:text-dark-200">
                        {lesson.topic.title}
                    </Link>
                    <span className="mx-2 text-dark-600">/</span>
                    <span className="text-dark-200">{lesson.title}</span>
                </nav>

                <section className="marketing-shell mb-8 px-6 py-8 sm:px-8 sm:py-10 lg:px-10">
                    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)] lg:items-start">
                        <div>
                            <span className="section-eyebrow">
                                <GraduationCap className="h-3.5 w-3.5" />
                                Guided lesson
                            </span>

                            <div className="mt-4 flex flex-wrap items-center gap-2">
                                <span className="badge badge-primary">{lesson.topic.ukLevel}</span>
                                <span className="badge badge-neutral">{lesson.topic.title}</span>
                            </div>

                            <h1 className="mt-4 text-3xl font-bold text-dark-50 sm:text-4xl lg:text-5xl">
                                {lesson.title}
                            </h1>
                            {lesson.summary && (
                                <p className="mt-4 max-w-3xl text-lg leading-8 text-dark-300">{lesson.summary}</p>
                            )}

                            <ListenButton lesson={lesson} />

                            <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                                <div className="learning-stat">
                                    <p className="learning-stat-label">Reading time</p>
                                    <p className="learning-stat-value">{lesson.estMinutes || 0}m</p>
                                    <p className="mt-2 flex items-center gap-2 text-sm text-dark-400"><Clock3 className="h-4 w-4 text-accent-300" /> Estimated pace</p>
                                </div>
                                <div className="learning-stat">
                                    <p className="learning-stat-label">Content blocks</p>
                                    <p className="learning-stat-value">{contentBlocks.length}</p>
                                    <p className="mt-2 text-sm text-dark-400">Structured reading units</p>
                                </div>
                                <div className="learning-stat">
                                    <p className="learning-stat-label">Sections</p>
                                    <p className="learning-stat-value">{readingSections}</p>
                                    <p className="mt-2 text-sm text-dark-400">Headings and subheadings</p>
                                </div>
                                <div className="learning-stat">
                                    <p className="learning-stat-label">Next step</p>
                                    <p className="learning-stat-value">Practice</p>
                                    <p className="mt-2 text-sm text-dark-400">Apply the lesson immediately</p>
                                </div>
                            </div>
                        </div>

                        <div className="editorial-panel p-6 lg:p-7">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-300">Study approach</p>
                            <h2 className="mt-3 text-2xl font-semibold text-dark-50">Read for understanding, then switch into retrieval.</h2>
                            <div className="mt-5 space-y-3 text-sm text-dark-300">
                                <div className="editorial-subpanel p-4">
                                    <div className="flex items-start gap-3">
                                        <NotebookPen className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary-300" />
                                        <div>
                                            <p className="font-semibold text-dark-100">Absorb the key idea</p>
                                            <p className="mt-1 text-dark-400">Use the headings, summaries, and callouts to focus on what matters.</p>
                                        </div>
                                    </div>
                                </div>
                                <div className="editorial-subpanel p-4">
                                    <div className="flex items-start gap-3">
                                        <ListChecks className="mt-0.5 h-5 w-5 flex-shrink-0 text-accent-300" />
                                        <div>
                                            <p className="font-semibold text-dark-100">Convert it to recall</p>
                                            <p className="mt-1 text-dark-400">Practice straight away so the lesson turns into durable memory.</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-6 flex flex-col gap-3">
                                <button type="button" onClick={handleCompleteLesson} className={completed ? 'btn-secondary w-full justify-center' : 'btn-primary w-full justify-center'}>
                                    <CheckCircle2 className="h-4 w-4" />
                                    {completed ? 'Lesson completed' : 'Mark lesson complete'}
                                </button>
                                <button type="button" onClick={handleBookmark} className="btn-ghost w-full justify-center" aria-pressed={bookmarked}>
                                    <Bookmark className="h-4 w-4" />
                                    {bookmarked ? 'Remove bookmark' : 'Bookmark lesson'}
                                </button>
                                <Link to={`/practice/${lesson.topic.id}`} className="btn-primary w-full justify-center">
                                    Practice this topic
                                    <Target className="h-4 w-4" />
                                </Link>
                                <Link to={`/topic/${lesson.topic.id}`} className="btn-ghost w-full justify-center">
                                    Back to topic
                                    <ArrowLeft className="h-4 w-4" />
                                </Link>
                            </div>
                        </div>
                    </div>
                </section>

                {saveMessage && (
                    <div className="progress-panel mb-6 text-sm text-dark-200" role="status" aria-live="polite">{saveMessage}</div>
                )}

                {!isAuthenticated && savedLessonCount >= 2 && (
                    <section className="progress-panel mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between" aria-label="Protect your progress">
                        <div>
                            <p className="font-semibold text-dark-50">You have completed {savedLessonCount} lessons.</p>
                            <p className="mt-1 text-sm text-dark-300">Your progress is saved on this device. An account can protect it and make it available on your other devices.</p>
                        </div>
                        <Link to="/signup" state={{ from: { pathname: `/lesson/${lesson.id}` } }} className="btn-secondary shrink-0">Protect my progress</Link>
                    </section>
                )}

                <div className="grid gap-8 xl:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)]">
                    {/* min-w-0: a grid item defaults to min-width:auto and refuses to
                        shrink below its content, pushing lesson text ~14px past the
                        viewport on narrow phones where it is then clipped by the
                        layout's overflow-x-hidden. The xl track uses minmax(0,…) for
                        the same reason. */}
                    <section className="lesson-content-shell min-w-0">
                        {contentBlocks.some((block) => block.type === 'code' && block.run) && canRunPython() && (
                            <div className="lesson-callout border-accent-500/30 bg-accent-500/10">
                                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-dark-100">
                                    <Play className="h-4 w-4 text-accent-300" aria-hidden="true" /> You can run the programs in this lesson
                                </div>
                                <p className="leading-7 text-dark-200">Press Run under a program to see what it prints, or change it first and try your own ideas. The first run downloads about 6 MB. Nothing you type here is saved or sent anywhere.</p>
                            </div>
                        )}
                        {contentBlocks.length > 0 ? (
                            contentBlocks.map((block, index) => <LessonBlock key={index} block={block} index={index} />)
                        ) : (
                            <div className="py-12 text-center">
                                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary-500/12 text-primary-300">
                                    <BookOpenCheck className="h-7 w-7" />
                                </div>
                                <h2 className="mt-6 text-xl font-semibold text-dark-200 mb-4">Content Coming Soon</h2>
                                <p className="text-dark-400">This lesson is being developed. Check back soon!</p>
                            </div>
                        )}
                    </section>

                    <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
                        <LearningPathPanel
                            eyebrow="Topic map"
                            title="Keep your place in the sequence"
                            description="Move through the topic in order, or jump back to earlier lessons if you need a refresher."
                            items={lessonPathItems}
                            currentId={lesson.id}
                            getHref={(entry) => `/lesson/${entry.id}`}
                        />

                        <div className="progress-panel">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-300">Lesson at a glance</p>
                            <div className="mt-4 space-y-4">
                                <div className="flex items-start gap-3">
                                    <Clock3 className="mt-0.5 h-5 w-5 flex-shrink-0 text-accent-300" />
                                    <div>
                                        <p className="font-semibold text-dark-100">{lesson.estMinutes || 0} minute read</p>
                                        <p className="mt-1 text-sm text-dark-400">Designed to fit a focused study session.</p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-3">
                                    <NotebookPen className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary-300" />
                                    <div>
                                        <p className="font-semibold text-dark-100">{contentBlocks.length} content blocks</p>
                                        <p className="mt-1 text-sm text-dark-400">Headings, notes, and examples arranged for faster scanning.</p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-3">
                                    <Target className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary-300" />
                                    <div>
                                        <p className="font-semibold text-dark-100">Follow with practice</p>
                                        <p className="mt-1 text-sm text-dark-400">The best time to test recall is immediately after reading.</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="progress-panel">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dark-500">Navigation</p>
                            <div className="mt-4 flex flex-col gap-3">
                                {lesson.topic.previousLesson && (
                                    <Link to={`/lesson/${lesson.topic.previousLesson.id}`} className="btn-secondary w-full justify-center">
                                        <ArrowLeft className="h-4 w-4" />
                                        Previous lesson
                                    </Link>
                                )}
                                {lesson.topic.nextLesson && (
                                    <Link to={`/lesson/${lesson.topic.nextLesson.id}`} className="btn-secondary w-full justify-center">
                                        Next lesson
                                        <ArrowRight className="h-4 w-4" />
                                    </Link>
                                )}
                                <Link to={`/topic/${lesson.topic.id}`} className="btn-secondary w-full justify-center">
                                    Topic overview
                                </Link>
                                <Link to={`/practice/${lesson.topic.id}`} className="btn-primary w-full justify-center">
                                    Practice questions
                                    <ArrowRight className="h-4 w-4" />
                                </Link>
                            </div>
                        </div>
                    </aside>
                </div>

                <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        <Link to={`/topic/${lesson.topic.id}`} className="btn-ghost">
                            <ArrowLeft className="h-4 w-4" />
                            Back to topic
                        </Link>
                        {lesson.topic.previousLesson && (
                            <Link to={`/lesson/${lesson.topic.previousLesson.id}`} className="btn-secondary">
                                <ArrowLeft className="h-4 w-4" />
                                Previous lesson
                            </Link>
                        )}
                    </div>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        {lesson.topic.nextLesson ? (
                            <Link to={`/lesson/${lesson.topic.nextLesson.id}`} className="btn-secondary">
                                Next lesson
                                <ArrowRight className="h-4 w-4" />
                            </Link>
                        ) : null}
                        <Link to={`/practice/${lesson.topic.id}`} className="btn-primary">
                            Practice Questions
                            <ArrowRight className="h-4 w-4" />
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    )
}

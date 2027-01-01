import { useState, useEffect, useRef } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Bookmark, BookOpenCheck, CheckCircle2, Play, Target } from 'lucide-react'
import { api, getUserMessage } from '../lib/api'
import ListenButton from '../components/ListenButton'
import NotFound from './NotFound'
import LessonBlock from '../components/lesson/LessonBlock'
import { withAnswerSections } from '../lib/answerSections'
import { languageOf } from '../lib/languages'
import { recordUse } from '../lib/usage'
import { usePageSeo } from '../components/SEO'
import { lessonSeoTags } from '../lib/seo/meta'
import { useAuth } from '../context/AuthContext'
import { localLearnerProgressStore, syncLocalProgressToCloud } from '../lib/learnerProgress'
import { levelName } from '../lib/levels'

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
                    <Link to="/tracks#pathway-finder" className="btn-primary">Browse courses</Link>
                </div>
            </div>
        )
    }

    const contentBlocks = lesson.contentBlocks || []
    const runnable = contentBlocks.find((block) => block.type === 'code' && block.run)
    const topicLessons = lesson.topic.lessons || []
    const position = topicLessons.findIndex((entry) => entry.id === lesson.id)
    const { previousLesson, nextLesson } = lesson.topic
    const details = [
        position >= 0 && `Lesson ${position + 1} of ${topicLessons.length}`,
        `${lesson.estMinutes || 0} minute read`,
        // A lesson that says what each level needs has its own box for it.
        !contentBlocks.some((block) => block.type === 'levels') && levelName(lesson.topic.ukLevel),
    ].filter(Boolean).join(' · ')

    // One column, teaching first: everything the learner does afterwards sits
    // at the end, where they are when they have finished reading.
    return (
        <div className="py-6 sm:py-10 animate-fade-slide-up">
            <div className="container-app max-w-3xl">
                <nav className="mb-4 text-sm" aria-label="Breadcrumb">
                    <Link to={`/track/${lesson.track.slug}#topic-outline`} className="text-dark-400 hover:text-dark-200">
                        {lesson.track.title}
                    </Link>
                    <span className="mx-2 text-dark-600">/</span>
                    <Link to={`/topic/${lesson.topic.id}`} className="text-dark-400 hover:text-dark-200">
                        {lesson.topic.title}
                    </Link>
                </nav>

                <header className="mb-6 border-b border-dark-800 pb-4">
                    <h1 className="text-3xl font-bold text-dark-50 sm:text-4xl">{lesson.title}</h1>
                    <p className="mt-2 text-sm text-dark-300">{details}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                        <ListenButton lesson={lesson} className="" />
                        <button type="button" onClick={handleBookmark} className="btn-ghost min-h-11 px-3" aria-pressed={bookmarked}>
                            <Bookmark className={`h-4 w-4 ${bookmarked ? 'fill-current' : ''}`} aria-hidden="true" />
                            {bookmarked ? 'Remove bookmark' : 'Bookmark'}
                        </button>
                    </div>
                </header>

                {/* min-w-0 stops wide content, such as a table or a program,
                    pushing lesson text past the edge of a narrow phone. */}
                <section className="lesson-content-shell min-w-0">
                    {runnable && languageOf(runnable.language).canRun() && (
                        <div className="lesson-callout border-accent-500/30 bg-accent-500/10">
                            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-dark-100">
                                <Play className="h-4 w-4 text-accent-300" aria-hidden="true" /> You can run the programs in this lesson
                            </div>
                            <p className="leading-7 text-dark-200">Press Run under a program to see what it prints, or change it first and try your own ideas. {languageOf(runnable.language).firstRun} Nothing you type here is saved or sent anywhere.</p>
                        </div>
                    )}
                    {contentBlocks.length > 0 ? (
                        withAnswerSections(contentBlocks).map(({ block, index, answers }) => (answers ? (
                            <details key={`${lesson.id}-${index}`} data-answers className="group mb-6 rounded-[1.5rem] border border-dark-800/80 bg-dark-900/60 px-5">
                                <summary className="flex min-h-14 cursor-pointer list-none flex-wrap items-center justify-between gap-x-4 py-3 [&::-webkit-details-marker]:hidden">
                                    <h2 className="text-lg font-semibold text-dark-50">{block.content}</h2>
                                    <span className="text-sm text-primary-300 underline underline-offset-4"><span className="group-open:hidden">Show the answers</span><span className="hidden group-open:inline">Hide the answers</span></span>
                                </summary>
                                <div className="border-t border-dark-800/80 pt-4">
                                    {answers.map((part) => <LessonBlock key={part.index} block={part.block} index={part.index} lessonId={lesson.id} />)}
                                </div>
                            </details>
                        ) : <LessonBlock key={index} block={block} index={index} lessonId={lesson.id} />))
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

                <section className="mt-10 border-t border-dark-800 pt-6" aria-label="Finish this lesson">
                    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                        <button type="button" onClick={handleCompleteLesson} className={completed ? 'btn-secondary min-h-12 justify-center' : 'btn-primary min-h-12 justify-center'}>
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            {completed ? 'Lesson completed' : 'Mark lesson complete'}
                        </button>
                        {nextLesson && (
                            <Link to={`/lesson/${nextLesson.id}`} className={completed ? 'btn-primary min-h-12 justify-center' : 'btn-secondary min-h-12 justify-center'}>
                                Next lesson
                                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                        )}
                        <Link to={`/practice/${lesson.topic.id}`} className="btn-secondary min-h-12 justify-center">
                            Practice this topic
                            <Target className="h-4 w-4" aria-hidden="true" />
                        </Link>
                    </div>

                    {saveMessage && (
                        <div className="progress-panel mt-4 text-sm text-dark-200" role="status" aria-live="polite">{saveMessage}</div>
                    )}

                    {!isAuthenticated && savedLessonCount >= 2 && (
                        <div className="progress-panel mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between" role="region" aria-label="Protect your progress">
                            <div>
                                <p className="font-semibold text-dark-50">You have completed {savedLessonCount} lessons.</p>
                                <p className="mt-1 text-sm text-dark-300">Your progress is saved on this device. An account can protect it and make it available on your other devices.</p>
                            </div>
                            <Link to="/signup" state={{ from: { pathname: `/lesson/${lesson.id}` } }} className="btn-secondary shrink-0">Protect my progress</Link>
                        </div>
                    )}

                    <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1">
                        {previousLesson && (
                            <Link to={`/lesson/${previousLesson.id}`} className="inline-flex min-h-11 items-center gap-2 font-medium text-primary-300 hover:text-primary-200">
                                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                                Previous lesson
                            </Link>
                        )}
                        <Link to={`/topic/${lesson.topic.id}`} className="inline-flex min-h-11 items-center font-medium text-primary-300 hover:text-primary-200">
                            All lessons in this topic
                        </Link>
                    </div>
                </section>
            </div>
        </div>
    )
}

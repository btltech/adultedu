import { useState, useEffect } from 'react'
import { useParams, Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Award, CheckCircle2, Lock, Target } from 'lucide-react'
import { getTrack, getProgressDetail, recordOnboardingOutcome, getUserMessage } from '../lib/api'
import { topicLevels } from '../lib/levels'
import NotFound from './NotFound'
import { formatLessonTime } from '../lib/studyTime'
import { useAuth } from '../context/AuthContext'
import DiagnosticModal from '../components/diagnostic/DiagnosticModal'
import { AI_ROUTE, getPathwayGuidance, isAiCourse } from '../lib/pathwayGuidance'
import { usePageSeo } from '../components/SEO'
import { trackSeoTags } from '../lib/seo/meta'
import { localLearnerProgressStore } from '../lib/learnerProgress'
import { MOCK_COURSES } from '../lib/mockExams'

function getNextStepValue(nextStep) {
    if (nextStep.slug) return nextStep.slug
    if (nextStep.href) {
        return nextStep.href
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || 'next-step'
    }

    return nextStep.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'next-step'
}

function getNextStepHref(nextStep) {
    if (nextStep.href) return nextStep.href
    if (nextStep.slug) return `/track/${nextStep.slug}`
    return null
}

function TopicCard({ topic, index, progress }) {
    const lessonsCount = topic.lessons?.length || 0
    const questionCount = topic.questionCount || 0
    const hasContent = lessonsCount > 0 || questionCount > 0
    const outcomes = Array.isArray(topic.outcomes) ? topic.outcomes.slice(0, 2) : []
    const level = topicLevels(topic)

    const CardWrapper = hasContent ? Link : 'div'
    const cardProps = hasContent ? { to: `/topic/${topic.id}` } : {}

    return (
        <CardWrapper
            {...cardProps}
            className={`group flex items-center gap-4 rounded-2xl border border-dark-800/80 bg-dark-900/60 p-4 transition-colors sm:p-5 ${hasContent ? 'hover:border-primary-400' : 'cursor-not-allowed opacity-55'}`}
        >
            <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center self-start rounded-xl font-semibold ${hasContent ? 'bg-primary-500/20 text-primary-300' : 'bg-dark-700 text-dark-500'}`}>
                {index + 1}
            </span>

            <div className="min-w-0 flex-grow">
                <h3 className="text-lg font-semibold text-dark-50 group-hover:text-primary-300">{topic.title}</h3>
                {topic.description && <p className="mt-1 text-sm leading-6 text-dark-300">{topic.description}</p>}
                {outcomes.length > 0 && (
                    <ul className="mt-2 space-y-1 text-sm leading-6 text-dark-300">
                        {outcomes.map((outcome) => (
                            <li key={outcome.code} className="flex gap-2">
                                <CheckCircle2 className="mt-1 h-4 w-4 flex-shrink-0 text-accent-300" aria-hidden="true" />
                                <span className="line-clamp-2">{outcome.description}</span>
                            </li>
                        ))}
                    </ul>
                )}
                <p className="mt-2 text-sm text-dark-400">
                    {[`${lessonsCount} lesson${lessonsCount === 1 ? '' : 's'}`, `${questionCount} question${questionCount === 1 ? '' : 's'}`, level].filter(Boolean).join(' · ')}
                </p>

                {progress && (
                    <div className="mt-3">
                        <div className="mb-1 flex justify-between text-xs">
                            <span className={progress.percentage >= 80 ? 'font-medium text-emerald-500' : 'text-dark-400'}>
                                {progress.percentage >= 80 ? 'Mastered' : `${progress.percentage}% mastered`}
                            </span>
                            <span className="text-dark-500">{progress.correctCount}/{progress.totalQuestions} correct</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-dark-700">
                            <div
                                className={`h-full rounded-full transition-all duration-500 ${progress.percentage >= 80 ? 'bg-emerald-500' : 'bg-primary-500'}`}
                                style={{ width: `${progress.percentage}%` }}
                            />
                        </div>
                    </div>
                )}
            </div>

            {hasContent
                ? <ArrowRight className="h-5 w-5 flex-shrink-0 text-primary-300" aria-hidden="true" />
                : <Lock className="h-5 w-5 flex-shrink-0 text-dark-500" aria-hidden="true" />}
        </CardWrapper>
    )
}

export default function TrackDetail() {
    const { slug } = useParams()
    const { isAuthenticated, user, checkAuth } = useAuth()
    const navigate = useNavigate()
    const location = useLocation()

    const [track, setTrack] = useState(null)
    const [progressData, setProgressData] = useState(null)
    const [deviceProgress, setDeviceProgress] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [missing, setMissing] = useState(false)
    const [confidenceAfter, setConfidenceAfter] = useState(4)
    const [nextStepChoice, setNextStepChoice] = useState('')
    const [savingOutcome, setSavingOutcome] = useState(false)
    const [outcomeError, setOutcomeError] = useState('')
    const [outcomeSaved, setOutcomeSaved] = useState(false)

    usePageSeo(trackSeoTags(track))

    useEffect(() => {
        async function fetchTrack() {
            try {
                const data = await getTrack(slug)
                setTrack(data)
                setDeviceProgress(await localLearnerProgressStore.getPathwayProgress(data.id))

                // Fetch progress if logged in
                if (isAuthenticated) {
                    try {
                        const prog = await getProgressDetail(slug)
                        setProgressData(prog)
                    } catch (e) {
                        // Ignore 403 (not enrolled) or 404
                        console.log('Progress fetch skipped/failed', e)
                    }
                }
            } catch (err) {
                // See Lesson.jsx: only a 404 means the pathway is really gone.
                if (err.status === 404) setMissing(true)
                else setError(getUserMessage(err, "We couldn't load this course."))
            } finally {
                setLoading(false)
            }
        }
        fetchTrack()
    }, [slug, isAuthenticated])

    const [showDiagnostic, setShowDiagnostic] = useState(false)

    useEffect(() => {
        if (!isAuthenticated || !location.state?.openDiagnostic) return
        setShowDiagnostic(true)
        navigate(`/track/${slug}`, { replace: true, state: null })
    }, [isAuthenticated, location.state, navigate, slug])

    useEffect(() => {
        if (!track || !location.hash) return
        let targetId
        try {
            targetId = decodeURIComponent(location.hash.slice(1))
        } catch {
            return
        }
        const target = document.getElementById(targetId)
        target?.scrollIntoView({ block: 'start' })
    }, [location.hash, track])

    useEffect(() => {
        if (!track) return

        const savedOutcome = user?.onboarding?.completedTrack?.slug === slug ? user.onboarding : null
        if (savedOutcome?.confidenceAfter) {
            setConfidenceAfter(savedOutcome.confidenceAfter)
        }

        if (savedOutcome?.nextStepChoice) {
            setNextStepChoice(savedOutcome.nextStepChoice)
            return
        }

        const defaultNextStep = getPathwayGuidance(track).nextSteps[0]
        if (defaultNextStep) {
            setNextStepChoice((currentValue) => currentValue || getNextStepValue(defaultNextStep))
        }
    }, [track, user, slug])

    const handleStartDiagnostic = () => {
        if (!isAuthenticated) {
            navigate('/login', { state: { from: { pathname: `/track/${slug}`, state: { openDiagnostic: true } } } })
            return
        }
        setShowDiagnostic(true)
    }

    const handleDiagnosticComplete = (results) => {
        console.log('Diagnostic complete:', results)
        // Refresh the page to show updated recommended level
        window.location.reload()
    }

    if (loading) {
        return (
            <div className="py-12">
                <div className="container-app">
                    <div className="skeleton mb-6 h-5 w-64 max-w-full" />
                    <div className="skeleton mb-8 h-96 w-full rounded-3xl" />
                    {[1, 2, 3, 4].map((item) => <div key={item} className="skeleton mb-3 h-28 w-full rounded-2xl" />)}
                </div>
            </div>
        )
    }

    if (missing) return <NotFound />

    if (error || !track) {
        return (
            <div className="py-12">
                <div className="container-app text-center">
                    <h1 className="text-2xl font-bold text-dark-50 mb-4">We couldn't load this course</h1>
                    <p className="text-dark-400 mb-6">{error || 'Something went wrong. Please try again.'}</p>
                    <Link to="/tracks#pathway-finder" className="btn-primary">
                        View all tracks
                    </Link>
                </div>
            </div>
        )
    }

    const totalLessons = track.topics.reduce((sum, t) => sum + t.lessons.length, 0)
    const totalQuestions = track.topics.reduce((sum, t) => sum + t.questionCount, 0)
    const lessonTime = formatLessonTime(track.estimatedMinutes)
    const deviceCompletedLessons = deviceProgress?.completedLessonIds?.length || 0
    const deviceProgressPercent = totalLessons > 0
        ? Math.min(100, Math.round((deviceCompletedLessons / totalLessons) * 100))
        : (deviceProgress ? 0 : null)
    const progressPercent = progressData?.overall?.percentage ?? deviceProgressPercent
    const trackMastered = !!progressData?.overall?.isMastered
    const topicsMastered = progressData?.topicsMastered ?? 0
    const topicsTotal = progressData?.topics?.length ?? 0
    const certificate = progressData?.certificate
    const pathwayGuidance = getPathwayGuidance(track)
    const nextCourses = pathwayGuidance.nextSteps.filter((nextStep) => getNextStepHref(nextStep) && nextStep.slug !== slug)
    const savedOutcome = user?.onboarding?.completedTrack?.slug === slug ? user.onboarding : null
    const isSavedStartingPathway = user?.onboarding?.selectedTrack?.slug === slug
    const baselineConfidence = Number(user?.onboarding?.confidenceBefore || 0) || null
    const recommendedTopic = track.topics.find((topic) => {
        const topicProgress = progressData?.topics?.find((entry) => entry.id === topic.id)
        const hasContent = topic.lessons.length > 0 || topic.questionCount > 0
        return hasContent && (!topicProgress || !topicProgress.isMastered)
    }) || track.topics.find((topic) => topic.lessons.length > 0 || topic.questionCount > 0) || null

    const handleSaveOutcome = async (event) => {
        event.preventDefault()
        setSavingOutcome(true)
        setOutcomeError('')

        try {
            await recordOnboardingOutcome({
                trackSlug: slug,
                confidenceAfter,
                nextStepChoice,
            })
            setOutcomeSaved(true)
            await checkAuth()
        } catch (err) {
            setOutcomeError(err.message || 'Unable to save course outcome right now.')
        } finally {
            setSavingOutcome(false)
        }
    }

    return (
        <div className="py-6 sm:py-12">
            <DiagnosticModal
                trackSlug={slug}
                trackTitle={track.title}
                isOpen={showDiagnostic}
                onClose={() => setShowDiagnostic(false)}
                onComplete={handleDiagnosticComplete}
            />

            <div className="container-app">
                <nav className="mb-6 text-sm" aria-label="Breadcrumb">
                    <Link to="/tracks#pathway-finder" className="text-dark-300 underline hover:text-dark-100">Courses</Link>
                    <span className="mx-2 text-dark-600">/</span>
                    <span className="text-dark-200">{track.title}</span>
                </nav>

                <div className="marketing-shell mb-6 px-5 py-5 sm:mb-8 sm:px-8 sm:py-9">
                    <div className="relative z-10 grid gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)] lg:items-start">
                        <div>
                            <h1 className="text-3xl font-bold text-dark-50 lg:text-5xl">{track.title}</h1>
                            <p className="mt-4 max-w-2xl text-lg leading-8 text-dark-300">{track.description}</p>
                            <p className="mt-3 text-sm text-dark-200">
                                {track.topics.length} topics · {totalLessons} lessons · {totalQuestions} questions
                                {track.estimatedMinutes > 0 && ` · about ${lessonTime} of lessons`}
                            </p>

                            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                                {recommendedTopic && (
                                    <Link to={`/topic/${recommendedTopic.id}`} className="btn-primary px-6 py-3 text-base">
                                        {progressPercent ? 'Carry on with' : 'Start with'} {recommendedTopic.title}
                                        <ArrowRight className="h-4 w-4 flex-shrink-0" />
                                    </Link>
                                )}
                                {slug === 'life-in-the-uk-test' && <Link to="/life-in-the-uk-test" className="btn-secondary px-6 py-3 text-base">Take the free mock test</Link>}
                                {slug === 'essential-digital-skills' && <Link to="/digital-skills" className="btn-secondary px-6 py-3 text-base">See the skills checklist</Link>}
                                {MOCK_COURSES.has(slug) && <Link to={`/mock-exams?course=${slug}`} className="btn-secondary px-6 py-3 text-base">See the timed mock exams</Link>}
                            </div>

                            <p className="mt-3 text-sm text-dark-300">
                                Not sure where to begin?{' '}
                                <button type="button" onClick={handleStartDiagnostic} className="inline-flex min-h-11 items-center font-medium text-primary-300 underline underline-offset-4 hover:text-primary-200">Check my level</button>
                                {!isAuthenticated && ' (needs a free account, to save the result)'}
                            </p>

                            {isSavedStartingPathway && (
                                <p className="mt-5 flex items-center gap-2 text-sm text-primary-200">
                                    <Target className="h-4 w-4" aria-hidden="true" />
                                    This is the course you saved as your starting point.
                                </p>
                            )}
                        </div>

                        <div className="space-y-5 empty:hidden">
                            {progressPercent > 0 && (
                                <div className="progress-panel space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-sm font-semibold text-dark-100">Your progress</span>
                                        {trackMastered && (
                                            <span className="badge badge-primary text-xs">Mastered</span>
                                        )}
                                    </div>
                                    <div className="h-2 bg-dark-800 rounded-full overflow-hidden">
                                        <div
                                            className={`h-full rounded-full transition-all ${trackMastered ? 'bg-emerald-500' : 'bg-primary-500'}`}
                                            style={{ width: `${Math.min(100, progressPercent)}%` }}
                                        />
                                    </div>
                                    <div className="flex justify-between text-xs text-dark-400">
                                        <span>{progressData ? `${topicsMastered} / ${topicsTotal} topics mastered` : `${deviceCompletedLessons} / ${totalLessons} lessons completed on this device`}</span>
                                        <span>{progressPercent}%</span>
                                    </div>

                                    {certificate?.awarded && (
                                        <div className="mt-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                                            <div className="flex items-center gap-2 font-semibold text-emerald-100">
                                                <Award className="h-4 w-4" />
                                                Certificate ready
                                            </div>
                                            <p className="mt-2">{certificate.title}</p>
                                            {certificate.downloadPath && (
                                                <a className="mt-2 inline-flex items-center gap-1 underline" href={certificate.downloadPath}>Download</a>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}

                            {trackMastered && isAuthenticated && (
                                <form onSubmit={handleSaveOutcome} className="progress-panel space-y-4">
                                    <div>
                                        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-accent-300">Well done</p>
                                        <h3 className="mt-2 text-lg font-semibold text-dark-50">What will you do next?</h3>
                                        <p className="mt-2 text-sm leading-7 text-dark-300">This is optional. It is saved with your progress.</p>
                                    </div>

                                    <div>
                                        <p className="text-sm font-semibold text-dark-100">How confident do you feel now? (1 is low, 5 is high)</p>
                                        <div className="mt-3 grid grid-cols-5 gap-2">
                                            {[1, 2, 3, 4, 5].map((value) => (
                                                <button
                                                    key={value}
                                                    type="button"
                                                    onClick={() => setConfidenceAfter(value)}
                                                    className={`rounded-2xl border px-3 py-3 text-sm font-medium transition-colors ${confidenceAfter === value
                                                        ? 'border-primary-500 bg-primary-500/15 text-primary-100'
                                                        : 'border-dark-700 bg-dark-900/70 text-dark-300 hover:border-dark-600 hover:text-dark-100'
                                                        }`}
                                                >
                                                    {value}
                                                </button>
                                            ))}
                                        </div>
                                        {baselineConfidence ? (
                                            <p className="mt-2 text-xs text-dark-500">When you started, you said {baselineConfidence} out of 5.</p>
                                        ) : null}
                                    </div>

                                    <div>
                                        <p className="text-sm font-semibold text-dark-100">Your next step</p>
                                        <div className="mt-3 space-y-3">
                                            {pathwayGuidance.nextSteps.map((nextStep) => {
                                                const value = getNextStepValue(nextStep)
                                                return (
                                                    <button
                                                        key={nextStep.title}
                                                        type="button"
                                                        onClick={() => setNextStepChoice(value)}
                                                        className={`w-full rounded-2xl border p-4 text-left transition-colors ${nextStepChoice === value
                                                            ? 'border-primary-500 bg-primary-500/12'
                                                            : 'border-dark-700 bg-dark-900/60 hover:border-dark-600'
                                                            }`}
                                                    >
                                                        <p className="font-medium text-dark-100">{nextStep.title}</p>
                                                        {nextStep.description && (
                                                            <p className="mt-2 text-sm leading-7 text-dark-400">{nextStep.description}</p>
                                                        )}
                                                    </button>
                                                )
                                            })}
                                        </div>
                                    </div>

                                    {(savedOutcome || outcomeSaved) && (
                                        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-100">
                                            <p className="font-semibold">Saved</p>
                                            <p className="mt-2 leading-7 text-emerald-100/90">
                                                {savedOutcome?.confidenceChange !== null && savedOutcome?.confidenceChange !== undefined
                                                    ? `Confidence change saved: ${savedOutcome.confidenceChange > 0 ? '+' : ''}${savedOutcome.confidenceChange}.`
                                                    : 'Your answers have been saved.'}
                                            </p>
                                        </div>
                                    )}

                                    {outcomeError && (
                                        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
                                            {outcomeError}
                                        </div>
                                    )}

                                    <button
                                        type="submit"
                                        disabled={savingOutcome || !nextStepChoice}
                                        className="btn-primary w-full justify-center disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        {savingOutcome ? 'Saving…' : 'Save'}
                                        <ArrowRight className="h-4 w-4" />
                                    </button>
                                </form>
                            )}

                        </div>
                    </div>
                </div>

                <div id="topic-outline" className="scroll-mt-24">
                    <h2 className="mb-5 text-2xl font-bold text-dark-50">Topics</h2>
                    <div className="space-y-3">
                        {track.topics.map((topic, index) => (
                            <TopicCard
                                key={topic.id}
                                topic={topic}
                                index={index}
                                progress={progressData?.topics?.find(t => t.id === topic.id)}
                            />
                        ))}
                    </div>
                </div>

                {isAiCourse(slug) && (
                    <section className="mt-10" aria-labelledby="ai-route">
                        <h2 id="ai-route" className="text-xl font-semibold text-dark-50">The AI courses, step by step</h2>
                        <p className="mt-2 leading-7 text-dark-300">Start where it suits you. Skip a step if you already know it.</p>
                        <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {AI_ROUTE.map((step, index) => (
                                <li key={step.slug} className={`rounded-2xl border p-4 ${step.slug === slug ? 'border-primary-400 bg-primary-500/15' : 'border-dark-700 bg-dark-900/40'}`}>
                                    <p className="text-sm text-dark-300">Step {index + 1}{step.slug === slug ? ': you are here' : ''}</p>
                                    {step.slug === slug
                                        ? <p className="flex min-h-11 items-center font-semibold text-dark-50" aria-current="page">{step.title}</p>
                                        : <Link to={`/track/${step.slug}`} className="inline-flex min-h-11 items-center font-semibold text-primary-300 hover:text-primary-200">{step.title}</Link>}
                                    <p className="leading-7 text-dark-300">{step.note}</p>
                                </li>
                            ))}
                        </ol>
                    </section>
                )}

                <section className="mt-10 grid gap-8 text-dark-300 md:grid-cols-2" aria-label="About this course">
                    <div>
                        <h2 className="text-xl font-semibold text-dark-50">Who it is for</h2>
                        <p className="mt-2 leading-7">{pathwayGuidance.audience}</p>
                        <p className="mt-4 text-sm leading-6 text-dark-400">AdultEdu is independent. This course helps you learn and prepare. It is not a qualification, and no exam board has approved it.</p>
                    </div>
                    {nextCourses.length > 0 && (
                        <div>
                            <h2 className="text-xl font-semibold text-dark-50">What to do next</h2>
                            <ul className="mt-2 space-y-1">
                                {nextCourses.map((nextStep) => (
                                    <li key={nextStep.title}>
                                        <Link to={getNextStepHref(nextStep)} className="inline-flex min-h-11 items-center gap-2 font-medium text-primary-300 hover:text-primary-200">{nextStep.title}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </section>
            </div>
        </div>
    )
}

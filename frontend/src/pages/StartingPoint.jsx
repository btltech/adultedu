import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
    ArrowRight,
    BookOpenCheck,
    BriefcaseBusiness,
    Building2,
    CheckCircle2,
    Clock3,
    Code2,
    Compass,
    GraduationCap,
    ShieldCheck,
} from 'lucide-react'
import {
    checkHealth,
    completeOnboarding,
    getOnboardingRecommendation,
    getOnboardingStatus,
} from '../lib/api'
import { formatLessonTime } from '../lib/studyTime'
import { useAuth } from '../context/AuthContext'
import DiagnosticModal from '../components/diagnostic/DiagnosticModal'
import { getPathwayGuidance } from '../lib/pathwayGuidance'
import { frameworkLabel } from '../lib/curriculumTaxonomy'

const GOAL_OPTIONS = [
    {
        key: 'digital-confidence',
        title: 'Digital Confidence',
        description: 'New to computers or the internet? Start with simple everyday tasks.',
        icon: ShieldCheck,
    },
    {
        key: 'essential-digital-skills',
        title: 'Essential Digital Skills',
        description: 'Forms, email, staying safe online and using computers at work.',
        icon: BookOpenCheck,
    },
    {
        key: 'life-in-the-uk',
        title: 'Life in the UK',
        description: 'Get ready for the Life in the UK test.',
        icon: Compass,
    },
    {
        key: 'employability-skills',
        title: 'Employability Skills',
        description: 'Writing, office software and everyday skills for work.',
        icon: BriefcaseBusiness,
    },
    {
        key: 'tech-foundations',
        title: 'Tech Foundations',
        description: 'Start coding, or learn about AI, one step at a time.',
        icon: Code2,
    },
    {
        key: 'qualification-prep',
        title: 'Qualification Preparation',
        description: 'Get ready for GCSEs, Functional Skills or A-Level Maths.',
        icon: GraduationCap,
    },
]

const EXAM_GOAL = 'qualification-prep'
const NOT_SURE = 'not-sure'

const SUBJECT_OPTIONS = [
    { key: 'maths', label: 'Maths' },
    { key: 'english', label: 'English' },
    { key: 'biology', label: 'Biology' },
    { key: 'chemistry', label: 'Chemistry' },
    { key: 'physics', label: 'Physics' },
    { key: 'computer-science', label: 'Computer Science' },
    { key: 'history', label: 'History' },
    { key: 'geography', label: 'Geography' },
    { key: NOT_SURE, label: 'Not sure yet' },
]

const CONFIDENCE_OPTIONS = [
    { value: 1, label: 'Very low', description: 'I need a calm, guided first step.' },
    { value: 2, label: 'Low', description: 'I can start, but I need clear support.' },
    { value: 3, label: 'Building', description: 'I am ready to learn step by step.' },
    { value: 4, label: 'Fairly confident', description: 'I know some of this already.' },
    { value: 5, label: 'Ready to stretch', description: 'I am comfortable starting with more depth.' },
]

const WEEKLY_TIME_OPTIONS = [
    { key: 'light', label: '30 to 60 minutes', description: 'Short weekly study blocks.' },
    { key: 'steady', label: '1 to 3 hours', description: 'A manageable weekly routine.' },
    { key: 'focused', label: '3+ hours', description: 'Room to go further.' },
]

const REFERRAL_OPTIONS = [
    { key: 'self', label: 'I found AdultEdu myself' },
    { key: 'library', label: 'Library or community digital support' },
    { key: 'council', label: 'Council or adult learning team' },
    { key: 'charity', label: 'Charity or community organisation' },
    { key: 'provider', label: 'Training provider or college' },
    { key: 'employability', label: 'Jobcentre or employability support' },
    { key: 'friend-family', label: 'Friend, family, or local contact' },
    { key: 'other', label: 'Other' },
]

function ChoiceCard({ active, icon: Icon, title, description, onClick }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={active}
            className={`feature-panel flex items-start gap-4 !p-4 text-left transition-all sm:block sm:!p-6 ${active ? 'border-primary-500/40 bg-primary-500/10 ring-2 ring-primary-500/25' : ''}`}
        >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-500/12 text-primary-300">
                <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="block">
                <span className="block text-base font-semibold text-dark-50 sm:mt-5 sm:text-lg">{title}</span>
                <span className="mt-1 block text-sm leading-6 text-dark-300 sm:mt-2">{description}</span>
            </span>
        </button>
    )
}

function ConfidenceCard({ active, option, onClick }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={active}
            className={`rounded-2xl border px-4 py-3 text-left sm:py-4 transition-all ${active
                ? 'border-primary-500/40 bg-primary-500/10 ring-2 ring-primary-500/25'
                : 'border-dark-800/80 bg-dark-900/60 hover:border-dark-600'
                }`}
        >
            <p className="text-sm font-semibold text-dark-100">{option.label}</p>
            <p className="mt-1 text-sm leading-6 text-dark-400">{option.description}</p>
        </button>
    )
}

function TimeCard({ active, option, onClick }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={active}
            className={`rounded-2xl border px-4 py-3 text-left sm:py-4 transition-all ${active
                ? 'border-accent-500/40 bg-accent-500/10 ring-2 ring-accent-500/20'
                : 'border-dark-800/80 bg-dark-900/60 hover:border-dark-600'
                }`}
        >
            <p className="text-sm font-semibold text-dark-100">{option.label}</p>
            <p className="mt-1 text-sm leading-6 text-dark-400">{option.description}</p>
        </button>
    )
}

function PathwayCard({ pathway, featured = false, current = false, busy = false, onChoose, onDiagnostic }) {
    if (!pathway) return null

    const guidance = getPathwayGuidance(pathway)
    const primaryFramework = frameworkLabel(pathway.framework || pathway.frameworks?.[0]?.slug)

    return (
        <div className={`editorial-panel p-6 ${featured ? 'border-primary-500/30 bg-primary-500/8' : ''}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.08em] text-dark-500">
                        {featured ? 'Start here' : 'Another good choice'}
                    </p>
                    <h3 className="mt-2 text-2xl font-semibold text-dark-50">{pathway.title}</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                    {primaryFramework && <span className="badge badge-primary">{primaryFramework}</span>}
                    {pathway.learningGoal && <span className="badge badge-neutral">{pathway.learningGoal}</span>}
                    {current && <span className="badge badge-neutral">Saved route</span>}
                </div>
            </div>

            <p className="mt-4 text-sm leading-7 text-dark-300">{pathway.description}</p>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-dark-800/80 bg-dark-900/60 p-4">
                    <p className="learning-stat-label">Study time</p>
                    <p className="mt-2 flex items-center gap-2 text-sm font-medium text-dark-100">
                        <Clock3 className="h-4 w-4 text-accent-300" />
                        {formatLessonTime(pathway.expectedStudyMinutes)}
                    </p>
                </div>
                <div className="rounded-2xl border border-dark-800/80 bg-dark-900/60 p-4">
                    <p className="learning-stat-label">Practice</p>
                    <p className="mt-2 text-sm font-medium text-dark-100">{pathway.questionCount || 0} questions</p>
                </div>
                <div className="rounded-2xl border border-dark-800/80 bg-dark-900/60 p-4">
                    <p className="learning-stat-label">Pace</p>
                    <p className="mt-2 text-sm font-medium capitalize text-dark-100">{pathway.expectedStudyBand || 'tbd'}</p>
                </div>
            </div>

            {Array.isArray(pathway.reasons) && pathway.reasons.length > 0 && (
                <div className="mt-5 rounded-2xl border border-dark-800/80 bg-dark-900/60 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.08em] text-dark-500">Why this fits</p>
                    <ul className="mt-3 space-y-2 text-sm text-dark-300">
                        {pathway.reasons.map((reason) => (
                            <li key={reason} className="flex gap-2">
                                <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent-300" />
                                <span>{reason}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <div className="mt-5 grid gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-dark-800/80 bg-dark-900/60 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.08em] text-dark-500">What it helps with</p>
                    <ul className="mt-3 space-y-2 text-sm text-dark-300">
                        {guidance.outcomes.slice(0, 2).map((outcome) => (
                            <li key={outcome} className="flex gap-2">
                                <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent-300" />
                                <span>{outcome}</span>
                            </li>
                        ))}
                    </ul>
                </div>
                <div className="rounded-2xl border border-dark-800/80 bg-dark-900/60 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.08em] text-dark-500">What this can lead to next</p>
                    <ul className="mt-3 space-y-2 text-sm text-dark-300">
                        {guidance.nextSteps.slice(0, 2).map((nextStep) => (
                            <li key={nextStep.title} className="flex gap-2">
                                <ArrowRight className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary-300" />
                                <span>{nextStep.title}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <button type="button" onClick={onChoose} disabled={busy} className={featured ? 'btn-primary' : 'btn-secondary'}>
                    Start this course
                    <ArrowRight className="h-4 w-4" />
                </button>
                {featured && onDiagnostic && (
                    <button type="button" onClick={onDiagnostic} disabled={busy} className="btn-ghost">
                        Check my starting level
                    </button>
                )}
                <Link to={`/track/${pathway.slug}`} className="btn-ghost">
                    See what is in it
                </Link>
            </div>
        </div>
    )
}

export default function StartingPoint() {
    const { user, checkAuth } = useAuth()
    const location = useLocation()
    const navigate = useNavigate()
    const onboardingDraft = location.state?.onboardingDraft || null
    const onboardingResumeError = location.state?.onboardingResumeError || ''
    const resumeDiagnosticTrack = location.state?.resumeDiagnosticTrack || null

    const [statusLoading, setStatusLoading] = useState(true)
    const [goal, setGoal] = useState('digital-confidence')
    const [subject, setSubject] = useState('')
    const [confidenceBefore, setConfidenceBefore] = useState(3)
    const [weeklyTime, setWeeklyTime] = useState('steady')
    const [savedOnboarding, setSavedOnboarding] = useState(null)
    const [recommendation, setRecommendation] = useState(null)
    const [loadingRecommendation, setLoadingRecommendation] = useState(false)
    const [savingChoice, setSavingChoice] = useState('')
    const [error, setError] = useState('')
    const [diagnosticTrack, setDiagnosticTrack] = useState(null)
    const [referralSource, setReferralSource] = useState('self')
    const [cohortTag, setCohortTag] = useState('')
    const [organizationTag, setOrganizationTag] = useState('')
    const asksSubject = goal === EXAM_GOAL
    const recommendationRef = useRef(null)
    const revealRecommendationRef = useRef(false)

    useEffect(() => {
        if (!recommendation || !revealRecommendationRef.current) return
        revealRecommendationRef.current = false
        recommendationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, [recommendation])

    useEffect(() => {
        if (!onboardingDraft) return

        const nextGoal = onboardingDraft.primaryGoal || 'digital-confidence'
        const nextSubject = onboardingDraft.subject || NOT_SURE
        const nextConfidence = onboardingDraft.confidenceBefore || 3
        const nextWeeklyTime = onboardingDraft.weeklyTime || 'steady'

        setGoal(nextGoal)
        setSubject(nextSubject)
        setConfidenceBefore(nextConfidence)
        setWeeklyTime(nextWeeklyTime)
        setReferralSource(onboardingDraft.referralSource || 'self')
        setCohortTag(onboardingDraft.cohortTag || '')
        setOrganizationTag(onboardingDraft.organizationTag || '')
        setRecommendation(null)
        setError(onboardingResumeError)

        const restoredPath = `${location.pathname}${location.search}`
        navigate(restoredPath, { replace: true })

        let cancelled = false

        async function restoreRecommendation() {
            setLoadingRecommendation(true)

            try {
                const result = await getOnboardingRecommendation({
                    primaryGoal: nextGoal,
                    subject: nextSubject,
                    confidenceBefore: nextConfidence,
                    weeklyTime: nextWeeklyTime,
                })

                if (!cancelled) {
                    setRecommendation(result)
                }
            } catch (err) {
                if (!cancelled && !onboardingResumeError) {
                    setError(err.message || 'We could not restore your saved recommendation right now.')
                }
            } finally {
                if (!cancelled) {
                    setLoadingRecommendation(false)
                }
            }
        }

        restoreRecommendation()

        return () => {
            cancelled = true
        }
    }, [location.pathname, location.search, navigate, onboardingDraft, onboardingResumeError])

    useEffect(() => {
        if (!resumeDiagnosticTrack) return

        setDiagnosticTrack(resumeDiagnosticTrack)

        const restoredPath = `${location.pathname}${location.search}`
        navigate(restoredPath, { replace: true })
    }, [location.pathname, location.search, navigate, resumeDiagnosticTrack])

    useEffect(() => {
        async function fetchStatus() {
            if (!user) {
                try {
                    await checkHealth()
                } catch {
                    // Anonymous recommendation can still proceed if the health probe fails temporarily.
                } finally {
                    setSavedOnboarding(null)
                    setStatusLoading(false)
                }

                return
            }

            try {
                const data = await getOnboardingStatus()
                setSavedOnboarding(data.onboarding)

                if (data.onboarding) {
                    setGoal(data.onboarding.primaryGoal || 'digital-confidence')
                    if (data.onboarding.primaryGoal === EXAM_GOAL) setSubject(data.onboarding.subject || NOT_SURE)
                    setConfidenceBefore(data.onboarding.confidenceBefore || 3)
                    setWeeklyTime(data.onboarding.weeklyTime || 'steady')
                    setReferralSource(data.onboarding.referralSource || 'self')
                    setCohortTag(data.onboarding.cohortTag || '')
                    setOrganizationTag(data.onboarding.organizationTag || '')
                }
            } catch {
                setSavedOnboarding(user?.onboarding || null)
            } finally {
                setStatusLoading(false)
            }
        }

        fetchStatus()
    }, [user?.id, user?.onboarding])

    const handleRecommend = async () => {
        if (asksSubject && !subject) {
            setError('Choose a subject in question 2, or “Not sure yet”.')
            return
        }

        setError('')
        setLoadingRecommendation(true)

        try {
            if (!user) {
                await checkHealth()
            }

            const result = await getOnboardingRecommendation({
                primaryGoal: goal,
                subject: asksSubject ? subject : undefined,
                confidenceBefore,
                weeklyTime,
            })
            revealRecommendationRef.current = true
            setRecommendation(result)
        } catch (err) {
            setError(err.message || 'We could not generate a recommendation right now.')
        } finally {
            setLoadingRecommendation(false)
        }
    }

    const persistChoice = async (pathway, nextStepChoice) => {
        if (!recommendation?.recommendedPathway && !pathway) return

        if (!user) {
            if (nextStepChoice === 'open-pathway') {
                navigate(`/track/${pathway.slug}#topic-outline`)
                return
            }

            navigate('/signup', {
                state: {
                    from: { pathname: '/start' },
                    onboardingDraft: {
                        primaryGoal: goal,
                        subject: asksSubject ? subject : undefined,
                        confidenceBefore,
                        weeklyTime,
                        referralSource,
                        cohortTag,
                        organizationTag,
                        selectedTrackSlug: pathway.slug,
                        recommendedTrackSlug: recommendation?.recommendedPathway?.slug || pathway.slug,
                        nextStepChoice,
                    },
                },
            })
            return
        }

        setSavingChoice(`${pathway.slug}:${nextStepChoice}`)
        setError('')

        try {
            const result = await completeOnboarding({
                primaryGoal: goal,
                subject: asksSubject ? subject : undefined,
                confidenceBefore,
                weeklyTime,
                recommendedTrackSlug: recommendation?.recommendedPathway?.slug || pathway.slug,
                selectedTrackSlug: pathway.slug,
                referralSource,
                cohortTag,
                organizationTag,
                nextStepChoice,
            })

            setSavedOnboarding(result.onboarding)
            await checkAuth()

            if (nextStepChoice === 'start-diagnostic') {
                setDiagnosticTrack({ slug: pathway.slug, title: pathway.title })
            } else {
                navigate(`/track/${pathway.slug}#topic-outline`)
            }
        } catch (err) {
            setError(err.message || 'We could not save this starting route right now.')
        } finally {
            setSavingChoice('')
        }
    }

    const handleDiagnosticComplete = async () => {
        await checkAuth()
        navigate(`/track/${diagnosticTrack.slug}`)
    }

    const isAuthenticated = Boolean(user)

    return (
        <div className="py-12">
            <DiagnosticModal
                trackSlug={diagnosticTrack?.slug}
                trackTitle={diagnosticTrack?.title}
                isOpen={!!diagnosticTrack}
                onClose={() => setDiagnosticTrack(null)}
                onComplete={handleDiagnosticComplete}
            />

            <div className="container-app max-w-6xl">
                <header className="mb-6">
                    <h1 className="text-3xl font-bold text-dark-50 sm:text-4xl">Find the right course for you</h1>
                    <p className="mt-3 max-w-2xl text-lg leading-8 text-dark-300">Answer a few quick questions and we will suggest where to start.</p>
                </header>

                {savedOnboarding?.selectedTrack && (
                    <div className="progress-panel mb-8">
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-dark-500">Saved starting point</p>
                                <h2 className="mt-2 text-2xl font-semibold text-dark-50">{savedOnboarding.selectedTrack.title}</h2>
                                <p className="mt-3 max-w-2xl text-sm leading-7 text-dark-300">
                                    {savedOnboarding.goalLabel ? `${savedOnboarding.goalLabel}. ` : ''}
                                    {savedOnboarding.currentStartingPoint?.description}
                                </p>
                            </div>
                            <div className="flex flex-col gap-3 sm:flex-row">
                                <Link to={`/track/${savedOnboarding.selectedTrack.slug}#topic-outline`} className="btn-secondary">
                                    Open saved course
                                </Link>
                                <button type="button" onClick={handleRecommend} className="btn-ghost">
                                    Refresh recommendation
                                </button>
                            </div>
                        </div>

                        <div className="mt-5 grid gap-3 sm:grid-cols-3">
                            <div className="rounded-2xl border border-dark-800/80 bg-dark-900/60 p-4">
                                <p className="learning-stat-label">Confidence before start</p>
                                <p className="mt-2 text-xl font-semibold text-dark-50">{savedOnboarding.confidenceBefore || 'Not set'}</p>
                            </div>
                            <div className="rounded-2xl border border-dark-800/80 bg-dark-900/60 p-4">
                                <p className="learning-stat-label">Weekly time</p>
                                <p className="mt-2 text-xl font-semibold text-dark-50">{savedOnboarding.weeklyTimeLabel || 'Not set'}</p>
                            </div>
                            <div className="rounded-2xl border border-dark-800/80 bg-dark-900/60 p-4">
                                <p className="learning-stat-label">Starting level</p>
                                <p className="mt-2 text-xl font-semibold text-dark-50">{savedOnboarding.recommendedLevel?.title || 'Not set yet'}</p>
                            </div>
                        </div>

                        {(savedOnboarding.organizationTag || savedOnboarding.cohortTag || savedOnboarding.referralSource) && (
                            <div className="mt-5 grid gap-3 sm:grid-cols-3">
                                <div className="rounded-2xl border border-dark-800/80 bg-dark-900/60 p-4">
                                    <p className="learning-stat-label">Group</p>
                                    <p className="mt-2 text-sm font-medium text-dark-100">{savedOnboarding.organizationTag || 'Not set'}</p>
                                </div>
                                <div className="rounded-2xl border border-dark-800/80 bg-dark-900/60 p-4">
                                    <p className="learning-stat-label">Class</p>
                                    <p className="mt-2 text-sm font-medium text-dark-100">{savedOnboarding.cohortTag || 'Not set'}</p>
                                </div>
                                <div className="rounded-2xl border border-dark-800/80 bg-dark-900/60 p-4">
                                    <p className="learning-stat-label">Heard about us from</p>
                                    <p className="mt-2 text-sm font-medium text-dark-100">{REFERRAL_OPTIONS.find((option) => option.key === savedOnboarding.referralSource)?.label || savedOnboarding.referralSource || 'Not set'}</p>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                <div className="space-y-6">
                    <section className="progress-panel" aria-label="1. What do you want to do?">
                        <h2 className="text-xl font-semibold text-dark-50">1. What do you want to do?</h2>
                            <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                                {GOAL_OPTIONS.map((option) => (
                                    <ChoiceCard
                                        key={option.key}
                                        active={goal === option.key}
                                        icon={option.icon}
                                        title={option.title}
                                        description={option.description}
                                        onClick={() => setGoal(option.key)}
                                    />
                                ))}
                            </div>
                    </section>

                    {asksSubject && (
                        <section className="progress-panel" aria-label="2. Which subject?">
                            <h2 className="text-xl font-semibold text-dark-50">2. Which subject?</h2>
                            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                                {SUBJECT_OPTIONS.map((option) => (
                                    <button
                                        key={option.key}
                                        type="button"
                                        onClick={() => { setSubject(option.key); setError('') }}
                                        aria-pressed={subject === option.key}
                                        className={`min-h-12 rounded-2xl border px-4 py-3 text-left text-base font-semibold text-dark-100 transition-all ${subject === option.key
                                            ? 'border-primary-500/40 bg-primary-500/10 ring-2 ring-primary-500/25'
                                            : 'border-dark-800/80 bg-dark-900/60 hover:border-dark-600'
                                            }`}
                                    >
                                        {option.label}
                                    </button>
                                ))}
                            </div>
                            <p className="mt-3 text-sm leading-6 text-dark-400">You can come back and choose another subject later.</p>
                        </section>
                    )}

                    <section className="progress-panel" aria-label={`${asksSubject ? 3 : 2}. How confident do you feel about it?`}>
                        <h2 className="text-xl font-semibold text-dark-50">{asksSubject ? 3 : 2}. How confident do you feel about it?</h2>
                            <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
                                {CONFIDENCE_OPTIONS.map((option) => (
                                    <ConfidenceCard
                                        key={option.value}
                                        active={confidenceBefore === option.value}
                                        option={option}
                                        onClick={() => setConfidenceBefore(option.value)}
                                    />
                                ))}
                            </div>
                    </section>

                    <section className="progress-panel" aria-label={`${asksSubject ? 4 : 3}. How much time do you have each week?`}>
                        <h2 className="text-xl font-semibold text-dark-50">{asksSubject ? 4 : 3}. How much time do you have each week?</h2>
                            <div className="mt-4 grid gap-3 md:grid-cols-3">
                                {WEEKLY_TIME_OPTIONS.map((option) => (
                                    <TimeCard
                                        key={option.key}
                                        active={weeklyTime === option.key}
                                        option={option}
                                        onClick={() => setWeeklyTime(option.key)}
                                    />
                                ))}
                            </div>
                    </section>

                    <details className="rounded-2xl border border-dark-800/80 px-5 py-4">
                        <summary className="cursor-pointer text-sm font-medium text-dark-300">Did a college, library or other group send you here? (optional)</summary>
                            <div className="mt-4 grid gap-4 md:grid-cols-2">
                                <label className="block">
                                    <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.08em] text-dark-500">How did you hear about us?</span>
                                    <select
                                        value={referralSource}
                                        onChange={(event) => setReferralSource(event.target.value)}
                                        className="input"
                                    >
                                        {REFERRAL_OPTIONS.map((option) => (
                                            <option key={option.key} value={option.key}>{option.label}</option>
                                        ))}
                                    </select>
                                </label>

                                <label className="block">
                                    <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.08em] text-dark-500">Name of the group</span>
                                    <span className="relative block">
                                        <Building2 className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-dark-500" />
                                        <input
                                            type="text"
                                            value={organizationTag}
                                            onChange={(event) => setOrganizationTag(event.target.value)}
                                            placeholder="For example, your library or college"
                                            className="w-full rounded-2xl border border-dark-700 bg-dark-900/80 py-3 pl-11 pr-4 text-sm text-dark-100 outline-none transition-all placeholder:text-dark-500 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
                                        />
                                    </span>
                                </label>
                            </div>

                            <label className="mt-4 block">
                                <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.08em] text-dark-500">Class or course name</span>
                                <input
                                    type="text"
                                    value={cohortTag}
                                    onChange={(event) => setCohortTag(event.target.value)}
                                    placeholder="If they gave you one"
                                    className="w-full rounded-2xl border border-dark-700 bg-dark-900/80 px-4 py-3 text-sm text-dark-100 outline-none transition-all placeholder:text-dark-500 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
                                />
                            </label>
                    </details>

                    {error && <p role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">{error}</p>}

                    <button type="button" onClick={handleRecommend} disabled={loadingRecommendation} className="btn-primary w-full justify-center px-6 py-3 text-base disabled:opacity-50 sm:w-auto">
                        {loadingRecommendation ? 'Finding your course…' : 'Show me where to start'}
                        <ArrowRight className="h-4 w-4" />
                    </button>
                </div>

                {recommendation && (
                    <div ref={recommendationRef} className="mt-8 scroll-mt-24 space-y-6" aria-live="polite">
                        <div className="mb-2">
                            <span className="section-eyebrow">
                                <Compass className="h-3.5 w-3.5" />
                                Our suggestion
                            </span>
                            <h2 className="mt-4 text-3xl font-semibold text-dark-50">{recommendation.message}</h2>
                            <p className="mt-3 max-w-3xl text-base leading-8 text-dark-300">
                                You can change your mind at any time. Every course is open to you.
                            </p>
                        </div>

                        <PathwayCard
                            pathway={recommendation.recommendedPathway}
                            featured
                            current={savedOnboarding?.selectedTrack?.slug === recommendation.recommendedPathway.slug}
                            busy={!!savingChoice}
                            onChoose={() => persistChoice(recommendation.recommendedPathway, 'open-pathway')}
                            onDiagnostic={() => persistChoice(recommendation.recommendedPathway, 'start-diagnostic')}
                        />

                        {!isAuthenticated && (
                            <div className="rounded-2xl border border-primary-500/30 bg-primary-500/10 p-4 text-sm text-dark-200">
                                Make a free account if you want to save this suggestion or take the level check.
                            </div>
                        )}

                        {recommendation.alternativePathways?.length > 0 && (
                            <div>
                                <h3 className="text-xl font-semibold text-dark-50">Other good choices</h3>
                                <p className="mt-2 max-w-2xl text-sm leading-7 text-dark-400">These also fit what you told us.</p>
                                <div className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
                                    {recommendation.alternativePathways.map((pathway) => (
                                        <PathwayCard
                                            key={pathway.slug}
                                            pathway={pathway}
                                            current={savedOnboarding?.selectedTrack?.slug === pathway.slug}
                                            busy={!!savingChoice}
                                            onChoose={() => persistChoice(pathway, 'open-pathway')}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {statusLoading && (
                    <div className="mt-8 grid gap-4 lg:grid-cols-2">
                        <div className="skeleton h-48 rounded-[1.75rem]" />
                        <div className="skeleton h-48 rounded-[1.75rem]" />
                    </div>
                )}
            </div>
        </div>
    )
}

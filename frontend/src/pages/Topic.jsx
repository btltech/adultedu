import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowRight, Lock, PlayCircle } from 'lucide-react'
import { api, getUserMessage } from '../lib/api'
import { levelName, topicLevels } from '../lib/levels'
import NotFound from './NotFound'
import { usePageSeo } from '../components/SEO'
import { topicSeoTags } from '../lib/seo/meta'
import { topicOutcomes } from '../lib/topicOutcomes'

export default function Topic() {
    const { id } = useParams()
    const [topic, setTopic] = useState(null)
    const [loading, setLoading] = useState(true)
    const [missing, setMissing] = useState(false)
    const [loadError, setLoadError] = useState(null)

    usePageSeo(topicSeoTags(topic))

    useEffect(() => {
        async function fetchTopic() {
            setLoading(true)
            setMissing(false)
            setLoadError(null)

            try {
                const data = await api(`/topics/${id}`)
                setTopic(data)
            } catch (err) {
                console.error('Failed to load topic:', err)
                // See Lesson.jsx: only a 404 means the topic is really gone.
                if (err.status === 404) setMissing(true)
                else setLoadError(getUserMessage(err, "We couldn't load this topic."))
            } finally {
                setLoading(false)
            }
        }
        fetchTopic()
    }, [id])

    if (loading) {
        return (
            <div className="py-12">
                <div className="container-app max-w-4xl">
                    <div className="skeleton h-8 w-64 mb-4" />
                    <div className="skeleton h-64 w-full" />
                </div>
            </div>
        )
    }

    if (missing) return <NotFound />

    if (!topic) {
        return (
            <div className="py-12">
                <div className="container-app text-center">
                    <h1 className="text-2xl font-bold text-dark-50 mb-4">We couldn't load this topic</h1>
                    <p className="mx-auto mb-6 max-w-md text-sm leading-7 text-dark-300">
                        {loadError || 'Something went wrong. Please try again.'}
                    </p>
                    <Link to="/tracks#pathway-finder" className="btn-primary">Browse courses</Link>
                </div>
            </div>
        )
    }

    const hasContent = topic.lessons?.length > 0 || topic.questionCount > 0
    const lessons = topic.lessons || []
    const outcomes = topic.outcomes?.length ? topic.outcomes.map((outcome) => outcome.description) : topicOutcomes(topic.id || id)
    const totalMinutes = lessons.reduce((sum, lesson) => sum + (lesson.estMinutes || 0), 0)
    const firstLesson = lessons[0]
    const details = [
        `${lessons.length} lesson${lessons.length === 1 ? '' : 's'}`,
        totalMinutes > 0 && `${totalMinutes} minutes`,
        topic.questionCount > 0 && `${topic.questionCount} practice questions`,
        topicLevels(topic),
    ].filter(Boolean).join(' · ')

    return (
        <div className="py-6 sm:py-10">
            <div className="container-app max-w-3xl">
                <nav className="mb-4 text-sm" aria-label="Breadcrumb">
                    <Link to="/tracks#pathway-finder" className="text-dark-400 hover:text-dark-200">Courses</Link>
                    <span className="mx-2 text-dark-600">/</span>
                    <Link to={`/track/${topic.trackSlug}#topic-outline`} className="text-dark-400 hover:text-dark-200">{topic.trackTitle}</Link>
                </nav>

                <header className="mb-6">
                    <h1 className="text-3xl font-bold text-dark-50 sm:text-4xl">{topic.title}</h1>
                    <p className="mt-3 leading-7 text-dark-300">{topic.description}</p>
                    <p className="mt-2 text-sm text-dark-300">{details}</p>
                    {outcomes.length > 0 && (
                        <div className="mt-5">
                            <h2 className="text-lg font-semibold text-dark-50">By the end, you should be able to</h2>
                            <ul className="mt-2 list-disc space-y-1 pl-5 leading-7 text-dark-200">{outcomes.map((outcome) => <li key={outcome}>{outcome}</li>)}</ul>
                        </div>
                    )}

                    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                        {firstLesson && (
                            <Link to={`/lesson/${firstLesson.id}`} className="btn-primary min-h-12 justify-center">
                                Start first lesson
                                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                        )}
                        {topic.questionCount > 0 && (topic.levels?.length > 1 ? topic.levels : ['']).map((level) => (
                            <Link key={level} to={`/practice/${id}${level && `?level=${level}`}`} className="btn-secondary min-h-12 justify-center">
                                {level ? `Practise ${levelName(level)}` : 'Start practice'}
                                <PlayCircle className="h-4 w-4" aria-hidden="true" />
                            </Link>
                        ))}
                        {topic.trackSlug === 'life-in-the-uk-test' && (
                            <Link to="/life-in-the-uk-test" className="btn-secondary min-h-12 justify-center">Take full free mock test</Link>
                        )}
                    </div>
                </header>

                {hasContent ? (
                    <section id="lesson-list" className="scroll-mt-24">
                        <h2 className="mb-3 text-xl font-bold text-dark-50">Lessons</h2>
                        {lessons.length > 0 ? (
                            <ol className="space-y-3">
                                {lessons.map((lesson, index) => (
                                    <li key={lesson.id}>
                                        <Link to={`/lesson/${lesson.id}`} className="group flex items-center gap-4 rounded-2xl border border-dark-800/80 bg-dark-900/60 p-4 transition-colors hover:border-primary-400">
                                            <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center self-start rounded-xl bg-primary-500/20 font-semibold text-primary-300">{index + 1}</span>
                                            <span className="min-w-0 flex-grow">
                                                <span className="block text-lg font-semibold text-dark-50 group-hover:text-primary-300">{lesson.title}</span>
                                                {lesson.summary && <span className="mt-1 line-clamp-2 text-sm leading-6 text-dark-300">{lesson.summary}</span>}
                                                <span className="mt-1 block text-sm text-dark-400">{lesson.estMinutes || 0} min</span>
                                            </span>
                                            <ArrowRight className="h-5 w-5 flex-shrink-0 text-primary-300" aria-hidden="true" />
                                        </Link>
                                    </li>
                                ))}
                            </ol>
                        ) : (
                            <p className="editorial-panel text-center text-dark-300">Lesson content is still being assembled for this topic.</p>
                        )}
                    </section>
                ) : (
                    <div className="editorial-panel p-8 text-center">
                        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary-500/12 text-primary-300">
                            <Lock className="h-7 w-7" />
                        </div>
                        <h2 className="mt-6 text-2xl font-semibold text-dark-100 mb-4">Content Coming Soon</h2>
                        <p className="text-dark-400">
                            Lessons and practice questions for this topic are being developed.
                            Check back soon to start learning!
                        </p>
                    </div>
                )}

                <Link to={`/track/${topic.trackSlug}#topic-outline`} className="btn-ghost mt-6 text-sm">
                    Back to {topic.trackTitle}
                </Link>
            </div>
        </div>
    )
}

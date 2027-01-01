import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { courseIcons } from '../lib/courseIcons'
import { categoryConfig } from '../lib/trackCategories'
import { formatLessonTime } from '../lib/studyTime'
import { frameworkLabel, normalizeTrackCategory } from '../lib/curriculumTaxonomy'

/** A course in a list, on the home page and in the full catalogue. */
export default function TrackCard({ track }) {
    const config = categoryConfig[normalizeTrackCategory(track.category)] || categoryConfig.workplace
    const Icon = courseIcons[track.slug] || config.icon
    const topicCount = typeof track.topics === 'number' ? track.topics : (track.topics?.length || 0)
    const lessonTime = formatLessonTime(track.estimatedMinutes)
    const expectedStudyTime = formatLessonTime(track.expectedStudyMinutes)
    const label = frameworkLabel(track.framework)

    const CardWrapper = track.isLive ? Link : 'div'
    const cardProps = track.isLive ? { to: `/track/${track.slug}` } : {}

    // On a phone each course is one short row, so the whole list is quick to scan.
    return (
        <CardWrapper
            {...cardProps}
            className={`premium-track-card group !min-h-0 !flex-row items-center !gap-3 !p-4 sm:!min-h-[17rem] sm:!flex-col sm:!items-stretch sm:!gap-5 sm:!p-6 ${!track.isLive ? 'opacity-55 cursor-not-allowed' : ''}`}
        >
            <div className="flex min-w-0 flex-1 items-center justify-between gap-4 sm:flex-none sm:items-start">
                <div className="flex min-w-0 items-center gap-3 sm:items-start">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-500/12 text-primary-300">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                        <h3 className="text-base font-semibold text-dark-50 transition-colors group-hover:text-primary-300 sm:text-lg">
                            {track.title}
                        </h3>
                        <p className="mt-0.5 text-sm text-dark-400 sm:hidden">{topicCount} topics · {track.questionCount || 0} questions</p>
                    </div>
                </div>
                <div className="hidden shrink-0 flex-wrap justify-end gap-1.5 sm:flex">
                    {label && <span className="badge badge-primary">{label}</span>}
                    {!track.isLive && <span className="badge badge-neutral">Coming soon</span>}
                </div>
            </div>

            <p className="hidden text-sm leading-relaxed text-dark-300 sm:block">
                {track.description}
            </p>

            <p className="hidden text-sm text-dark-300 sm:block">
                {topicCount} topics · {track.questionCount || 0} questions
                <span className="mt-1 block text-dark-400">{lessonTime} of lessons, {expectedStudyTime} with practice</span>
            </p>

            {track.isLive && (
                <>
                    <ArrowRight className="h-5 w-5 shrink-0 text-primary-300 sm:hidden" aria-hidden="true" />
                    <span className="mt-auto hidden items-center gap-2 text-sm font-medium text-primary-300 sm:inline-flex">
                        Open course <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                </>
            )}
        </CardWrapper>
    )
}

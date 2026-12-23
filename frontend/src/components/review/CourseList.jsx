export default function CourseList({ courses, kind, onChoose }) {
    const counts = (course) => (kind === 'lessons' ? [course.lessonsWaiting, course.lessons] : [course.waiting, course.total])
    const shown = courses.filter((course) => counts(course)[1] > 0)

    return (
        <section aria-labelledby="choose-course">
            <h2 id="choose-course" className="text-xl font-semibold text-dark-50">Choose a course to check</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {shown.map((course) => {
                    const [waiting, total] = counts(course)
                    return (
                        <li key={course.id}>
                            <button type="button" onClick={() => onChoose(course.id)} className="solid-card h-full w-full p-5 text-left transition-colors hover:border-primary-500/50">
                                <span className="block font-semibold text-dark-50">{course.title}</span>
                                <span className="mt-2 block text-sm text-dark-400">
                                    {waiting === 0 ? 'Nothing left to check' : `${waiting.toLocaleString()} of ${total.toLocaleString()} ${kind} to check`}
                                </span>
                            </button>
                        </li>
                    )
                })}
            </ul>
        </section>
    )
}

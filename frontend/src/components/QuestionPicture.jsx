import ZoomPicture from './ZoomPicture'

/** The picture that goes with a question, or nothing if it has none. */
export default function QuestionPicture({ question, className = 'mb-6' }) {
    if (!question?.imageUrl) return null
    return (
        <div className={`${className} overflow-hidden rounded-xl border border-dark-700 bg-white px-1 py-3 sm:p-3`}>
            <ZoomPicture key={question.imageUrl} src={question.imageUrl} alt={question.imageAlt || `Picture for: ${question.prompt}`} />
        </div>
    )
}

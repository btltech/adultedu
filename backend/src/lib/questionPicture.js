// A question's picture and the description read out to people who cannot see it.
// The description is kept with the question's other extras, in `assets`.
export function questionPicture(question) {
    let assets = null
    try {
        assets = typeof question.assets === 'string' ? JSON.parse(question.assets) : question.assets
    } catch {
        assets = null
    }
    return {
        imageUrl: question.imageUrl || null,
        imageAlt: typeof assets?.imageAlt === 'string' ? assets.imageAlt : null,
    }
}

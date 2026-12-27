// Lessons print the answers straight after the questions. This finds those sections, so the page
// can keep each one closed until the learner asks for it.

const ANSWERS = /^(worked )?answers?( to check yourself| to the questions| to the practice paper| with working)?:?$/i
const ENDS = new Set(['heading', 'writing_activity', 'written_answer', 'speaking_activity', 'conversation_activity', 'code_exercise', 'digital_task', 'image_inference_activity', 'interactive', 'sources', 'quote_sources'])

/** [{ block, index }] with each answers section as { answers: [{ block, index }], block, index }. */
export function withAnswerSections(blocks) {
    const parts = []
    let open = null
    blocks.forEach((block, index) => {
        if (open && (ENDS.has(block.type) || (block.type === 'subheading' && open.block.type === 'subheading'))) open = null
        if (open) {
            open.answers.push({ block, index })
            return
        }
        const part = { block, index }
        if ((block.type === 'heading' || block.type === 'subheading') && ANSWERS.test((block.content || '').trim())) {
            part.answers = []
            open = part
        }
        parts.push(part)
    })
    // A heading with nothing under it is only a heading.
    return parts.map((part) => (part.answers?.length === 0 ? { block: part.block, index: part.index } : part))
}

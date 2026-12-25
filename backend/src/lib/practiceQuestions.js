/**
 * Published questions a learner can meet in practice. The questions of a
 * reading paper belong to one timed mock and need its texts, so they are kept
 * for that mock and not mixed into practice or its question counts.
 */
export const IN_PRACTICE = {
    isPublished: true,
    OR: [{ sourceMeta: null }, { NOT: { sourceMeta: { contains: '"mock":{"paper":' } } }],
}

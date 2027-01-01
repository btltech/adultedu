const GAP = /\S {2,}(?=\S)/g
const DRAWN = /[│┌└├─┬]|-{2,}[+|]|^\s*\|.*\|/

/** A table only makes sense with its columns lined up, so it scrolls sideways. Anything else can wrap. */
export function isTable(content) {
    const lines = String(content).split('\n').filter((line) => line.trim())
    if (lines.some((line) => DRAWN.test(line))) return true
    if (lines.filter((line) => !line.includes('||') && line.split('|').length > 2).length > 1) return true
    return lines.filter((line) => (line.match(GAP) || []).length > 1).length > 1
}

/** How far to set in the rest of a line that wraps: under its second column, or just past its own start. */
export function hangOf(line) {
    const indent = line.length - line.trimStart().length
    const label = line.match(/^(\s*\S.*?\S? {2,})\S/)?.[1].length
    return label && label <= 14 ? label : Math.min(indent, 12) + 2
}

/** Puts a symbol where the cursor is, and leaves the cursor after it. */
export function addAtCursor(box, value, key, onChange) {
    const start = box?.selectionStart ?? value.length
    const end = box?.selectionEnd ?? value.length
    onChange(`${value.slice(0, start)}${key}${value.slice(end)}`)
    window.requestAnimationFrame(() => {
        box?.focus()
        box?.setSelectionRange(start + key.length, start + key.length)
    })
}

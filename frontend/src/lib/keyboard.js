/**
 * Whether Enter should submit or move on, rather than do what the focused
 * control does. Without this check, Enter on answer C submits a chosen answer A.
 */
export function enterShouldSubmit(event) {
    const control = event.target?.closest?.('a, button, input, select, textarea, summary, [role="button"], [contenteditable="true"]')
    // Enter on the answer that is already chosen means "check it".
    return !control || (control.dataset.answerOption !== undefined && control.getAttribute('aria-pressed') === 'true')
}

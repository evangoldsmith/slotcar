// Keeps phones from selecting text. Holding the throttle is a long press, and
// iOS Safari treats a long press on text as "select this" and opens the
// magnifier, which then stays put. CSS asks for no selection; this also stops
// a selection from starting, and clears any that slips through on the next
// touch, so the magnifier always goes away.

/** True for the few elements where selecting text would make sense (none yet). */
const isEditable = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.closest('input, textarea') !== null);

export function preventTextSelection(): void {
  document.addEventListener('selectstart', (e) => {
    if (!isEditable(e.target)) e.preventDefault();
  });
  const clear = () => {
    const selection = document.getSelection();
    if (selection && selection.rangeCount > 0 && !isEditable(document.activeElement)) {
      selection.removeAllRanges();
    }
  };
  // Capture phase, passive: this never blocks or changes a touch, it only tidies up.
  for (const type of ['pointerdown', 'pointerup', 'touchend'] as const) {
    document.addEventListener(type, clear, { capture: true, passive: true });
  }
  document.addEventListener('selectionchange', clear);
}

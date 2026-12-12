/**
 * Angular Sonner defaults customize presentation and accessibility. Toast still manages the
 * queue, per-entry durations, and timers.
 */
export const UI_SONNER_DEFAULTS = Object.freeze({
    id: 'sonner',
    duration: 4000,
    gap: 14,
    closeButton: false,
    offset: 24,
    mobileOffset: 16,
    hotkey: Object.freeze(['altKey', 'KeyT']),
});

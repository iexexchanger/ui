import { InjectionToken } from '@angular/core';

/**
 * Groups printable keystrokes into one search without changing labels or interacting with the DOM.
 * Use -1 for no selection. A result of -1 means no match. Call reset when the component closes or
 * is destroyed.
 */
export interface UiTypeahead {
    /**
     * Finds the next matching label for a printable character.
     * @param key One character after excluding keyboard shortcuts.
     * @param labels Available labels in navigation order.
     * @param current Current index, or -1 to start at the beginning.
     * @returns Index of the match, or -1 to keep the selection unchanged.
     */
    (key: string, labels: string[], current: number): number;

    /**
     * Ends the sequence and clears its timeout. Safe to call repeatedly or before the first
     * keystroke.
     */
    reset(): void;

    /**
     * Distinguishes a space within a query from a Space key activation.
     * @returns Whether the next key continues the current search.
     */
    active(): boolean;
}

/**
 * Creates an independent typeahead session for one control. Adapters supply only search behavior.
 * Angular retains state, forms, and DOM ownership.
 * @param timeout Maximum gap between keystrokes in milliseconds. Defaults to 500.
 * @returns A session the owner releases with reset.
 */
export type UiTypeaheadFactory = (timeout?: number) => UiTypeahead;

/**
 * Folds case and canonical diacritics without changing the displayed label. Skip Unicode
 * normalization for ASCII. The result is independent of the browser locale, document, and SDK
 * globals.
 * @param text Character or label to compare.
 * @returns Search key with canonical combining marks removed.
 */
function foldTypeaheadText(text: string): string {
    const normalized = /[^\u0000-\u007f]/.test(text)
        ? text.normalize('NFD').replace(/\p{M}/gu, '')
        : text;
    return normalized.toLowerCase();
}

/**
 * Searches from a given index and wraps at the end. Cache normalized labels only for this sequence
 * so repeated keys reuse prior work and reset releases the labels.
 * @param labels Available labels in keyboard order.
 * @param prefix Normalized prefix to find.
 * @param start First index to test, wrapping when needed.
 * @param cache Normalized labels for this search session.
 * @returns First matching index, or -1 if the list is empty or nothing matches.
 */
function findTypeaheadMatch(
    labels: string[],
    prefix: string,
    start: number,
    cache: Map<string, string>,
): number {
    for (let offset = 0; offset < labels.length; offset += 1) {
        const index = (start + offset) % labels.length;
        const label = labels[index];
        if (label === undefined) {
            continue;
        }
        let normalized = cache.get(label);
        if (normalized === undefined) {
            normalized = foldTypeaheadText(label.trim().replace(/\s+/g, ' '));
            cache.set(label, normalized);
        }
        if (normalized.startsWith(prefix)) {
            return index;
        }
    }
    return -1;
}

/**
 * Creates a locale-independent typeahead session without scheduling timers during SSR. Start after
 * the active item for the first letter and at that item for later letters. Try a repeated prefix
 * such as ll in Llama before cycling through matches for a single letter.
 * @param timeout Nonnegative delay in milliseconds. Invalid values fall back to 500.
 * @returns A new session with explicit cleanup.
 */
export function createUiTypeahead(timeout = 500): UiTypeahead {
    const interval = Number.isFinite(timeout) && timeout >= 0 ? timeout : 500;
    const labelsCache = new Map<string, string>();
    let query = '';
    let timer: ReturnType<typeof setTimeout> | undefined;

    /**
     * Release the timer and cached labels. Repeated calls are safe.
     */
    function reset(): void {
        if (timer !== undefined) {
            clearTimeout(timer);
            timer = undefined;
        }
        query = '';
        labelsCache.clear();
    }

    /**
     * Checks the current sequence without allocating resources.
     * @returns Whether the next printable key continues the query.
     */
    function active(): boolean {
        return query.length > 0;
    }

    /**
     * Appends a character and finds a prefix without changing the list. Restart the timer only for
     * accepted characters. Spaces can separate words but cannot start a search.
     * @param key Single search character.
     * @param labels Available labels in navigation order.
     * @param current Active index, or -1 for no selection.
     * @returns Matching index, or -1 if the prefix is absent.
     */
    function search(key: string, labels: string[], current: number): number {
        if (key.length !== 1 || (key === ' ' && !active())) {
            return -1;
        }
        const character = foldTypeaheadText(key);
        if (!character) {
            return -1;
        }
        query = `${query}${character}`.replace(/\s+/g, ' ');
        if (timer !== undefined) {
            clearTimeout(timer);
        }
        timer = setTimeout(reset, interval);

        const currentIndex =
            Number.isInteger(current) && current >= 0 && current < labels.length ? current : -1;
        const start = query.length === 1 ? currentIndex + 1 : Math.max(currentIndex, 0);
        const exact = findTypeaheadMatch(labels, query, start, labelsCache);
        if (exact !== -1) {
            return exact;
        }
        const repeatedLetter = query.length > 1 && [...query].every((entry) => entry === character);
        return repeatedLetter
            ? findTypeaheadMatch(labels, character, currentIndex + 1, labelsCache)
            : -1;
    }

    return Object.assign(search, { reset, active });
}

/**
 * Excludes control keys, IME composition, and system shortcuts.
 * @param event Cancelable keyboard event from the focused element.
 * @returns Whether to search for this character. Shift is allowed for uppercase input.
 */
export function isUiTypeaheadKey(event: KeyboardEvent): boolean {
    return (
        event.key.length === 1 &&
        !event.defaultPrevented &&
        !event.isComposing &&
        event.keyCode !== 229 &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
    );
}

/**
 * Resolves the typeahead factory from the current injector. The built-in implementation has no SDK
 * dependency. Provide an alternative globally or locally without changing the component contract.
 */
export const UI_TYPEAHEAD_FACTORY = new InjectionToken<UiTypeaheadFactory>('UI_TYPEAHEAD_FACTORY', {
    providedIn: 'root',
    factory: (): UiTypeaheadFactory => createUiTypeahead,
});

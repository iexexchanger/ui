/**
 * Orders registered entries in a single pass over the root's descendants, including detached
 * trees. Reads no layout or global window, makes no DOM changes, and caches no positions. Callers
 * decide the fallback order for custom registrations.
 * @typeParam T Entry whose element is supplied by the caller.
 * @param items Filtered snapshot of available entries.
 * @param root List root, possibly detached.
 * @param getElement Element lookup called at most once per entry.
 * @returns The ordered snapshot, or null unless each item maps to a distinct descendant of the root.
 */
export function snapshotItemsInDomOrder<T extends object>(
    items: readonly T[],
    root: ParentNode | null,
    getElement: (item: T) => Element | null | undefined,
): readonly T[] | null {
    if (!root) {
        return null;
    }
    const byElement = new Map<Element, T>();
    for (const item of items) {
        const element = getElement(item);
        if (!element) {
            return null;
        }
        byElement.set(element, item);
    }

    const ordered: T[] = [];
    for (const element of root.querySelectorAll('*')) {
        const item = byElement.get(element);
        if (item !== undefined) {
            ordered.push(item);
            byElement.delete(element);
        }
    }
    return ordered.length === items.length ? ordered : null;
}

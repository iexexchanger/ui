/**
 * Checks for a DOM node without relying on the global Node constructor, which may be absent during
 * SSR.
 */
export function isDomNode(value: unknown): value is Node {
    return typeof value === 'object'
        && value !== null
        && 'nodeType' in value;
}

/**
 * Watches text and child nodes using the element's own MutationObserver. Works across windows and
 * skips observation on the server.
 * @param element Element to watch.
 * @param callback Handler for content changes.
 * @returns An idempotent cleanup function, or null when observation is unavailable.
 */
export function observeContentChanges(
    element: HTMLElement,
    callback: () => void,
): (() => void) | null {
    const MutationObserverConstructor: typeof MutationObserver | undefined = element.ownerDocument.defaultView?.MutationObserver;

    if (!MutationObserverConstructor) {
        return null;
    }

    const observer = new MutationObserverConstructor(callback);
    observer.observe(element, {
        childList: true,
        subtree: true,
        characterData: true,
    });

    let stopped = false;

    return () => {
        if (stopped) {
            return;
        }

        stopped = true;
        observer.disconnect();
    };
}

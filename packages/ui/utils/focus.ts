import { numberAttribute } from '@angular/core';

const FOCUSABLE_SELECTOR = [
    'a[href]', 'area[href]', 'button', 'input', 'select', 'textarea', 'iframe', 'object', 'embed',
    'summary', 'audio[controls]', 'video[controls]',
    '[tabindex]', '[contenteditable]',
].join(', ');

/**
 * Normalizes a static or bound tabindex. Omitted values preserve native order. Invalid or infinite
 * values become zero. Finite negative indices remain valid.
 * @param value Static attribute or bound value.
 * @returns A finite index, or null to remove the attribute.
 */
export function optionalTabIndex(value: unknown): number | null {
    if (value === null || value === undefined) {
        return null;
    }
    const parsed = numberAttribute(value, 0);
    return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Reads inherited editing state without layout. An empty attribute, true, or plaintext-only
 * enables editing. False ends the editable region. Missing and unknown values inherit.
 */
function isEditable(element: HTMLElement | null): boolean {
    for (let current = element; current; current = current.parentElement) {
        const value = current.getAttribute('contenteditable')?.toLowerCase();
        if (value === '' || value === 'true' || value === 'plaintext-only') return true;
        if (value === 'false') return false;
    }
    return false;
}

/**
 * Distinguishes an editing host from nested editable content. A host can report tabIndex -1 and
 * still participate in Tab navigation. An explicit tabindex takes precedence.
 * @param element Candidate before visibility and disabled checks.
 * @returns Whether HTML semantics include the element in the tab order.
 */
export function isUiSequentialFocusTarget(element: HTMLElement): boolean {
    if (element.tabIndex >= 0) return true;
    return (
        !element.hasAttribute('tabindex') &&
        isEditable(element) &&
        !isEditable(element.parentElement)
    );
}

/**
 * Keeps one stop per radio group, preferring the checked input over the first enabled one. Group
 * by name, form owner, and DOM root in one pass. Unnamed radios stay independent.
 * @param elements Available elements in DOM order.
 * @returns The same order with skipped radios removed.
 */
function filterRadioTabStops(elements: readonly HTMLElement[]): readonly HTMLElement[] {
    const groups = new Map<string, Map<HTMLFormElement | null, Map<Node, HTMLInputElement>>>();
    const stops = new Set(elements);
    for (const element of elements) {
        const Input = element.ownerDocument.defaultView?.HTMLInputElement;
        if (!Input || !(element instanceof Input) || element.type !== 'radio' || !element.name)
            continue;
        let forms = groups.get(element.name);
        if (!forms) {
            forms = new Map();
            groups.set(element.name, forms);
        }
        let roots = forms.get(element.form);
        if (!roots) {
            roots = new Map();
            forms.set(element.form, roots);
        }
        const root = element.getRootNode();
        const previous = roots.get(root);
        if (!previous) {
            roots.set(root, element);
        } else if (element.checked && !previous.checked) {
            stops.delete(previous);
            roots.set(root, element);
        } else {
            stops.delete(element);
        }
    }
    return elements.filter((element) => stops.has(element));
}

/**
 * Checks programmatic focus targets, including elements with tabindex="-1". Excludes disabled,
 * hidden, and inert subtrees.
 * @param element Focus target attached to the document.
 * @returns Whether the target's visibility and rendered geometry allow focus.
 */
export function isUiFocusAvailable(element: HTMLElement): boolean {
    const view = element.ownerDocument.defaultView;
    const visibility = view?.getComputedStyle(element).visibility;
    return (
        element.isConnected &&
        !element.matches(':disabled') &&
        !element.closest('[inert],[hidden]') &&
        element.getClientRects().length > 0 &&
        visibility !== 'hidden' &&
        visibility !== 'collapse'
    );
}

/**
 * Returns visible, enabled tab stops in browser order. Positive indices precede zero indices, with
 * DOM order breaking ties. Editing hosts default to zero. Nested editable regions need an explicit
 * tabindex. Each radio group contributes its checked or first available input.
 * @param panel Root of the panel.
 * @returns Focusable elements in sequential keyboard order.
 */
export function getUiTabStops(panel: HTMLElement): readonly HTMLElement[] {
    return getUiOrderedTabStops(panel, isUiFocusAvailable);
}

/**
 * Builds a tab order with owner-specific visibility checks. Select can exclude its portal before
 * reading styles. Dialog checks geometry only inside its panel.
 * @param root Document or panel to search.
 * @param isAvailable Tests visibility and disabled state for this owner.
 * @returns Ordered targets with one stop per radio group.
 */
export function getUiOrderedTabStops(
    root: ParentNode,
    isAvailable: (element: HTMLElement) => boolean,
): readonly HTMLElement[] {
    const elements = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (element) => isUiSequentialFocusTarget(element) && isAvailable(element),
    );
    return [...filterRadioTabStops(elements)].sort(
        (first, second) =>
            (first.tabIndex > 0 ? first.tabIndex : Infinity) -
            (second.tabIndex > 0 ? second.tabIndex : Infinity),
    );
}

/**
 * Focuses the first tab stop or the panel itself if empty. Both dialog APIs call this after
 * projected content mounts.
 * @param panel Mounted panel, or undefined if the view has already been removed.
 */
export function focusFirstUiTabStopOrPanel(panel: HTMLElement | undefined): void {
    if (panel) {
        const target = getUiTabStops(panel)[0] ?? panel;
        target.focus({ preventScroll: true });
    }
}

/**
 * Temporarily removes interactive descendants of a preview or hint from the tab order. Track
 * changes by the application, including explicit -1 values, and ignore our own writes to avoid
 * rescanning the DOM.
 * @param panel Root of the mounted panel.
 * @returns Stops observing and restores the latest tabindex on each descendant.
 */
export function excludeOverlayTabStops(panel: HTMLElement): () => void {
    const indices = new Map<Element, string | null>();
    const view = panel.ownerDocument.defaultView;
    const Observer = view?.MutationObserver;
    const observer = Observer ? new Observer(synchronize) : null;

    /**
     * Record application writes even when they repeat the temporary value of -1.
     * @param records Changes since the last scan or before restoration.
     */
    function rememberWrites(records: MutationRecord[]): void {
        for (const record of records) {
            const element = record.target;
            if (record.attributeName === 'tabindex' && view && element instanceof view.Element && indices.has(element)) {
                indices.set(element, element.getAttribute('tabindex'));
            }
        }
    }

    /**
     * Restore detached nodes and apply the restriction to current descendants. Process pending
     * application changes before pausing observation for our own attribute writes.
     * @param records Observer batch, or an empty list when opening.
     */
    function synchronize(records: MutationRecord[]): void {
        rememberWrites(records);
        observer?.disconnect();
        for (const [element, value] of indices) {
            if (!panel.contains(element)) {
                restoreTabIndex(element, value);
                indices.delete(element);
            }
        }
        for (const element of panel.querySelectorAll(FOCUSABLE_SELECTOR)) {
            const value = element.getAttribute('tabindex');
            if (!indices.has(element)) {
                indices.set(element, value);
            }
            if (value !== '-1') {
                element.setAttribute('tabindex', '-1');
            }
        }
        observer?.observe(panel, {
            childList: true, subtree: true, attributes: true,
            attributeFilter: ['tabindex', 'href', 'controls', 'contenteditable'],
        });
    }

    synchronize([]);
    return (): void => {
        rememberWrites(observer?.takeRecords() ?? []);
        observer?.disconnect();
        for (const [element, value] of indices) {
            restoreTabIndex(element, value);
        }
        indices.clear();
    };
}

/**
 * Restores the application's value when a node leaves or the panel closes.
 * @param element Descendant temporarily removed from the tab order.
 * @param value Last application value, or null for native tab order.
 */
function restoreTabIndex(element: Element, value: string | null): void {
    if (value === null) {
        element.removeAttribute('tabindex');
    } else {
        element.setAttribute('tabindex', value);
    }
}

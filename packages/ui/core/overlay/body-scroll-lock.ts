import type { ScrollStrategy } from '@angular/cdk/overlay';

/**
 * Preserves one inline property and its !important priority. Restore only that property so
 * unrelated style edits survive.
 */
interface InlineStyleSnapshot {
    readonly value: string;
    readonly priority: string;
}

/**
 * Scroll lock shared by modal layers in one document. Only the last owner to release it restores
 * the original styles.
 */
interface BodyScrollLockState {
    readonly body: HTMLElement;
    readonly root: HTMLElement;
    readonly bodyStyles: ReadonlyMap<string, InlineStyleSnapshot>;
    readonly rootStyles: ReadonlyMap<string, InlineStyleSnapshot>;
    readonly paddingProperty: 'padding-left' | 'padding-right';
    readonly bodyOverflow: 'clip' | 'hidden';
    count: number;
}

const bodyScrollLocks = new WeakMap<Document, BodyScrollLockState>();

/**
 * Locks the body without changing the scroll ancestor of sticky elements. If the root overflow is
 * visible, body overflow propagates to the viewport. Use clip in that case. If the body already
 * scrolls independently, hidden preserves its scrollTop and sticky context. Using clip there would
 * jump to the top.
 * @param rootStyle Computed root styles before the first lock.
 * @param bodyStyle Computed body styles before the first lock.
 * @returns Overflow mode that preserves the original scroll context.
 */
function bodyLockOverflow(
    rootStyle: CSSStyleDeclaration,
    bodyStyle: CSSStyleDeclaration,
): 'clip' | 'hidden' {
    const rootOverflow = [
        rootStyle.overflowX || rootStyle.overflow || 'visible',
        rootStyle.overflowY || rootStyle.overflow || 'visible',
    ];
    const bodyOverflow = [
        bodyStyle.overflowX || bodyStyle.overflow || 'visible',
        bodyStyle.overflowY || bodyStyle.overflow || 'visible',
    ];
    const propagatedToViewport = rootOverflow.every((value) => value === 'visible');
    const bodyHadScrollContainer = bodyOverflow.some(
        (value) =>
            value === 'auto' || value === 'scroll' || value === 'hidden' || value === 'overlay',
    );
    return !propagatedToViewport && bodyHadScrollContainer ? 'hidden' : 'clip';
}

/**
 * Capture only inline properties the lock owns. Remove absent properties on restore instead of
 * writing an empty shorthand.
 */
function captureStyles(
    element: HTMLElement,
    properties: readonly string[],
): ReadonlyMap<string, InlineStyleSnapshot> {
    return new Map(
        properties.map((property) => [
            property,
            {
                value: element.style.getPropertyValue(property),
                priority: element.style.getPropertyPriority(property),
            },
        ]),
    );
}

/**
 * Restore one group of lock-owned properties. Restore overflow-anchor separately after layout
 * settles.
 */
function restoreStyles(
    element: HTMLElement,
    styles: ReadonlyMap<string, InlineStyleSnapshot>,
    anchorsOnly = false,
): void {
    if (!anchorsOnly) {
        // Clear the entire shorthand first, then restore the original shorthand and longhands. An
        // empty longhand could otherwise erase a restored value.
        element.style.removeProperty('overflow');
        element.style.removeProperty('overflow-x');
        element.style.removeProperty('overflow-y');
    }
    for (const [property, snapshot] of styles) {
        if ((property === 'overflow-anchor') !== anchorsOnly) {
            continue;
        }
        if (snapshot.value) {
            element.style.setProperty(property, snapshot.value, snapshot.priority);
        } else if (anchorsOnly || !property.startsWith('overflow')) {
            element.style.removeProperty(property);
        }
    }
}

/**
 * Hold document position through synchronous layout changes. Hiding the scrollbar can reflow text.
 * Reading coordinates after the write forces layout before restoring the position without smooth
 * scrolling.
 */
function preserveScrollPosition(documentRef: Document, update: () => void): void {
    const view = documentRef.defaultView;
    const x = view?.scrollX ?? 0;
    const y = view?.scrollY ?? 0;
    update();
    if (view && (view.scrollX !== x || view.scrollY !== y)) {
        view.scrollTo({ left: x, top: y, behavior: 'instant' });
    }
}

/**
 * Locks the page without shifting its content. Use the actual root width to account for an
 * existing scrollbar gutter, then compensate with body padding. Suspend scroll anchoring during
 * reflow. Preserve the original scroll context for sticky headers and sidebars, including an
 * independently scrolling body. Nested modals share one snapshot and reference count.
 * @param documentRef Document to lock.
 * @returns An idempotent release function, or null if the document lacks a body or layout support.
 */
export function acquireBodyScrollLock(documentRef: Document): (() => void) | null {
    const body = documentRef.body;
    // Server documents have no layout. An initially open panel must never lock the background
    // during SSR.
    if (
        !body ||
        !documentRef.defaultView ||
        typeof documentRef.documentElement.getBoundingClientRect !== 'function'
    ) {
        return null;
    }
    let state = bodyScrollLocks.get(documentRef);
    if (!state || state.body !== body) {
        const root = documentRef.documentElement;
        const rootStyle = documentRef.defaultView.getComputedStyle(root);
        const bodyStyle = documentRef.defaultView.getComputedStyle(body);
        const leftBorder = Number.parseFloat(rootStyle?.borderLeftWidth ?? '0') || 0;
        const paddingProperty = root.clientLeft > leftBorder ? 'padding-left' : 'padding-right';
        state = {
            body,
            root,
            paddingProperty,
            bodyOverflow: bodyLockOverflow(rootStyle, bodyStyle),
            bodyStyles: captureStyles(body, [
                'overflow',
                'overflow-x',
                'overflow-y',
                paddingProperty,
                'overflow-anchor',
            ]),
            rootStyles: captureStyles(root, [
                'overflow',
                'overflow-x',
                'overflow-y',
                'overflow-anchor',
            ]),
            count: 0,
        };
        bodyScrollLocks.set(documentRef, state);
    }
    if (state.count === 0) {
        const { root, paddingProperty, bodyOverflow } = state;
        const view = documentRef.defaultView;
        const widthBeforeLock = root.getBoundingClientRect().width;
        const padding =
            Number.parseFloat(
                view?.getComputedStyle(body).getPropertyValue(paddingProperty) ?? '0',
            ) || 0;
        preserveScrollPosition(documentRef, (): void => {
            root.style.setProperty('overflow-anchor', 'none');
            body.style.setProperty('overflow-anchor', 'none');
            root.style.setProperty('overflow', 'hidden', 'important');
            body.style.setProperty('overflow', bodyOverflow, 'important');
            const releasedWidth =
                widthBeforeLock > 0
                    ? Math.max(0, root.getBoundingClientRect().width - widthBeforeLock)
                    : 0;
            if (releasedWidth > 0) {
                body.style.setProperty(
                    paddingProperty,
                    `${padding + releasedWidth}px`,
                    'important',
                );
            }
        });
    }
    state.count += 1;
    let released = false;

    /**
     * Restore layout after the last layer closes. Keep the current position so programmatic
     * scrolling during the modal session survives.
     */
    return (): void => {
        if (released) {
            return;
        }
        released = true;
        const current = bodyScrollLocks.get(documentRef);
        if (!current || current !== state) {
            return;
        }
        current.count = Math.max(0, current.count - 1);
        if (current.count > 0) {
            return;
        }
        preserveScrollPosition(documentRef, (): void => {
            restoreStyles(current.body, current.bodyStyles);
            restoreStyles(current.root, current.rootStyles);
        });
        restoreStyles(current.body, current.bodyStyles, true);
        restoreStyles(current.root, current.rootStyles, true);
        bodyScrollLocks.delete(documentRef);
    };
}

/**
 * Adapts the shared scroll lock to CDK Overlay. Each layer gets a separate release handle.
 * Repeated enable and disable calls are safe.
 * @param documentRef Document for the scroll strategy.
 * @returns CDK strategy backed by the shared modal lock.
 */
export function createBodyScrollLockStrategy(documentRef: Document): ScrollStrategy {
    let release: (() => void) | null = null;
    return {
        // The strategy controls the document directly and needs no OverlayRef.
        attach: () => {},
        enable: () => {
            release ??= acquireBodyScrollLock(documentRef);
        },
        disable: () => {
            release?.();
            release = null;
        },
    };
}

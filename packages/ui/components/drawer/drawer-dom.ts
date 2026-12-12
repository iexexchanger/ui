import { getUiTabStops as drawerTabStops } from '../../utils/focus';

/**
 * Keeps Drawer's internal name for the shared keyboard focus algorithm. Dialog uses the same
 * visibility, `inert`, and `tabindex` ordering checks.
 */
export { getUiTabStops as drawerTabStops } from '../../utils/focus';

import type { UiDrawerFocusTarget } from './drawer.types';

/**
 * Node accessibility before the current modal stack first blocked it. Capture the caller's
 * values before another drawer can apply temporary attributes.
 */
interface DrawerIsolationSnapshot {
    readonly inert: boolean;
    readonly ariaHidden: string | null;
}

/**
 * Separate registrations preserve activation order even when they share a host.
 */
interface DrawerIsolationBranch {
    readonly host: HTMLElement;
}

/**
 * Isolation is scoped to the document. Keep the top open branch accessible. Tracking modal
 * owners separately from active branches lets a nonmodal child open above a modal parent
 * without unlocking the page.
 */
interface DrawerDocumentIsolation {
    readonly branches: DrawerIsolationBranch[];
    readonly modals: DrawerIsolationBranch[];
    readonly blocked: Map<HTMLElement, DrawerIsolationSnapshot>;
}

const documentIsolations = new WeakMap<Document, DrawerDocumentIsolation>();

/**
 * Root drawers with absolute backdrops share a positioned `body`. Restore the original inline
 * style only after removing the last portal.
 */
interface DrawerDocumentBackdropLease {
    readonly previousPosition: string;
    readonly changedPosition: boolean;
    count: number;
}

const documentBackdropLeases = new WeakMap<Document, DrawerDocumentBackdropLease>();

/**
 * Anchors an absolute backdrop to the document even after the page scrolls.
 *
 * Safari 26 needs an absolutely positioned backdrop and a positioned `body`. Preserve any
 * positioning set by the application. Count portal owners so closing one drawer leaves the
 * others in place.
 *
 * @param documentRef Document receiving the drawer backdrop.
 * @returns Idempotent cleanup that restores the original positioning.
 */
export function acquireDrawerDocumentBackdrop(documentRef: Document): () => void {
    const body = documentRef.body;
    let lease = documentBackdropLeases.get(documentRef);
    if (!lease) {
        const position = documentRef.defaultView?.getComputedStyle(body).position;
        const changedPosition = !position || position === 'static';
        lease = { previousPosition: body.style.position, changedPosition, count: 0 };
        documentBackdropLeases.set(documentRef, lease);
        if (changedPosition) {
            body.style.position = 'relative';
        }
    }
    lease.count += 1;
    let released = false;
    return (): void => {
        if (released) {
            return;
        }
        released = true;
        const activeLease = documentBackdropLeases.get(documentRef);
        if (!activeLease || --activeLease.count > 0) {
            return;
        }
        if (activeLease.changedPosition && body.style.position === 'relative') {
            body.style.position = activeLease.previousPosition;
        }
        documentBackdropLeases.delete(documentRef);
    };
}

/**
 * Registers the accessible drawer branch for its lifetime on the stack.
 *
 * A parent drawer may have hidden a retained `keepMounted` portal. Registration recalculates
 * isolation and releases its host, including for nonmodal children. A closing layer stays on
 * top until released.
 *
 * @param portalHost Outer HTML wrapper of the activated portal.
 * @returns Idempotent cleanup to unregister after the exit transition.
 */
export function registerDrawerIsolationBranch(portalHost: HTMLElement): () => void {
    return acquireDrawerIsolationEntry(portalHost, 'branches');
}

/**
 * Keeps the background locked until the drawer finishes closing.
 *
 * All owners share the document's top branch. Reopening a retained child unlocks its wrapper.
 * Closing it restores access to the parent. Release restores the caller's original `inert` and
 * `aria-hidden` values.
 *
 * @param portalHost Outer HTML wrapper of the modal portal.
 * @returns Idempotent cleanup that releases the modal lock.
 */
export function isolateDrawerBackground(portalHost: HTMLElement): () => void {
    return acquireDrawerIsolationEntry(portalHost, 'modals');
}

/**
 * Adds one entry to the document's shared isolation state.
 *
 * Cleanup removes only this registration. Releasing a lower layer preserves access to the top
 * layer. Empty state retains no DOM nodes.
 *
 * @param portalHost Wrapper that owns this registration.
 * @param collection Whether the entry tracks an active branch or a modal lock.
 * @returns Cleanup for this entry.
 */
function acquireDrawerIsolationEntry(portalHost: HTMLElement, collection: 'branches' | 'modals'): () => void {
    const documentRef = portalHost.ownerDocument;
    let state = documentIsolations.get(documentRef);
    if (!state) {
        state = { branches: [], modals: [], blocked: new Map() };
        documentIsolations.set(documentRef, state);
    }
    const entry: DrawerIsolationBranch = { host: portalHost };
    state[collection].push(entry);
    syncDrawerIsolation(state);
    let released = false;
    return (): void => {
        if (released) {
            return;
        }
        released = true;
        const index = state[collection].indexOf(entry);
        if (index !== -1) {
            state[collection].splice(index, 1);
        }
        syncDrawerIsolation(state);
        if (state.branches.length === 0 && state.modals.length === 0) {
            documentIsolations.delete(documentRef);
        }
    };
}

/**
 * Applies only the changes needed to isolate the new top portal.
 *
 * Release the newly active branch before blocking the background. Keep original snapshots for
 * nodes that stay blocked. Leave live regions, the global notification portal, and document
 * infrastructure accessible. Exempt only the toaster portal so the rest of the parent
 * application stays isolated.
 *
 * @param state Active drawer state for one document.
 */
function syncDrawerIsolation(state: DrawerDocumentIsolation): void {
    const portalHost =
        state.modals.length > 0 ? (state.branches.at(-1)?.host ?? state.modals.at(-1)?.host) : undefined;
    const nextBlocked = new Set<HTMLElement>();
    if (portalHost) {
        const documentRef = portalHost.ownerDocument;
        const view = documentRef.defaultView;
        for (
            let current: HTMLElement | null = portalHost;
            current?.parentElement;
            current = current.parentElement
        ) {
            for (const sibling of Array.from(current.parentElement.children)) {
                if (
                    sibling !== current &&
                    view &&
                    sibling instanceof view.HTMLElement &&
                    !sibling.matches('script,style,link,[aria-live],[data-ui-toaster-portal]')
                ) {
                    nextBlocked.add(sibling);
                }
            }
            if (current.parentElement === documentRef.body) {
                break;
            }
        }
    }
    for (const [element, snapshot] of state.blocked) {
        if (nextBlocked.has(element)) {
            continue;
        }
        element.inert = snapshot.inert;
        if (snapshot.ariaHidden === null) {
            element.removeAttribute('aria-hidden');
        } else {
            element.setAttribute('aria-hidden', snapshot.ariaHidden);
        }
        state.blocked.delete(element);
    }
    for (const element of nextBlocked) {
        if (state.blocked.has(element)) {
            continue;
        }
        state.blocked.set(element, {
            inert: element.inert,
            ariaHidden: element.getAttribute('aria-hidden'),
        });
        element.inert = true;
        element.setAttribute('aria-hidden', 'true');
    }
}

/**
 * Identifies events in the global notification portal above a modal drawer. Toaster owns its
 * keyboard handling, actions, and focus return. Drawer ignores its elements when checking for
 * outside presses or focus loss.
 *
 * @param target Original DOM event target, possibly a text node.
 * @param documentRef Drawer document used to check nodes against their own window's types.
 * @returns `true` if the target belongs to the dedicated global notification portal.
 */
export function isDrawerToasterTarget(target: EventTarget | null, documentRef: Document): boolean {
    const view = documentRef.defaultView;
    if (!view || !(target instanceof view.Node)) {
        return false;
    }
    const element = target instanceof view.Element ? target : target.parentElement;
    return element ? element.closest('[data-ui-toaster-portal]') !== null : false;
}

/**
 * Resolves the caller's preferred focus target without unsafe casts.
 *
 * Invoke the callback immediately before moving focus so it can find elements created after the
 * portal.
 *
 * @param target Explicit focus policy.
 * @param fallback Element to use when no policy is specified.
 * @param panel Drawer to search for the first focusable element.
 * @returns Focus target, or `null` if focus was explicitly disabled.
 */
export function resolveDrawerFocus(
    target: UiDrawerFocusTarget | undefined,
    fallback: HTMLElement | null,
    panel: HTMLElement,
): HTMLElement | null {
    if (target === false) {
        return null;
    }
    if (typeof target === 'function') {
        return target();
    }
    if (target === true) {
        return drawerTabStops(panel)[0] ?? fallback;
    }
    return target ?? fallback;
}

/**
 * Finds the longest CSS transition, including delays and reduced motion settings.
 *
 * Match durations and delays using CSS list rules. Use the result as a fallback deadline if the
 * browser omits `transitionend`.
 *
 * @param panel Element whose computed styles define the transition.
 * @returns Maximum time to completion in milliseconds.
 */
export function drawerTransitionDuration(panel: HTMLElement): number {
    const style = panel.ownerDocument.defaultView?.getComputedStyle(panel);
    if (!style) {
        return 0;
    }
    const durations = style.transitionDuration.split(',').map(cssTime);
    const delays = style.transitionDelay.split(',').map(cssTime);
    return Math.max(
        0,
        ...durations.map((duration, index) => duration + (delays[index % delays.length] ?? 0)),
    );
}

/**
 * Converts a browser-computed time in seconds or milliseconds.
 *
 * Empty or invalid values resolve to zero.
 *
 * @param value Computed CSS time in `s` or `ms`.
 * @returns Finite duration in milliseconds.
 */
function cssTime(value: string): number {
    const number = Number.parseFloat(value);
    return Number.isFinite(number) ? number * (value.trim().endsWith('ms') ? 1 : 1000) : 0;
}

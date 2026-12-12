import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, inject } from '@angular/core';

/**
 * Distinguishes a hidden ancestor's missing layout from inherited visibility. A child can override
 * `visibility` but cannot undo an ancestor's `display: none`.
 */
interface CommandContentVisibility {
    readonly displayed: boolean;
    readonly visible: boolean;
}

/**
 * Receives one separator's result from a shared list scan. The element keeps its identity when
 * Angular reorders the view.
 */
interface CommandSeparatorRegistration {
    readonly element: HTMLElement;
    readonly update: (visible: boolean) => void;
}

/**
 * Manages all separators in one region with a single observer. Reads styles for each content
 * element and ancestor at most once per pass.
 */
class CommandSeparatorListVisibility {
    private readonly registrations = new Map<HTMLElement, CommandSeparatorRegistration>();
    private readonly observer: MutationObserver;
    private observedAncestors: readonly HTMLElement[] | null = null;
    private refreshQueued = false;
    private destroyed = false;

    /**
     * Observes the list. Changes to a separator's own display do not require a rescan because
     * separators are excluded from command content.
     *
     * @param container List or parent of standalone separators.
     * @param view Window that owns the elements.
     */
    constructor(
        private readonly container: HTMLElement,
        private readonly view: Window & typeof globalThis,
    ) {
        this.observer = new view.MutationObserver((records: MutationRecord[]): void => {
            const contentChanged = records.some(
                (record: MutationRecord): boolean =>
                    record.type !== 'attributes' ||
                    record.attributeName !== 'style' ||
                    !(record.target instanceof view.HTMLElement) ||
                    !this.registrations.has(record.target),
            );
            if (contentChanged) {
                this.refresh();
            }
        });
        this.synchronizeObservation();
    }

    /**
     * Batches initial registrations into a single microtask.
     *
     * @param registration Separator element and callback for visibility updates.
     */
    register(registration: CommandSeparatorRegistration): void {
        this.registrations.set(registration.element, registration);
        if (this.refreshQueued || this.destroyed) {
            return;
        }
        this.refreshQueued = true;
        queueMicrotask((): void => {
            if (this.refreshQueued && !this.destroyed) {
                this.refresh();
            }
        });
    }

    /**
     * Removes this registration without disturbing a newer one.
     *
     * @param registration Previously registered entry.
     * @returns Whether the region still has registered separators.
     */
    unregister(registration: CommandSeparatorRegistration): boolean {
        if (this.registrations.get(registration.element) === registration) {
            this.registrations.delete(registration.element);
        }
        return this.registrations.size > 0;
    }

    /**
     * Releases DOM references and cancels the pending initial scan.
     */
    destroy(): void {
        this.destroyed = true;
        this.refreshQueued = false;
        this.observer.disconnect();
        this.registrations.clear();
        this.observedAncestors = null;
    }

    /**
     * Scans sibling elements in linear passes to determine content visibility and the state of
     * every separator. Nested groups share ancestor snapshots.
     */
    private refresh(): void {
        if (this.destroyed) {
            return;
        }
        this.refreshQueued = false;
        this.synchronizeObservation();
        const parents = new Map<HTMLElement, Map<HTMLElement, CommandSeparatorRegistration>>();
        for (const registration of this.registrations.values()) {
            const parent = registration.element.parentElement;
            if (!parent || !this.container.contains(registration.element)) {
                registration.update(false);
                continue;
            }
            const entries =
                parents.get(parent) ?? new Map<HTMLElement, CommandSeparatorRegistration>();
            entries.set(registration.element, registration);
            parents.set(parent, entries);
        }
        const visibility = new Map<Element, CommandContentVisibility>();
        for (const [parent, entries] of parents) {
            const children = Array.from(parent.children);
            const visibleContent = new Set(
                children.filter((element: Element): boolean => {
                    const slot = element.getAttribute('data-slot');
                    return (
                        (slot === 'command-item' || slot === 'command-group') &&
                        this.readVisibility(element, visibility).visible
                    );
                }),
            );
            let remainingContent = visibleContent.size;
            let hasPreviousContent = false;
            for (const element of children) {
                if (visibleContent.has(element)) {
                    remainingContent -= 1;
                    hasPreviousContent = true;
                }
                if (element instanceof this.view.HTMLElement) {
                    entries.get(element)?.update(hasPreviousContent && remainingContent > 0);
                }
            }
        }
    }

    /**
     * Checks ancestors for `hidden` and `display`, then uses the element's computed `visibility`.
     *
     * @param element Content element or ancestor to inspect.
     * @param cache Snapshots collected during this pass.
     * @returns Whether the element participates in layout and is visible.
     */
    private readVisibility(
        element: Element,
        cache: Map<Element, CommandContentVisibility>,
    ): CommandContentVisibility {
        const existing = cache.get(element);
        if (existing) {
            return existing;
        }
        const parent = element.parentElement;
        const parentDisplayed = parent ? this.readVisibility(parent, cache).displayed : true;
        if (!parentDisplayed || element.hasAttribute('hidden')) {
            const hidden = { displayed: false, visible: false };
            cache.set(element, hidden);
            return hidden;
        }
        const style = this.view.getComputedStyle(element);
        const displayed = style.display !== 'none';
        const result = {
            displayed,
            visible: displayed && style.visibility !== 'hidden' && style.visibility !== 'collapse',
        };
        cache.set(element, result);
        return result;
    }

    /**
     * Observes the list subtree and each ancestor's attributes and immediate children. This detects
     * external hiding and reparenting without watching the entire document subtree.
     */
    private synchronizeObservation(): void {
        const ancestors: HTMLElement[] = [];
        for (let parent = this.container.parentElement; parent; parent = parent.parentElement) {
            ancestors.push(parent);
        }
        const previousAncestors = this.observedAncestors;
        if (
            previousAncestors &&
            ancestors.length === previousAncestors.length &&
            ancestors.every(
                (element: HTMLElement, index: number): boolean =>
                    element === previousAncestors[index],
            )
        ) {
            return;
        }
        this.observer.disconnect();
        const options: MutationObserverInit = {
            childList: true,
            attributes: true,
            attributeFilter: ['style', 'class', 'hidden', 'data-slot'],
        };
        this.observer.observe(this.container, { ...options, subtree: true });
        for (const ancestor of ancestors) {
            this.observer.observe(ancestor, options);
        }
        this.observedAncestors = ancestors;
    }
}

/**
 * Groups separators by list within one Angular application. No module-level state is shared across
 * SSR requests.
 */
@Injectable({ providedIn: 'root' })
export class UiCommandSeparatorVisibility {
    private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
    private readonly lists = new Map<HTMLElement, CommandSeparatorListVisibility>();

    /**
     * Disconnects observers on application destruction.
     */
    constructor() {
        inject(DestroyRef).onDestroy((): void => {
            for (const list of this.lists.values()) {
                list.destroy();
            }
            this.lists.clear();
        });
    }

    /**
     * Registers the rendered browser element. Standalone separators use their nearest parent and
     * require no Command root.
     *
     * @param element Separator element.
     * @param update Callback for computed visibility.
     * @returns An idempotent cleanup function that removes the entry and disconnects the last
     * observer.
     */
    register(element: HTMLElement, update: (visible: boolean) => void): () => void {
        const container =
            element.parentElement?.closest<HTMLElement>('[data-slot="command-list"]') ??
            element.parentElement;
        const view = element.ownerDocument.defaultView;
        if (!this.browser || !container || !view?.MutationObserver) {
            return (): void => {};
        }
        let list = this.lists.get(container);
        if (!list) {
            list = new CommandSeparatorListVisibility(container, view);
            this.lists.set(container, list);
        }
        const owner = list;
        const registration = { element, update };
        owner.register(registration);
        let released = false;
        return (): void => {
            if (released) {
                return;
            }
            released = true;
            if (!owner.unregister(registration)) {
                owner.destroy();
                this.lists.delete(container);
            }
        };
    }
}

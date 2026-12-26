import { afterRenderEffect, booleanAttribute, Directive, ElementRef, inject, input } from '@angular/core';

/**
 * Tracks open layers and event ownership per document. Only anchored descendants have logical
 * parent links. Independent windows form boundaries when checking focus ownership.
 */
interface LayerStack {
    /** Panels in opening order, oldest first. Portal nesting does not determine stack order. */
    readonly panels: HTMLElement[];
    /** Only anchored panels can have a logical owner outside their own DOM. */
    readonly anchors: WeakMap<HTMLElement, () => HTMLElement | null>;
    /** Weak keys let the browser collect events once dispatch finishes. */
    readonly events: WeakMap<Event, HTMLElement | null>;
    /** Use one capture listener per document across all layers. */
    readonly capture: (event: Event) => void;
}

const stacks = new WeakMap<Document, LayerStack>();
const LAYER_EVENT_TYPES = ['pointerdown', 'mousedown', 'click', 'keydown', 'focusin', 'focusout'] as const;

/**
 * Gets the stack for a single document, isolated from other windows and frames. Register listeners
 * on the first layer and remove them with the last.
 * @param documentRef Document containing the panels.
 * @returns That document's shared stack of open layers.
 */
function stackFor(documentRef: Document): LayerStack {
    const existing = stacks.get(documentRef);
    if (existing) {
        return existing;
    }

    const panels: HTMLElement[] = [];
    const events = new WeakMap<Event, HTMLElement | null>();
    const stack: LayerStack = {
        panels,
        anchors: new WeakMap(),
        events,
        capture: (event) => { events.set(event, panels.at(-1) ?? null); },
    };
    stacks.set(documentRef, stack);
    return stack;
}

/**
 * Record ownership during capture. A child can close before the parent handles Escape or a click,
 * but the event still belongs to the child. Install shared listeners only while the stack has
 * entries.
 * @param panel Panel to register.
 * @param getAnchor Returns the current anchor for connected panels. Omit for independent windows.
 * @returns Idempotent cleanup for the registration, anchor link, and shared listeners.
 */
export function registerUiLayer(panel: HTMLElement, getAnchor?: () => HTMLElement | null): () => void {
    const documentRef = panel.ownerDocument;
    const stack = stackFor(documentRef);
    if (stack.panels.length === 0) {
        for (const type of LAYER_EVENT_TYPES) {
            documentRef.addEventListener(type, stack.capture, true);
        }
    }
    stack.panels.push(panel);
    if (getAnchor) {
        stack.anchors.set(panel, getAnchor);
    }

    let released = false;
    return () => {
        if (released) {
            return;
        }
        released = true;

        stack.anchors.delete(panel);
        const index = stack.panels.indexOf(panel);
        if (index !== -1) {
            stack.panels.splice(index, 1);
        }
        if (stack.panels.length === 0) {
            for (const type of LAYER_EVENT_TYPES) {
                documentRef.removeEventListener(type, stack.capture, true);
            }
            // Keep the event map alive for the remaining handlers of the same event.
        }
    };
}

/**
 * Follows DOM containment and open anchored descendants. Independent dialogs and drawers have no
 * anchor, so their focus belongs to them even when a parent opened them. Read anchors lazily to
 * handle replacements and track visited nodes to avoid cycles.
 * @param panel Owning panel including its portaled content.
 * @param node Node to test, usually the focused element.
 * @returns Whether the panel owns the node directly or through an anchored descendant.
 */
export function uiLayerContainsNode(panel: HTMLElement | null | undefined, node: Node | null): boolean {
    if (!panel || !node) {
        return false;
    }
    const stack = stacks.get(panel.ownerDocument);
    const visited = new Set<Node>();
    let current: Node | null = node;
    while (current && !visited.has(current)) {
        visited.add(current);
        let containingLayer: HTMLElement | undefined;
        for (let index = (stack?.panels.length ?? 0) - 1; index >= 0; index--) {
            const layer = stack?.panels[index];
            if (layer?.contains(current)) {
                containingLayer = layer;
                break;
            }
        }
        // A separate window still owns its focus in a custom container inside the panel. The
        // panel's own layer or an outer wrapper must not interfere with ordinary containment.
        if (!containingLayer || containingLayer === panel || containingLayer.contains(panel)) {
            return panel.contains(current);
        }
        current = stack?.anchors.get(containingLayer)?.() ?? null;
    }
    return false;
}

/**
 * Restrict shortcuts to the panel that owned the key at capture time. Closing a child
 * during the same event must not dispatch a second action on the parent.
 */
export function uiShortcutOwner(event: KeyboardEvent, host: HTMLElement): boolean {
    const stack = stacks.get(host.ownerDocument);
    const owner = stack?.events.has(event) ? stack.events.get(event) : stack?.panels.at(-1);
    return !owner || owner.contains(host);
}

/** Only the layer that was on top when dispatch began can dismiss itself. */
export function uiLayerOwnsEvent(event: Event, panel: HTMLElement | null | undefined): boolean {
    if (!panel) {
        return false;
    }

    const stack = stacks.get(panel.ownerDocument);
    const owner = stack?.events.has(event) ? stack.events.get(event) : stack?.panels.at(-1);
    return owner === null || owner === undefined || owner === panel;
}

/**
 * Registers the panel after browser rendering. Angular skips this on the server and cancels the
 * callback if the directive is destroyed first.
 */
@Directive({ selector: '[uiLayer]' })
export class UiLayerDirective {
    /** Closing panels can remain in the DOM for animation without receiving new events. */
    readonly enabled = input(true, { alias: 'uiLayer', transform: booleanAttribute });

    constructor() {
        const panel = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
        afterRenderEffect((onCleanup) => {
            if (this.enabled()) {
                onCleanup(registerUiLayer(panel));
            }
        });
    }
}

/**
 * Snapshot layer relationships for the optional developer inspector. Numeric references
 * describe the stack without exposing DOM nodes, labels, field values or user content.
 */
export function describeUiLayers(documentRef: Document): readonly string[] {
    const stack = stacks.get(documentRef);
    if (!stack) return [];
    return stack.panels.map((panel, index) => {
        const anchor = stack.anchors.get(panel)?.();
        let parent = -1;
        if (anchor) {
            for (let i = index - 1; i >= 0; i--) {
                if (stack.panels[i].contains(anchor)) {
                    parent = i;
                    break;
                }
            }
        }
        const focus = panel.contains(documentRef.activeElement) ? ' · focus' : '';
        const type = panel.getAttribute('role') ?? panel.localName;
        const link = parent < 0 ? '' : ' under #' + (parent + 1);
        return '#' + (index + 1) + ' ' + type + link + focus;
    });
}

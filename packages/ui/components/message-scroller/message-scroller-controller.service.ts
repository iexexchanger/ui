import { isPlatformBrowser } from '@angular/common';
import {
    DestroyRef,
    Injectable,
    NgZone,
    PLATFORM_ID,
    computed,
    inject,
    signal,
} from '@angular/core';
import {
    firstVisibleRow,
    messageScrollTop,
    nonNegativePixels,
    type MessageRowGeometry,
    visibleMessageRange,
} from './message-scroller.geometry';
import type {
    UiMessageScrollerApi,
    UiMessageScrollerOptions,
    UiMessageScrollerScrollable,
    UiMessageScrollerScrollOptions,
    UiMessageScrollerVisibility,
} from './message-scroller.types';

import {
    MessageMeasurements,
    type MessageLayout,
    type MessageRegistration,
} from './message-scroller-measurements';

/**
 * Anchor row that preserves the reading position when history is prepended or an attachment loads.
 */
interface ReadingPosition {
    readonly element: HTMLElement;
    readonly offset: number;
}

/**
 * Pending command waiting for the first nonempty message set.
 */
interface PendingMessageJump {
    readonly messageId: string;
    readonly options: UiMessageScrollerScrollOptions;
}

/**
 * An explicit jump keeps the target row anchored while the browser refines its size. The first user
 * gesture releases both the anchor and automatic following.
 */
interface ActiveMessageJump {
    readonly element: HTMLElement;
    readonly options: UiMessageScrollerScrollOptions;
    target: number;
}

/**
 * Protects smooth scrolling to an edge from restoration of the previous reading position. Height
 * updates can adjust only a jump to the end.
 */
interface ActiveEdgeJump {
    readonly direction: 'start' | 'end';
    readonly behavior: ScrollBehavior;
    target: number;
}

/**
 * Manages one conversation and releases its resources with the provider. Batches changes into one
 * `requestAnimationFrame`. Only DOM or size changes trigger measurements. Ordinary scrolling reuses
 * cached geometry.
 *
 * Streaming into the last row measures the changed suffix and the boundaries of the cached prefix,
 * avoiding a layout read for every earlier row. Signals notify templates only when button
 * availability or requested visibility changes. Each viewport and content binding owns its cleanup
 * so a stale binding cannot detach a newer one on the same element.
 */
@Injectable()
export class UiMessageScrollerController implements UiMessageScrollerApi {
    private readonly destroyRef = inject(DestroyRef);
    private readonly zone = inject(NgZone);
    private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
    private readonly scrollableState = signal<UiMessageScrollerScrollable>(
        { start: false, end: false },
        {
            equal: (left, right) => left.start === right.start && left.end === right.end,
        },
    );
    private readonly visibilityState = signal<UiMessageScrollerVisibility>(
        { visibleMessageIds: [], currentAnchorId: null },
        {
            equal: (left, right) =>
                left.currentAnchorId === right.currentAnchorId &&
                left.visibleMessageIds.length === right.visibleMessageIds.length &&
                left.visibleMessageIds.every((id, index) => id === right.visibleMessageIds[index]),
        },
    );

    /**
     * Read-only signals expose state derived from geometry.
     */
    readonly scrollable = this.scrollableState.asReadonly();
    readonly visibility = this.visibilityState.asReadonly();
    private readonly pendingScrollState = signal(true);
    private readonly autoscrollingState = signal(false);
    readonly pendingScroll = this.pendingScrollState.asReadonly();
    readonly autoscrolling = this.autoscrollingState.asReadonly();
    readonly scrollableAttribute = computed(() => {
        const state = this.scrollable();
        return (
            [state.start ? 'start' : '', state.end ? 'end' : ''].filter(Boolean).join(' ') || null
        );
    });

    private options: UiMessageScrollerOptions = {
        autoScroll: false,
        defaultScrollPosition: 'end',
        scrollEdgeThreshold: 8,
        scrollPreviousItemPeek: 64,
        scrollMargin: 0,
    };
    private viewport: HTMLElement | null = null;
    private content: HTMLElement | null = null;
    private spacer: HTMLElement | null = null;
    private viewportCleanup: (() => void) | null = null;
    private contentBinding: symbol | null = null;
    private contentObserver: MutationObserver | null = null;
    private resizeObserver: ResizeObserver | null = null;
    private readonly registrations = new Map<HTMLElement, MessageRegistration>();
    private readonly measurements = new MessageMeasurements(this.registrations);
    private previousFirstElement: HTMLElement | null = null;
    private handledAnchors = new WeakSet<HTMLElement>();
    private readingPosition: ReadingPosition | null = null;
    private heldAnchor: HTMLElement | null = null;
    private mode: 'reading' | 'following' | 'anchored' = 'reading';
    private pendingJump: PendingMessageJump | null = null;
    private activeJump: ActiveMessageJump | null = null;
    private edgeJump: ActiveEdgeJump | null = null;
    private defaultApplied = false;
    private preserveScrollOnPrepend = true;
    private spacerHeight = 0;
    private previousScrollTop = 0;
    private layoutDirty = true;
    /**
     * Remember user gestures between DOM changes and the next frame. That frame may update geometry
     * but must not pin a new question or restore the position saved before manual scrolling.
     */
    private readerInterruptedLayout = false;
    private frame: number | null = null;
    private scrollEndTimer: number | null = null;
    private pendingHome: { readonly event: KeyboardEvent; readonly startTop: number } | null = null;
    private programmatic = false;
    private programTarget: number | null = null;
    private visibilityConsumers = 0;
    private destroyed = false;
    private configured = false;

    /**
     * Scopes cleanup to the provider. Each conversation has its own position, event handlers, and
     * observers.
     */
    constructor() {
        this.destroyRef.onDestroy(() => this.destroy());
    }

    /**
     * Applies reactive provider settings without rebuilding DOM subscriptions. A new initial
     * position triggers a jump without hiding an already visible conversation.
     */
    configure(options: UiMessageScrollerOptions): void {
        const previous = this.options;
        this.options = {
            ...options,
            scrollEdgeThreshold: nonNegativePixels(options.scrollEdgeThreshold),
            scrollPreviousItemPeek: nonNegativePixels(options.scrollPreviousItemPeek),
            scrollMargin: nonNegativePixels(options.scrollMargin),
        };
        if (this.configured && previous.defaultScrollPosition !== options.defaultScrollPosition) {
            this.releaseToReader();
            this.defaultApplied = false;
        }
        this.configured = true;
        if (!this.viewport) {
            this.pendingScrollState.set(options.defaultScrollPosition !== 'start');
        }
        if (!options.autoScroll && this.mode === 'following') {
            this.mode = 'reading';
        } else if (options.autoScroll && !previous.autoScroll && this.atEnd()) {
            this.mode = 'following';
        }
        this.schedule(true);
    }

    /**
     * Connects the viewport after the first browser render. Skips measurements and browser
     * resources on the server.
     * @param element Current scroll container.
     * @returns Cleanup for this binding only, even if the node is reused.
     */
    attachViewport(element: HTMLElement): () => void {
        if (!this.browser || this.destroyed) {
            return () => {};
        }
        this.viewportCleanup?.();
        this.viewport = element;
        const cleanups: Array<() => void> = [];
        this.zone.runOutsideAngular(() => {
            this.listen(element, 'scroll', () => this.onScroll(), cleanups);
            this.listen(element, 'scrollend', () => this.onScrollEnd('scrollend'), cleanups);
            this.listen(element, 'wheel', () => this.releaseToReader(), cleanups);
            this.listen(element, 'touchmove', () => this.releaseToReader(), cleanups);
            this.listen(
                element,
                'pointerdown',
                (event) => {
                    if (event.target === element) {
                        this.releaseToReader();
                    }
                },
                cleanups,
            );
            this.listen(
                element,
                'keydown',
                (event) => {
                    if (event instanceof KeyboardEvent) this.onViewportKey(event);
                },
                cleanups,
            );
            this.listen(
                element,
                'click',
                (event) => {
                    const target = event.target;
                    if (
                        target instanceof Element &&
                        target.closest(
                            'a, button, input, textarea, select, [contenteditable="true"]',
                        )
                    ) {
                        this.releaseToReader();
                    }
                },
                cleanups,
            );
            this.listen(
                element.ownerDocument,
                'keydown',
                (event) => {
                    const keyboard = event as KeyboardEvent;
                    if (
                        (keyboard.ctrlKey || keyboard.metaKey) &&
                        keyboard.key.toLowerCase() === 'f'
                    ) {
                        this.releaseToReader();
                    }
                },
                cleanups,
            );
            this.listen(
                element.ownerDocument,
                'selectionchange',
                () => {
                    const selection = element.ownerDocument.getSelection();
                    if (
                        selection &&
                        !selection.isCollapsed &&
                        selection.anchorNode &&
                        element.contains(selection.anchorNode)
                    ) {
                        this.releaseToReader();
                    }
                },
                cleanups,
            );
            const view = element.ownerDocument.defaultView;
            if (view) {
                this.listen(view, 'resize', () => this.invalidateGeometry(), cleanups);
            }
            if (typeof ResizeObserver !== 'undefined') {
                this.resizeObserver = new ResizeObserver((entries) => this.onResize(entries));
                this.resizeObserver.observe(element);
                if (this.content) {
                    this.resizeObserver.observe(this.content);
                }
                for (const row of this.registrations.keys()) {
                    this.resizeObserver.observe(row);
                }
            }
        });
        this.measurements.invalidate();
        /**
         * Replacing the viewport already disconnected the old observer. Its cleanup must leave a
         * newer binding on the same DOM node intact.
         */
        const release = (): void => {
            if (this.viewportCleanup !== release) return;
            this.viewportCleanup = null;
            for (const cleanup of cleanups) {
                cleanup();
            }
            this.resizeObserver?.disconnect();
            this.resizeObserver = null;
            this.cancelFrame();
            this.readerInterruptedLayout = false;
            this.finishProgrammaticScroll();
            if (this.viewport === element) {
                this.viewport = null;
                this.resetDetachedViewport();
            }
        };
        this.viewportCleanup = release;
        this.schedule(true);
        return release;
    }

    /**
     * Connects the content and its trailing spacer. Batches text and attachment changes into one
     * frame and ignores the spacer's own styles to avoid observer loops.
     *
     * Nested markup changes affect geometry. Only adding, removing, or moving a subtree with a
     * registered row invalidates order. A deferred call after destruction creates no observer.
     * @param element New content root, replacing observation of the previous node.
     * @param spacer Trailing space used to anchor this conversation.
     * @returns Cleanup when this content is removed.
     */
    attachContent(element: HTMLElement, spacer: HTMLElement): () => void {
        if (!this.browser || this.destroyed) return () => {};
        const binding = Symbol();
        this.contentBinding = binding;
        if (this.content && this.content !== element) {
            this.resizeObserver?.unobserve(this.content);
            this.setSpacer(0);
        }
        this.content = element;
        this.spacer = spacer;
        this.measurements.invalidate(true);
        this.resizeObserver?.observe(element);
        if (typeof MutationObserver !== 'undefined') {
            this.contentObserver?.disconnect();
            this.contentObserver = new MutationObserver((records) => {
                this.onContentMutation(records);
            });
            this.contentObserver.observe(element, {
                childList: true,
                characterData: true,
                subtree: true,
                attributes: true,
                attributeFilter: ['class', 'style', 'hidden'],
            });
        }
        this.schedule(true);
        return () => {
            if (this.contentBinding !== binding) return;
            this.contentBinding = null;
            this.contentObserver?.disconnect();
            this.contentObserver = null;
            this.resizeObserver?.unobserve(element);
            this.content = null;
            this.spacer = null;
            this.spacerHeight = 0;
            this.measurements.invalidate();
            this.schedule(true);
        };
    }

    /**
     * Registers each row by DOM identity. Even a temporarily duplicated `messageId` cannot let one
     * row unregister another.
     */
    registerItem(element: HTMLElement, registration: MessageRegistration): void {
        const previous = this.registrations.get(element);
        if (!previous) this.resizeObserver?.observe(element);
        this.registrations.set(element, registration);
        this.measurements.invalidate(!previous);
        if (!registration.scrollAnchor || previous?.messageId !== registration.messageId) {
            this.handledAnchors.delete(element);
        }
        this.schedule(true);
    }

    /**
     * Releases a row when Angular removes its view. Recomputes the remaining history in the shared
     * frame after rendering.
     */
    unregisterItem(element: HTMLElement): void {
        this.registrations.delete(element);
        this.measurements.forget(element);
        this.resizeObserver?.unobserve(element);
        this.schedule(true);
    }

    /**
     * Allows callers to disable position preservation when replacing or restructuring history. The
     * default `true` also anchors the row as earlier attachments finish loading.
     */
    setPreserveScrollOnPrepend(value: boolean): void {
        this.preserveScrollOnPrepend = value;
    }

    /**
     * Computes visible IDs only on demand. The helper binds the returned idempotent cleanup
     * function to DestroyRef.
     */
    observeVisibility(): () => void {
        this.visibilityConsumers += 1;
        this.schedule(false);
        let released = false;
        return () => {
            if (!released) {
                released = true;
                this.visibilityConsumers -= 1;
                if (this.visibilityConsumers === 0) {
                    this.visibilityState.set({ visibleMessageIds: [], currentAnchorId: null });
                }
            }
        };
    }

    /**
     * Scrolls to the beginning of history and stops following new messages.
     */
    scrollToStart(options: Pick<UiMessageScrollerScrollOptions, 'behavior'> = {}): boolean {
        if (!this.viewport) {
            return false;
        }
        this.prepareExplicitJump();
        this.setSpacer(0);
        this.edgeJump = { direction: 'start', behavior: options.behavior ?? 'smooth', target: 0 };
        this.scrollTo(0, options.behavior ?? 'smooth');
        return true;
    }

    /**
     * Scrolls to the last message and resumes following when `autoScroll` is enabled. The trailing
     * spacer is excluded from the conversation's end.
     */
    scrollToEnd(options: Pick<UiMessageScrollerScrollOptions, 'behavior'> = {}): boolean {
        if (!this.viewport || !this.content) {
            return false;
        }
        this.prepareExplicitJump();
        // Public commands may arrive before MutationObserver delivers pending changes.
        this.measure(true);
        this.mode = this.options.autoScroll ? 'following' : 'reading';
        this.setSpacer(0);
        this.edgeJump = {
            direction: 'end',
            behavior: options.behavior ?? 'smooth',
            target: this.endScrollTop(),
        };
        this.scrollTo(this.endScrollTop(), options.behavior ?? 'smooth', true);
        return true;
    }

    /**
     * Jumps to a mounted message or queues the command until the first load. Once loaded, an
     * unknown ID returns false without further retries.
     */
    scrollToMessage(messageId: string, options: UiMessageScrollerScrollOptions = {}): boolean {
        if (!messageId || this.destroyed) {
            return false;
        }
        const exists = Array.from(this.registrations.values()).some((row) => row.messageId === messageId);
        if (!exists && this.registrations.size > 0) {
            return false;
        }
        this.prepareExplicitJump();
        this.pendingJump = { messageId, options: { ...options } };
        this.schedule(true);
        return true;
    }

    /**
     * Moves focus from a disappearing jump button to the reading area. `preventScroll` preserves
     * the requested position.
     */
    focusViewport(): void {
        this.viewport?.focus({ preventScroll: true });
    }

    /**
     * Attaches a passive listener and retains its cleanup function. The browser handles wheel,
     * touch, and keyboard input without `preventDefault`.
     */
    private listen(
        target: EventTarget,
        type: string,
        listener: EventListener,
        cleanups: Array<() => void>,
    ): void {
        target.addEventListener(type, listener, { passive: true });
        cleanups.push(() => target.removeEventListener(type, listener));
    }

    /**
     * Leave navigation to the browser. A plain Home on the viewport can stop at
     * the bottom when offscreen rows shrink. Remember the original offset only
     * for this gesture so a link, text selection or shortcut keeps its behavior.
     */
    private onViewportKey(event: KeyboardEvent): void {
        const { key, ctrlKey, metaKey } = event;
        const findInPage = (ctrlKey || metaKey) && key.toLowerCase() === 'f';
        const navigation = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '];
        if (!findInPage && !navigation.includes(key)) {
            return;
        }
        this.releaseToReader();
        const viewport = this.viewport;
        if (
            key === 'Home' &&
            viewport &&
            event.target === viewport &&
            viewport.ownerDocument.activeElement === viewport &&
            !viewport.isContentEditable &&
            !event.isComposing &&
            !event.shiftKey &&
            !event.altKey &&
            !ctrlKey &&
            !metaKey
        ) {
            this.pendingHome = { event, startTop: this.previousScrollTop };
            this.armScrollEnd();
        }
    }

    /**
     * Batches changes into the next frame. Frequent scroll events update only derived state while
     * layout remains valid.
     */
    private schedule(layout: boolean): void {
        this.layoutDirty ||= layout;
        const view = this.viewport?.ownerDocument.defaultView;
        if (!this.browser || this.destroyed || !view || this.frame !== null) {
            return;
        }
        this.zone.runOutsideAngular(() => {
            this.frame = view.requestAnimationFrame(() => {
                this.frame = null;
                if (this.layoutDirty) {
                    this.reconcile();
                }
                this.publishState();
            });
        });
    }

    /**
     * Requires a full snapshot when a width or external layout change has unknown effects. For
     * example, resizing can reflow text in every row.
     */
    private invalidateGeometry(): void {
        this.measurements.invalidate();
        this.schedule(true);
    }

    /**
     * Records changed sizes in the cache. A shared frame reads layout so row, width, and content
     * changes do not trigger separate scans.
     */
    private onResize(entries: readonly ResizeObserverEntry[]): void {
        if (this.destroyed || !this.viewport) return;
        this.measurements.resize(entries, this.content);
        this.schedule(true);
    }

    /**
     * Excludes changes to the internal spacer from the next frame. Other mutations identify the
     * rows and wrappers to recheck.
     */
    private onContentMutation(records: readonly MutationRecord[]): void {
        if (this.destroyed || !this.content) return;
        const relevant = records.filter((record) => !this.spacer?.contains(record.target));
        if (relevant.length === 0) return;
        this.measurements.mutate(relevant, this.content);
        this.schedule(true);
    }

    /**
     * Reads the latest snapshot without measuring positions again during scrolling.
     */
    private get layout(): MessageLayout {
        return this.measurements.current;
    }

    /**
     * Refreshes geometry before changing `scrollTop` or spacer height.
     * @param force A synchronous public command can require a refresh before browser notifications
     *     arrive.
     */
    private measure(force = false): void {
        this.measurements.measure(this.viewport, this.content, this.spacer, force);
        this.layoutDirty = false;
    }

    /**
     * Resolves competing updates in priority order. Explicit commands come first, then user
     * gestures between frames, initial positioning, prepended history, new exchanges, current
     * exchange anchoring, and finally following or preserving the reading position.
     */
    private reconcile(): void {
        const previousFirst = this.previousFirstElement;
        const savedReading = this.readingPosition;
        const readerInterruptedLayout = this.readerInterruptedLayout;
        this.readerInterruptedLayout = false;
        this.measure();
        if (!this.viewport || !this.content) {
            return;
        }
        this.pendingScrollState.set(false);
        if (this.layout.rows.length === 0) {
            this.setSpacer(0);
            this.previousFirstElement = null;
            this.readingPosition = null;
            this.heldAnchor = null;
            this.activeJump = null;
            this.scrollTo(0, 'instant');
            return;
        }
        const prepended =
            previousFirst !== null &&
            this.layout.rows.findIndex((row) => row.element === previousFirst) > 0;
        const newAnchors = this.layout.anchors.filter((row) => !this.handledAnchors.has(row.element));
        const firstNewAnchor = newAnchors[0];
        const jump = this.pendingJump;
        if (jump) {
            this.pendingJump = null;
            const row = this.layout.rows.find((item) => item.messageId === jump.messageId);
            if (row) {
                const target = messageScrollTop(
                    row,
                    this.layout,
                    this.viewport.scrollTop,
                    jump.options.align ?? 'start',
                    nonNegativePixels(jump.options.scrollMargin ?? this.options.scrollMargin),
                );
                this.activeJump = { element: row.element, options: jump.options, target };
                this.setSpacer(
                    Math.max(0, target + this.layout.height - this.layout.contentBottom),
                );
                this.scrollTo(target, jump.options.behavior ?? 'smooth');
            }
        } else if (readerInterruptedLayout) {
            this.mode = 'reading';
            this.defaultApplied = true;
        } else if (!this.defaultApplied) {
            this.defaultApplied = true;
            const lastAnchor = this.layout.anchors.at(-1);
            if (this.options.defaultScrollPosition === 'start') {
                this.mode = 'reading';
                this.setSpacer(0);
                this.scrollTo(0, 'instant');
            } else if (
                this.options.defaultScrollPosition === 'last-anchor' &&
                lastAnchor &&
                this.layout.contentBottom - lastAnchor.top > this.layout.height
            ) {
                this.holdAnchor(lastAnchor);
            } else {
                this.mode = this.options.autoScroll ? 'following' : 'reading';
                this.setSpacer(0);
                this.scrollTo(this.endScrollTop(), 'instant');
            }
        } else if (this.activeJump && (newAnchors.length === 0 || prepended)) {
            this.reconcileActiveJump();
        } else if (prepended && this.preserveScrollOnPrepend) {
            this.finishProgrammaticScroll();
            this.restoreReadingPosition(savedReading);
        } else if (firstNewAnchor && !(newAnchors.length > 1 && this.mode === 'following')) {
            this.holdAnchor(firstNewAnchor);
        } else if (this.edgeJump) {
            this.reconcileEdgeJump();
        } else if (this.mode === 'anchored') {
            const held = this.layout.rows.find((row) => row.element === this.heldAnchor);
            if (held) {
                const hadSpacer = this.spacerHeight > 0;
                this.holdAnchor(held);
                if (hadSpacer && this.spacerHeight === 0 && this.options.autoScroll) {
                    this.mode = 'following';
                    this.heldAnchor = null;
                    this.scrollTo(this.endScrollTop(), 'instant');
                }
            } else {
                this.releaseToReader();
                this.setSpacer(0);
            }
        } else if (this.mode === 'following') {
            this.setSpacer(0);
            this.scrollTo(this.endScrollTop(), 'instant');
        } else if (this.preserveScrollOnPrepend) {
            this.restoreReadingPosition(savedReading);
        }
        for (const row of this.layout.anchors) {
            this.handledAnchors.add(row.element);
        }
        this.previousFirstElement = this.layout.rows[0]?.element ?? null;
    }

    /**
     * Anchors the start of an exchange with part of the previous message visible. Shrinks the
     * spacer as the reply grows without animating content height.
     */
    private holdAnchor(row: MessageRowGeometry): void {
        this.activeJump = null;
        this.edgeJump = null;
        this.mode = 'anchored';
        this.heldAnchor = row.element;
        const target = Math.max(
            0,
            row.top -
                this.layout.paddingStart -
                this.options.scrollMargin -
                this.options.scrollPreviousItemPeek,
        );
        this.setSpacer(Math.max(0, target + this.layout.height - this.layout.contentBottom));
        this.scrollTo(target, 'instant');
    }

    /**
     * Refines the target when previously unrendered rows change size. An unchanged target keeps the
     * current animation running. The old reading position cannot override explicit navigation
     * before the next user gesture.
     */
    private reconcileActiveJump(): void {
        const jump = this.activeJump;
        if (!jump || !this.viewport) {
            return;
        }
        const row = this.layout.rows.find((item) => item.element === jump.element);
        if (!row) {
            this.activeJump = null;
            return;
        }
        const target = messageScrollTop(
            row,
            this.layout,
            this.viewport.scrollTop,
            jump.options.align ?? 'start',
            nonNegativePixels(jump.options.scrollMargin ?? this.options.scrollMargin),
        );
        this.setSpacer(Math.max(0, target + this.layout.height - this.layout.contentBottom));
        if (
            Math.abs(target - jump.target) > 0.5 ||
            (!this.programmatic && Math.abs(this.viewport.scrollTop - target) > 0.5)
        ) {
            jump.target = target;
            this.scrollTo(target, this.programmatic ? (jump.options.behavior ?? 'smooth') : 'instant');
        }
    }

    /**
     * Preserves native smooth scrolling while the browser refines offscreen row heights. The
     * previous anchor cannot interrupt a jump to either edge, and an unchanged target leaves the
     * current animation running.
     */
    private reconcileEdgeJump(): void {
        const jump = this.edgeJump;
        if (!jump) {
            return;
        }
        const target = jump.direction === 'start' ? 0 : this.endScrollTop();
        this.setSpacer(0);
        if (Math.abs(target - jump.target) > 0.5) {
            jump.target = target;
            this.scrollTo(target, jump.behavior, jump.direction === 'end');
        }
    }

    /**
     * A parent can cancel Home after the passive listener runs. A change of focus
     * also leaves the reader in control of the next position.
     */
    private hasActiveHome(viewport: HTMLElement): boolean {
        return (
            this.pendingHome !== null &&
            !this.pendingHome.event.defaultPrevented &&
            viewport.ownerDocument.activeElement === viewport
        );
    }

    /**
     * Restore a saved offset unless the browser has already preserved it or is
     * handling Home. Applying an earlier row's height change a second time can
     * leave the reader between the two edges.
     */
    private restoreReadingPosition(position: ReadingPosition | null): void {
        if (!position || !this.viewport || this.hasActiveHome(this.viewport)) {
            return;
        }
        const row = this.layout.rows.find((item) => item.element === position.element);
        if (row) {
            const target = Math.max(0, row.top - position.offset);
            if (Math.abs(this.viewport.scrollTop - target) > 0.5) {
                this.scrollTo(target, 'instant');
            }
        }
    }

    /**
     * Updates only the spacer. A negative margin offsets the preceding gap so the empty space
     * matches the calculation exactly.
     */
    private setSpacer(height: number): void {
        const next = Math.ceil(nonNegativePixels(height));
        this.spacerHeight = next;
        if (!this.spacer) {
            return;
        }
        this.spacer.hidden = next === 0;
        this.spacer.style.height = `${next}px`;
        this.spacer.style.marginTop = next > 0 ? `${-this.layout.gap}px` : '';
    }

    /**
     * Measures actual history height without the trailing spacer.
     */
    private endScrollTop(): number {
        return Math.max(0, this.layout.contentBottom - this.layout.height);
    }

    /**
     * Allows fractional coordinates to prevent button flicker at the edge.
     */
    private atEnd(): boolean {
        return (
            this.viewport !== null &&
            this.endScrollTop() - this.viewport.scrollTop <= this.options.scrollEdgeThreshold
        );
    }

    /**
     * Scrolls natively without mistaking the resulting events for user gestures. System reduced
     * motion preferences override the application's smooth scrolling request.
     */
    private scrollTo(top: number, behavior: ScrollBehavior, toEnd = false): void {
        const viewport = this.viewport;
        const view = viewport?.ownerDocument.defaultView;
        if (!viewport || !view) {
            return;
        }
        const reducedMotion = view.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
        const resolvedBehavior = reducedMotion ? 'instant' : behavior;
        this.finishProgrammaticScroll(true);
        if (Math.abs(viewport.scrollTop - top) < 0.5) {
            this.edgeJump = null;
            this.previousScrollTop = viewport.scrollTop;
            return;
        }
        this.programmatic = true;
        this.programTarget = Math.min(
            Math.max(0, top),
            Math.max(0, viewport.scrollHeight - viewport.clientHeight),
        );
        this.autoscrollingState.set(toEnd && resolvedBehavior === 'smooth');
        viewport.scrollTo({ top: Math.max(0, top), behavior: resolvedBehavior });
        this.recordScrollTop(viewport.scrollTop);
        this.armScrollEnd();
        this.schedule(false);
    }

    /**
     * Discard the previous row when a jump moves the viewport. The browser can
     * deliver scrollend before the next frame records the new reading position.
     * Restoring the old offset during that frame would undo the jump.
     *
     * @param top Actual offset in CSS pixels after a command or scroll event.
     */
    private recordScrollTop(top: number): void {
        if (this.programmatic && top !== this.previousScrollTop) {
            this.readingPosition = null;
        }
        this.previousScrollTop = top;
    }

    /**
     * Handles scrollbar dragging as well as wheel and touch gestures. After layout changes, the
     * browser may scroll to preserve an anchor. A backward clamp caused by a shorter range keeps
     * following active even before ResizeObserver runs. An ongoing gesture in reading mode
     * takes priority over restoring a stale row offset, including during a resize.
     */
    private onScroll(): void {
        if (!this.viewport) {
            return;
        }
        const top = this.viewport.scrollTop;
        const delta = top - this.previousScrollTop;
        // Native scrolling can continue for several frames after a single Home or Page Up.
        // A resize in the middle of that motion invalidates the old reading offset. Let
        // publishState capture the visible row after measuring instead of scrolling back.
        if (
            this.layoutDirty &&
            this.defaultApplied &&
            this.mode === 'reading' &&
            !this.programmatic &&
            !this.activeJump &&
            !this.edgeJump &&
            Math.abs(delta) > 0.5
        ) {
            this.readerInterruptedLayout = true;
        }
        if (!this.programmatic && !this.layoutDirty) {
            if (this.isFollowingNativeClamp(delta)) {
                // Cached rows still describe the old layout. Wait for the resize before recording a
                // reading position or disabling following.
                this.schedule(true);
            } else {
                if (Math.abs(delta) > 0.5) {
                    this.activeJump = null;
                    this.mode = 'reading';
                    this.heldAnchor = null;
                }
                if (this.options.autoScroll && this.atEnd() && delta > 0.5) {
                    this.mode = 'following';
                }
                this.captureReadingPosition();
            }
        }
        this.recordScrollTop(top);
        if (this.programmatic || this.pendingHome) {
            this.armScrollEnd();
        }
        this.schedule(false);
    }

    /**
     * Detects a shrinking scroll range before ResizeObserver runs. Resolving `content-visibility`
     * or enlarging the viewport can move `scrollTop` backward while following the end. Read the DOM
     * range only for this unexpected backward shift.
     *
     * The old position must exceed the new end. A small scrollbar movement within an unchanged
     * range is still manual, even near the edge. The current offset may be temporary because
     * reading `scrollHeight` can refine layout and trigger another native clamp. Proximity to the
     * new end alone cannot identify the cause.
     *
     * @param delta Change since the last scroll event or command.
     * @returns Whether to keep following and recompute geometry without stale rows.
     */
    private isFollowingNativeClamp(delta: number): boolean {
        const viewport = this.viewport;
        if (!viewport || !this.options.autoScroll || this.mode !== 'following' || delta >= -0.5) {
            return false;
        }
        const end = Math.max(0, viewport.scrollHeight - this.spacerHeight - viewport.clientHeight);
        return this.previousScrollTop > end + 0.5;
    }

    /**
     * A late scrollend can belong to a previous jump. Wait for the current destination
     * or a full interval without movement. If native scrolling stopped short of an
     * explicit edge, finish it once. Reader gestures cancel the timer and the edge.
     * A native Home needs recovery only after a shorter range traps it at the bottom.
     *
     * @param source A native completion event or the end of the quiet interval.
     */
    private onScrollEnd(source: 'scrollend' | 'idle'): void {
        if (!this.viewport) return;
        if (this.pendingHome && source === 'idle') {
            const { startTop } = this.pendingHome;
            const viewport = this.viewport;
            const active = this.hasActiveHome(viewport);
            this.finishProgrammaticScroll();
            if (!active || viewport.scrollTop < 1) return;
            const end = viewport.scrollHeight - viewport.clientHeight;
            if (startTop > end + 0.5 && Math.abs(viewport.scrollTop - end) <= 1) {
                this.scrollTo(0, 'instant');
            }
            return;
        }
        if (!this.programmatic) return;
        const target = this.programTarget;
        const unfinished = target !== null && Math.abs(this.viewport.scrollTop - target) > 1;
        if (unfinished && source === 'scrollend') {
            return;
        }
        const settleEdge = unfinished && this.edgeJump?.behavior === 'smooth';
        this.finishProgrammaticScroll();
        if (settleEdge) {
            this.scrollTo(target, 'instant');
        }
    }

    /**
     * Explicit user gestures release the anchor and cancel pending smooth navigation. Following
     * resumes only when the reader manually reaches the end or issues a command. Selecting text
     * near the last message does not resume it. A gesture also cancels automatic movement in a
     * queued frame without extra wheel or keydown measurements.
     */
    private releaseToReader(): void {
        this.readerInterruptedLayout ||= this.layoutDirty;
        const wasProgrammatic = this.programmatic;
        this.finishProgrammaticScroll();
        this.mode = 'reading';
        this.heldAnchor = null;
        this.pendingJump = null;
        this.activeJump = null;
        if (wasProgrammatic && this.viewport) {
            this.viewport.scrollTo({ top: this.viewport.scrollTop, behavior: 'instant' });
        }
        this.captureReadingPosition();
    }

    /**
     * Explicit navigation takes precedence over the initial automatic jump.
     */
    private prepareExplicitJump(): void {
        this.releaseToReader();
        this.readerInterruptedLayout = false;
        this.defaultApplied = true;
        this.pendingScrollState.set(false);
    }

    /**
     * Records the first visible row without measuring the DOM on every scroll.
     */
    private captureReadingPosition(): void {
        const top = this.viewport?.scrollTop ?? 0;
        const row = this.layout.rows[firstVisibleRow(this.layout.rows, top)];
        this.readingPosition = row ? { element: row.element, offset: row.top - top } : null;
    }

    /**
     * Updates signals after the shared frame calculation. Computes visible rows only for active
     * consumers and scans only from the first visible row to the last.
     */
    private publishState(): void {
        const top = this.viewport?.scrollTop ?? 0;
        this.scrollableState.set({
            start: !!this.viewport && top > this.options.scrollEdgeThreshold,
            end: !!this.viewport && this.endScrollTop() - top > this.options.scrollEdgeThreshold,
        });
        this.captureReadingPosition();
        if (this.visibilityConsumers === 0) {
            return;
        }
        const readingLine = top + this.options.scrollMargin + this.options.scrollPreviousItemPeek;
        this.visibilityState.set(visibleMessageRange(
            this.layout.rows, this.layout.anchors, readingLine, top + this.layout.height,
        ));
    }

    /**
     * Restart the fallback while the viewport is moving. This lets a long native animation
     * finish even when the browser omits its final scrollend event.
     */
    private armScrollEnd(): void {
        const view = this.viewport?.ownerDocument.defaultView;
        if (!view) {
            return;
        }
        if (this.scrollEndTimer !== null) {
            view.clearTimeout(this.scrollEndTimer);
        }
        this.scrollEndTimer = view.setTimeout(() => this.onScrollEnd('idle'), 180);
    }

    /**
     * Release the current command or native Home gesture without changing the reading mode.
     */
    private finishProgrammaticScroll(keepEdgeTarget = false): void {
        if (this.scrollEndTimer !== null) {
            this.viewport?.ownerDocument.defaultView?.clearTimeout(this.scrollEndTimer);
            this.scrollEndTimer = null;
        }
        this.pendingHome = null;
        this.programmatic = false;
        this.programTarget = null;
        this.autoscrollingState.set(false);
        if (!keepEdgeTarget) {
            this.edgeJump = null;
        }
    }

    /**
     * Releases a removed viewport's snapshot and reports scrolling as unavailable. The provider can
     * outlive a conditional viewport. External navigation must not receive stale messages, and
     * geometry must release detached nodes. Keep registrations for surviving items and snapshot
     * their order on reconnection.
     */
    private resetDetachedViewport(): void {
        this.previousFirstElement = null;
        this.readingPosition = null;
        this.heldAnchor = null;
        this.activeJump = null;
        this.previousScrollTop = 0;
        if (this.mode === 'anchored') {
            this.mode = 'reading';
        }
        this.measure();
        this.setSpacer(0);
        this.publishState();
    }

    /**
     * Cancels a queued frame before removing the viewport.
     */
    private cancelFrame(): void {
        if (this.frame !== null) {
            this.viewport?.ownerDocument.defaultView?.cancelAnimationFrame(this.frame);
            this.frame = null;
        }
    }

    /**
     * Releases listeners, observers, the timer, and references to detached DOM nodes. Ignores stale
     * content cleanup calls after destruction. Repeated calls neither schedule frames nor mutate
     * the destroyed component.
     */
    private destroy(): void {
        this.destroyed = true;
        this.viewportCleanup?.();
        this.contentBinding = null;
        this.contentObserver?.disconnect();
        this.contentObserver = null;
        this.registrations.clear();
        this.measurements.clear();
        this.previousFirstElement = null;
        this.readingPosition = null;
        this.heldAnchor = null;
        this.pendingJump = null;
        this.activeJump = null;
        this.content = null;
        this.spacer = null;
        this.readerInterruptedLayout = false;
    }
}

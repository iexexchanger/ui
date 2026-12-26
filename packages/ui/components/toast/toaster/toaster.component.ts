import { uiLabel } from '../../../utils/locale';
import { DOCUMENT } from '@angular/common';
import { CdkPortal, DomPortalOutlet } from '@angular/cdk/portal';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterNextRender,
    computed,
    effect,
    inject,
    input,
    linkedSignal,
    signal,
    untracked,
    viewChild,
} from '@angular/core';
import type { OnDestroy } from '@angular/core';
import { timer } from 'rxjs';
import type { Subscription } from 'rxjs';

import { UiToastItemComponent } from '../toast-item/toast-item.component';
import { UiToastService } from '../toast.service';
import { UI_TOASTER_DEFAULT_CONFIG, UI_TOAST_POSITIONS } from '../toast.types';
import type {
    UiToastAxisPosition,
    UiToastId,
    UiToastOffset,
    UiToastPosition,
    UiToastRecord,
} from '../toast.types';
import {
    createEmptyGroups,
    normalizeOffset,
    normalizeVisibleToasts,
    splitPosition,
} from '../toast.utils';

/** Initial height until the first measurement supplies actual dimensions. */
const ESTIMATED_TOAST_HEIGHT = 78;
/** Space for the optional clear button and its gap from the last card. */
const CLEAR_BUTTON_SPACE = 48;
/** Matches the maximum viewport width in `toaster.component.scss`. */
const TOAST_MAX_WIDTH = 384;

/**
 * Moving to `body` breaks local theme inheritance. Copy only public surface, status, and size
 * tokens. Leave internal `--tw-*` properties behind.
 */
const TOAST_CONTEXT_TOKENS = [
    'background',
    'foreground',
    'popover',
    'popover-foreground',
    'border',
    'ring',
    'primary',
    'primary-foreground',
    'secondary',
    'secondary-foreground',
    'muted',
    'muted-foreground',
    'radius',
    'radius-md',
    'ui-toast-radius',
    ...['success', 'info', 'warning', 'error'].flatMap((status) => [
        status,
        `${status}-background`,
        `${status}-foreground`,
        `${status}-border`,
    ]),
] as const;

/** Precomputed placement for one card so template bindings can reuse it. */
interface ToastLayout {
    readonly toast: UiToastRecord;
    readonly index: number;
    readonly offset: number;
    readonly limited: boolean;
}

/** Layout and accessibility state of a single toast stack. */
interface ToastStack extends UiToastAxisPosition {
    readonly position: UiToastPosition;
    readonly items: readonly ToastLayout[];
    readonly expanded: boolean;
    readonly frontHeight: number;
    readonly height: number;
    readonly maxHeight: number;
    readonly clearable: boolean;
}

/**
 * Renders the channel's six stacks in a portal under `body`. Ancestor transforms and overflow
 * cannot affect placement. Available height accounts for the visible screen area above the
 * on-screen keyboard.
 */
@Component({
    selector: 'ui-toaster',
    imports: [CdkPortal, UiToastItemComponent],
    templateUrl: './toaster.component.html',
    styleUrl: './toaster.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '(document:keydown)': 'onDocumentKeydown($event)',
        '(document:pointerdown)': 'onDocumentPointerDown($event)',
    },
})
export class UiToasterComponent implements OnDestroy {
    /** Destination channel. An empty string preserves the original global Toast behavior. */
    public readonly toasterId = input('');
    /** Keyboard shortcut for moving focus to notifications. An empty list disables the shortcut. */
    public readonly hotkey = input<readonly string[]>(['F6']);
    /** Optional offsets specific to narrow viewports. */
    public readonly mobileOffset = input<UiToastOffset | null>(null);
    /** Position for new toasts that omit a placement. */
    public readonly position = input<UiToastPosition>(UI_TOASTER_DEFAULT_CONFIG.position);
    /** Display duration in milliseconds. `Infinity` disables automatic dismissal. */
    public readonly duration = input(UI_TOASTER_DEFAULT_CONFIG.duration);
    /** Maximum visible card count. Short viewports reduce it automatically. */
    public readonly visibleToasts = input(UI_TOASTER_DEFAULT_CONFIG.visibleToasts);
    /** Gap in pixels between cards in the expanded stack. */
    public readonly gap = input(UI_TOASTER_DEFAULT_CONFIG.gap);
    /** Keeps the stack expanded. Only interaction pauses its timers. */
    public readonly expand = input(UI_TOASTER_DEFAULT_CONFIG.expand);
    /** Displays a keyboard-accessible close button inside the card. */
    public readonly closeButton = input(UI_TOASTER_DEFAULT_CONFIG.closeButton);
    /** Uses the semantic status background in place of the standard surface. */
    public readonly richColors = input(UI_TOASTER_DEFAULT_CONFIG.richColors);
    /** Numbers represent pixels. Strings can use `rem`, `env()`, or `calc()`. */
    public readonly offset = input<UiToastOffset>(UI_TOASTER_DEFAULT_CONFIG.offset);
    /** Height in pixels of the visible strip on each card behind the front one. */
    public readonly collapsedOffset = input(UI_TOASTER_DEFAULT_CONFIG.collapsedOffset);
    /** Stacking level of the shared toast layer relative to the rest of the application. */
    public readonly zIndex = input(UI_TOASTER_DEFAULT_CONFIG.zIndex);
    /** Optional remaining-time indicator, off by default. */
    public readonly progressBar = input(UI_TOASTER_DEFAULT_CONFIG.progressBar);
    /** Adds a button that clears only the toasts at its own position. */
    public readonly showClearAllButton = input(false);

    /** Angular i18n translates system labels, which callers can override at runtime. */
    public readonly ariaLabel = input($localize`:@@components.toast.toaster.text.001:Уведомления`);
    protected readonly localizedAriaLabel = uiLabel(this.ariaLabel, 'components.toast.toaster.text.001', 'Notifications');
    public readonly clearAllLabel = input(
        $localize`:@@components.toast.toaster.text.002:Очистить все`,
    );
    protected readonly localizedClearAllLabel = uiLabel(this.clearAllLabel, 'components.toast.toaster.text.002', 'Clear all');
    public readonly closeLabel = input(
        $localize`:@@components.toast.item.text.001:Закрыть уведомление`,
    );
    protected readonly localizedCloseLabel = uiLabel(this.closeLabel, 'components.toast.item.text.001', 'Dismiss notification');
    public readonly fullTextLabel = input(
        $localize`:@@components.toast.item.text.002:Полный текст уведомления`,
    );
    protected readonly localizedFullTextLabel = uiLabel(this.fullTextLabel, 'components.toast.item.text.002', 'Full notification text');

    private readonly toastService = inject(UiToastService);
    private readonly document = inject(DOCUMENT);
    private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef);
    private readonly portal = viewChild.required(CdkPortal);
    /** Each recipient sees only its own channel. Timer ticks leave this snapshot intact. */
    private readonly channelToasts = computed(() =>
        this.toastService.layoutToasts().filter((toast) => (toast.toasterId ?? '') === this.toasterId()));
    private readonly pauseOwner = Symbol();
    private configuredChannel = '';
    private readonly hoveredPosition = signal<UiToastPosition | null>(null);
    private readonly focusedPosition = signal<UiToastPosition | null>(null);
    private readonly availableHeight = signal(Number.POSITIVE_INFINITY);
    private readonly availableWidth = signal(Number.POSITIVE_INFINITY);
    private readonly compactViewport = signal(false);
    /**
     * Merge only rows whose horizontal positions overlap. The mobile breakpoint covers phones, but
     * three 384 px cards also overlap on a 1024 px tablet. The measured bounds already exclude
     * offsets and safe areas, so placement works with CSS `rem` and `calc()` values.
     */
    private readonly mergedEdges = computed<ReadonlySet<UiToastAxisPosition['y']>>(
        () => {
            if (this.compactViewport()) {
                return new Set(['top', 'bottom']);
            }
            const width = this.availableWidth();
            if (!Number.isFinite(width)) {
                return new Set();
            }
            const rows = new Map<UiToastAxisPosition['y'], Set<UiToastAxisPosition['x']>>();
            for (const toast of this.channelToasts()) {
                const { x, y } = splitPosition(toast.position);
                const positions = rows.get(y) ?? new Set<UiToastAxisPosition['x']>();
                positions.add(x);
                rows.set(y, positions);
            }
            const cardWidth = Math.min(TOAST_MAX_WIDTH, width);
            const merged = new Set<UiToastAxisPosition['y']>();
            for (const [edge, positions] of rows) {
                const starts = [...positions]
                    .map((position) =>
                        position === 'left'
                            ? 0
                            : position === 'right'
                              ? width - cardWidth
                              : (width - cardWidth) / 2,
                    )
                    .sort((first, second) => first - second);
                const overlap = starts.some((start, index) => {
                    const previous = starts[index - 1];
                    return previous !== undefined && start < previous + cardWidth + this.normalizedGap();
                });
                if (overlap) {
                    merged.add(edge);
                }
            }
            return merged;
        },
        {
            equal: (first, second) =>
                first.size === second.size && [...first].every((edge) => second.has(edge)),
        },
    );
    private readonly leaveTimers = new Map<UiToastPosition, Subscription>();
    private readonly pendingHoverLeaves = new Set<UiToastPosition>();
    private readonly interactions = new Map<UiToastPosition, Set<UiToastId>>();
    private outlet: DomPortalOutlet | null = null;
    private frame: HTMLElement | null = null;
    private contextObserver: MutationObserver | null = null;
    private colorSchemeQuery: MediaQueryList | null = null;
    private portalHost: HTMLElement | null = null;
    private contextRefreshQueued = false;
    private boundsObserver: ResizeObserver | null = null;
    private focusReturnTarget: HTMLElement | null = null;
    private viewportFrame: number | null = null;
    private keyboardNavigation = false;
    private destroyed = false;
    private nativeLayerEnabled = false;
    private nativeLayerOpen = false;
    private nativeToastIds = new Set<UiToastId>();

    /** Preserve measurements across text updates and remove them with their entries. */
    private readonly heights = linkedSignal<ReadonlySet<UiToastId>, ReadonlyMap<UiToastId, number>>(
        {
            source: () => new Set(this.channelToasts().map((toast) => toast.id)),
            computation: (ids, previous) => {
                const current = previous?.value ?? new Map<UiToastId, number>();
                if ([...current.keys()].every((id) => ids.has(id))) {
                    return current;
                }
                return new Map([...current].filter(([id]) => ids.has(id)));
            },
        },
    );

    protected readonly normalizedOffset = computed(() =>
        normalizeOffset((this.compactViewport() ? this.mobileOffset() : null) ?? this.offset()),
    );
    protected readonly normalizedGap = computed(() => this.nonNegative(this.gap(), 12));
    protected readonly normalizedPeek = computed(() =>
        this.nonNegative(this.collapsedOffset(), 12),
    );

    /** Groups the queue in one pass. Only visible cards and a single buffer card enter the DOM. */
    protected readonly stacks = computed<readonly ToastStack[]>(() => {
        const groups = createEmptyGroups();
        for (const toast of this.channelToasts()) {
            groups[this.resolveStackPosition(toast.position)].push(toast);
        }
        return UI_TOAST_POSITIONS.map((position) => this.layoutStack(position, groups[position]));
    });

    /**
     * Synchronizes configuration and mounts the browser portal after the first render. Before
     * replacing a channel's DOM, releases its pauses and handles focus still inside its cards. A
     * focus target already chosen outside takes precedence. Only visible cards receive timer
     * updates, excluding the hidden buffer.
     */
    public constructor() {
        effect(() => {
            const channel = this.toasterId();
            if (this.configuredChannel !== channel) {
                untracked(() => {
                    if (this.frame?.contains(this.document.activeElement)) {
                        this.restoreFocus();
                    } else {
                        this.focusReturnTarget = null;
                    }
                    this.releaseChannelPauses(this.configuredChannel);
                    this.hoveredPosition.set(null);
                    this.focusedPosition.set(null);
                });
                this.configuredChannel = channel;
            }
            const config = {
                position: this.position(),
                duration: this.duration(),
                visibleToasts: this.visibleToasts(),
                gap: this.normalizedGap(),
                expand: this.expand(),
                closeButton: this.closeButton(),
                richColors: this.richColors(),
                offset: this.offset(),
                collapsedOffset: this.normalizedPeek(),
                zIndex: this.zIndex(),
                progressBar: this.progressBar(),
            };
            untracked(() => this.toastService.setConfig(config, channel));
        });
        effect(() => {
            this.mergedEdges();
            untracked(() => this.synchronizeGroupedPauses());
        });
        effect(() => {
            const records = this.channelToasts();
            const channel = this.toasterId();
            const progressBar = this.progressBar();
            const visibleProgressIds = this.stacks().flatMap((stack) =>
                stack.items.filter((item) => !item.limited).map((item) => item.toast.id),
            );
            const renderedIds = new Map(
                this.stacks().map((stack) => [
                    stack.position,
                    new Set(stack.items.map((item) => item.toast.id)),
                ]),
            );
            untracked(() => {
                this.toastService.setProgressVisibility(
                    this.pauseOwner,
                    channel,
                    progressBar ? visibleProgressIds : [],
                );
                this.synchronizeNativeLayer(records);
                this.prepareOutgoingCards(renderedIds);
                this.transferRemovedToastFocus(records);
                this.releaseEmptyPositions(
                    new Set(records.map((toast) => this.resolveStackPosition(toast.position))),
                );
            });
        });
        afterNextRender(() => this.attachPortal());
    }

    /**
     * Releases the portal, observers, pending delays, and pauses owned by this instance.
     * Unregisters visible progress bars while preserving hidden toast deadlines in the service.
     * Restore focus only while it remains inside the departing frame. Respect a later selection
     * elsewhere in the application.
     */
    public ngOnDestroy(): void {
        const ownedFocus = this.frame?.contains(this.document.activeElement) === true;
        this.destroyed = true;
        this.boundsObserver?.disconnect();
        this.contextObserver?.disconnect();
        this.colorSchemeQuery?.removeEventListener('change', this.scheduleContextRefresh);
        this.frame?.removeEventListener('animationend', this.onFrameAnimationEnd, true);
        this.frame?.removeEventListener('animationcancel', this.onFrameAnimationEnd, true);
        this.document.removeEventListener('toggle', this.onDocumentPopoverToggle, true);
        if (this.nativeLayerOpen && this.frame?.isConnected) {
            this.frame.hidePopover();
        }
        this.nativeLayerOpen = false;
        this.nativeToastIds.clear();
        const ownerWindow = this.document.defaultView;
        ownerWindow?.removeEventListener('resize', this.onViewportChange);
        ownerWindow?.visualViewport?.removeEventListener('resize', this.onViewportChange);
        ownerWindow?.visualViewport?.removeEventListener('scroll', this.onViewportChange);
        if (this.viewportFrame !== null) {
            ownerWindow?.cancelAnimationFrame(this.viewportFrame);
        }
        for (const subscription of this.leaveTimers.values()) {
            subscription.unsubscribe();
        }
        this.leaveTimers.clear();
        this.pendingHoverLeaves.clear();
        this.interactions.clear();
        this.toastService.releaseProgressVisibility(this.pauseOwner);
        this.releaseChannelPauses(this.configuredChannel);
        if (ownedFocus) this.restoreFocus();
        else this.focusReturnTarget = null;
        this.outlet?.dispose();
        this.outlet = null;
        this.frame = null;
        this.portalHost = null;
    }

    /** Stores natural height only when it changes, preventing measurement loops. */
    protected onHeightChange(event: { readonly id: UiToastId; readonly height: number }): void {
        if (
            !Number.isFinite(event.height) ||
            event.height <= 0 ||
            this.heights().get(event.id) === event.height
        ) {
            return;
        }
        this.heights.update((current) => new Map(current).set(event.id, event.height));
    }

    /** Expands the stack on hover. Touch uses a separate event without moving focus. */
    protected onPointerEnter(position: UiToastPosition, event: PointerEvent): void {
        if (event.pointerType === 'touch') {
            return;
        }
        this.activateHover(position);
    }

    /** A short delay lets the pointer cross the gap between expanded cards. */
    protected onPointerLeave(position: UiToastPosition): void {
        this.leaveTimers.get(position)?.unsubscribe();
        this.pendingHoverLeaves.add(position);
        this.leaveTimers.set(
            position,
            timer(100).subscribe(() => this.flushHoverLeave(position)),
        );
    }

    /** Expands cards and their actions on touch without leaving persistent keyboard focus. */
    protected onStackPointerDown(position: UiToastPosition, event: PointerEvent): void {
        if (event.pointerType === 'touch' && event.isPrimary !== false) {
            this.activateHover(position);
        }
    }

    /** Preserves the layout until all captured cards in this stack are released. */
    protected onInteractionChange(position: UiToastPosition, id: UiToastId, active: boolean): void {
        if (active) {
            const ids = this.interactions.get(position) ?? new Set<UiToastId>();
            ids.add(id);
            this.interactions.set(position, ids);
            this.activateHover(position);
            return;
        }
        const ids = this.interactions.get(position);
        ids?.delete(id);
        if (ids?.size === 0) {
            this.interactions.delete(position);
        }
        // Angular adds the exit class at the end of the current render on dismissal.
        queueMicrotask(() => {
            if (!this.destroyed) {
                this.flushHoverLeave(position);
            }
        });
    }

    /** Pause on keyboard focus only so a mouse click cannot leave the stack expanded indefinitely. */
    protected onFocusIn(position: UiToastPosition, event: FocusEvent): void {
        if (
            !(event.target instanceof HTMLElement) ||
            (!this.keyboardNavigation && !event.target.matches(':focus-visible'))
        ) {
            return;
        }
        const previous = event.relatedTarget;
        if (
            previous instanceof HTMLElement &&
            previous !== this.document.body &&
            previous !== this.document.documentElement &&
            !this.frame?.contains(previous) &&
            !previous.closest('[data-ui-toast-item]')
        ) {
            this.focusReturnTarget = previous;
        }
        this.setFocus(position, true);
    }

    /** Keep timers paused as focus moves between actions in the same stack. */
    protected onFocusOut(position: UiToastPosition, event: FocusEvent): void {
        if (
            event.currentTarget instanceof HTMLElement &&
            event.relatedTarget instanceof Node &&
            event.currentTarget.contains(event.relatedTarget)
        ) {
            return;
        }
        this.setFocus(position, false);
    }

    /**
     * The configured shortcut, F6 by default, switches focus between the application and the
     * stack. Escape closes the current card when its `dismissible` policy allows it.
     *
     * Inside the frame, handle keys before CDK's `body` listener so an open form popup cannot
     * intercept toast commands. The document listener sees `defaultPrevented` and skips repeated
     * handling.
     *
     * @param event Keyboard event within the toast area or the global focus shortcut.
     */
    protected onDocumentKeydown(event: KeyboardEvent): void {
        // Escape can confirm or cancel IME composition inside a custom toast.
        // Composition keys must not dismiss the card or change keyboard
        // navigation mode. Legacy IME events use keyCode 229.
        if (event.isComposing || event.keyCode === 229) {
            return;
        }
        const shortcut = this.matchesHotkey(event);
        if (event.key === 'Tab' || shortcut || event.key === 'Escape') {
            this.keyboardNavigation = true;
        }
        if (
            event.defaultPrevented ||
            ((event.altKey || event.ctrlKey || event.metaKey) && !shortcut) ||
            !this.frame
        ) {
            return;
        }
        const inside = this.frame.contains(this.document.activeElement);
        if (shortcut) {
            if (inside) {
                event.preventDefault();
                this.restoreFocus();
                return;
            }
            const first = this.frame.querySelector<HTMLElement>(
                '[data-ui-toast-item][data-front="true"]:not(.ui-toast-leave)',
            );
            if (!first) {
                return;
            }
            event.preventDefault();
            if (this.document.activeElement instanceof HTMLElement) {
                this.focusReturnTarget = this.document.activeElement;
            }
            first.focus({ preventScroll: true });
        } else if (event.key === 'Escape' && inside) {
            event.preventDefault();
            const active = this.document.activeElement;
            const card =
                active instanceof HTMLElement
                    ? active.closest<HTMLElement>('[data-ui-toast-item]')
                    : null;
            const id = Number(card?.getAttribute('data-toast-id'));
            if (card && Number.isFinite(id)) {
                if (this.toastService.getToast(id)?.dismissible !== false) {
                    this.toastService.dismiss(id, 'dismiss');
                }
            } else {
                this.restoreFocus();
            }
        }
    }

    /** Ends touch expansion and releases its pause when the user touches outside the toast area. */
    protected onDocumentPointerDown(event: PointerEvent): void {
        this.keyboardNavigation = false;
        if (
            event.pointerType !== 'touch' ||
            event.isPrimary === false ||
            !(event.target instanceof Node) ||
            this.frame?.contains(event.target)
        ) {
            return;
        }
        const hovered = this.hoveredPosition();
        if (hovered) {
            this.clearHover(hovered);
        }
        const focused = this.focusedPosition();
        if (focused) {
            this.setFocus(focused, false);
            this.restoreFocus();
        }
    }

    /**
     * Dismisses the selected display position from one snapshot of the shared engine. Removes all
     * previous entries first so callbacks can create new toasts at the same position and reuse IDs
     * safely.
     */
    protected clearAll(position: UiToastPosition): void {
        const ids = this.channelToasts()
            .filter((toast) => this.resolveStackPosition(toast.position) === position)
            .map((toast) => toast.id);
        this.toastService.dismissMany(ids, 'dismiss');
    }

    /**
     * Limits visible cards to the available height before expanding the stack. One extra card
     * stays mounted for a smooth transition beyond the limit.
     */
    private layoutStack(position: UiToastPosition, records: readonly UiToastRecord[]): ToastStack {
        const expanded =
            this.expand() ||
            this.hoveredPosition() === position ||
            this.focusedPosition() === position;
        const clearable = this.showClearAllButton() && expanded && records.length > 1;
        const maxHeight = Math.max(
            1,
            this.availableHeight() - (clearable ? CLEAR_BUTTON_SPACE : 0),
        );
        const limit = normalizeVisibleToasts(this.visibleToasts());
        const gap = this.normalizedGap();
        const heights = this.heights();
        const items: ToastLayout[] = [];
        let totalHeight = 0;
        let visibleCount = 0;

        for (const toast of records) {
            const height = Math.min(heights.get(toast.id) ?? ESTIMATED_TOAST_HEIGHT, maxHeight);
            const offset = totalHeight + (visibleCount > 0 ? gap : 0);
            const limited =
                visibleCount >= limit || (visibleCount > 0 && offset + height > maxHeight);
            items.push({ toast, index: visibleCount, offset, limited });
            if (limited) {
                break;
            }
            totalHeight = offset + height;
            visibleCount++;
        }

        const first = records[0];
        const frontHeight = first
            ? Math.min(heights.get(first.id) ?? ESTIMATED_TOAST_HEIGHT, maxHeight)
            : 0;
        const collapsedHeight = frontHeight + Math.max(0, visibleCount - 1) * this.normalizedPeek();
        return {
            position,
            ...splitPosition(position),
            items,
            expanded,
            frontHeight,
            height: expanded ? totalHeight : Math.min(collapsedHeight, maxHeight),
            maxHeight,
            clearable,
        };
    }

    /**
     * Mounts the Angular template under `body` while preserving bindings and lifecycle management.
     * `afterNextRender` skips the server, keeping browser DOM access out of SSR.
     */
    private attachPortal(): void {
        if (this.destroyed) {
            return;
        }
        const host = this.document.createElement('div');
        host.setAttribute('data-ui-toaster-portal', '');
        this.portalHost = host;
        this.synchronizePortalContext();
        this.observePortalContext();
        this.document.body.appendChild(host);
        this.outlet = new DomPortalOutlet(host);
        this.outlet.attachTemplatePortal(this.portal());
        this.frame = host.querySelector<HTMLElement>('[data-ui-toaster-frame]');
        this.initializeNativeLayer();
        // Listen during capture because the Angular card handler stops animationend from bubbling.
        this.frame?.addEventListener('animationend', this.onFrameAnimationEnd, true);
        this.frame?.addEventListener('animationcancel', this.onFrameAnimationEnd, true);
        const bounds = host.querySelector<HTMLElement>('[data-ui-toaster-bounds]');
        this.updateViewport();
        if (bounds && typeof ResizeObserver !== 'undefined') {
            this.boundsObserver = new ResizeObserver(() => this.measureAvailableSpace(bounds));
            this.boundsObserver.observe(bounds);
        }
        if (bounds) {
            this.measureAvailableSpace(bounds);
        }
        const ownerWindow = this.document.defaultView;
        ownerWindow?.addEventListener('resize', this.onViewportChange, { passive: true });
        ownerWindow?.visualViewport?.addEventListener('resize', this.onViewportChange, {
            passive: true,
        });
        ownerWindow?.visualViewport?.addEventListener('scroll', this.onViewportChange, {
            passive: true,
        });
    }

    /**
     * Uses a manual popover when the browser supports it. CDK 22 uses the native top layer, which
     * ordinary `z-index` values cannot outrank. The frame retains its `zIndex` setting as a
     * fallback. Within the native layer, stacking order depends on when each popover is raised. An
     * empty toaster takes no new slot in the browser stack.
     */
    private initializeNativeLayer(): void {
        const frame = this.frame;
        if (!frame || typeof frame.showPopover !== 'function' || typeof frame.hidePopover !== 'function') {
            return;
        }
        frame.setAttribute('popover', 'manual');
        this.nativeLayerEnabled = true;
        this.document.addEventListener('toggle', this.onDocumentPopoverToggle, true);
        if (this.channelToasts().length > 0) {
            this.promoteNativeLayer();
        }
    }

    /**
     * Raises the layer for a new toast while keeping existing cards stable. Measurements, hover,
     * and countdown updates leave the native layer order unchanged.
     *
     * @param records Current service queue, including toasts at other positions.
     */
    private synchronizeNativeLayer(records: readonly UiToastRecord[]): void {
        const hasNewToast = records.some((toast) => !this.nativeToastIds.has(toast.id));
        this.nativeToastIds = new Set(records.map((toast) => toast.id));
        if (hasNewToast) {
            this.promoteNativeLayer();
        }
    }

    /**
     * Raises existing toasts above a native popover that just finished opening. The non-bubbling
     * `toggle` event requires capture. Ignore events from all toaster frames so multiple instances
     * cannot repeatedly raise one another.
     *
     * @param event Event confirming that another native popover has opened.
     */
    private readonly onDocumentPopoverToggle = (event: Event): void => {
        const view = this.document.defaultView;
        const target = event.target;
        if (
            this.destroyed ||
            !view ||
            !(target instanceof view.HTMLElement) ||
            !target.hasAttribute('popover') ||
            target.hasAttribute('data-ui-toaster-frame') ||
            !('newState' in event) ||
            event.newState !== 'open' ||
            this.channelToasts().length === 0
        ) {
            return;
        }
        this.promoteNativeLayer();
    };

    /**
     * Moves the manual popover to the end of the native top layer without changing user focus.
     * Calling `showPopover` again on an open element leaves its order unchanged, so hide the frame
     * first. Counteract automatic browser focus restoration on hide only if the originally focused
     * element is still connected.
     */
    private promoteNativeLayer(): void {
        const frame = this.frame;
        const view = this.document.defaultView;
        if (this.destroyed || !this.nativeLayerEnabled || !frame?.isConnected || !view) {
            return;
        }
        const focused = this.document.activeElement;
        if (this.nativeLayerOpen) {
            frame.hidePopover();
        }
        frame.showPopover();
        this.nativeLayerOpen = true;
        if (focused instanceof view.HTMLElement && focused.isConnected && this.document.activeElement !== focused) {
            focused.focus({ preventScroll: true });
        }
    }

    /**
     * Observe only the ancestors that supply the theme, language, and direction. Watching the
     * entire document subtree would add work for every toast.
     */
    private observePortalContext(): void {
        const view = this.document.defaultView;
        if (view?.MutationObserver) {
            this.contextObserver = new view.MutationObserver(this.scheduleContextRefresh);
            for (
                let element: HTMLElement | null = this.hostElement.nativeElement;
                element;
                element = element.parentElement
            ) {
                this.contextObserver.observe(element, {
                    attributes: true,
                    attributeFilter: ['class', 'style', 'dir', 'lang', 'data-theme'],
                });
            }
        }
        this.colorSchemeQuery = view?.matchMedia?.('(prefers-color-scheme: dark)') ?? null;
        this.colorSchemeQuery?.addEventListener('change', this.scheduleContextRefresh);
    }

    /** Coalesce token changes in the same cycle into one computed style read. */
    private readonly scheduleContextRefresh = (): void => {
        if (this.contextRefreshQueued || this.destroyed) return;
        this.contextRefreshQueued = true;
        queueMicrotask(() => {
            this.contextRefreshQueued = false;
            if (!this.destroyed) this.synchronizePortalContext();
        });
    };

    /**
     * Preserve the local light or dark theme and direction without inheriting ancestor transforms
     * or containment.
     */
    private synchronizePortalContext(): void {
        const portal = this.portalHost;
        if (!portal) return;
        const source = this.hostElement.nativeElement;
        const style = source.ownerDocument.defaultView?.getComputedStyle(source);
        const theme = source.closest('.dark, .light');
        portal.classList.toggle('dark', theme?.classList.contains('dark') === true);
        portal.classList.toggle('light', theme?.classList.contains('light') === true);
        portal.dir = style?.direction || source.closest('[dir]')?.getAttribute('dir') || 'ltr';
        const language = source.closest('[lang]')?.getAttribute('lang');
        // An explicit lang="" marks the language as unknown and stops inheritance.
        // Removing the attribute would make the portal inherit the body's language again.
        if (language !== null && language !== undefined) portal.lang = language;
        else portal.removeAttribute('lang');
        for (const token of TOAST_CONTEXT_TOKENS) {
            const name = `--${token}`;
            const value = style?.getPropertyValue(name).trim();
            if (value) portal.style.setProperty(name, value);
            else portal.style.removeProperty(name);
        }
        // Use typography from the toaster's original context even when body
        // uses a different font. Each card still controls its own text sizes.
        portal.style.fontFamily = style?.fontFamily ?? '';
        portal.style.fontFeatureSettings = style?.fontFeatureSettings ?? '';
    }

    /** Coalesces frequent keyboard and zoom events into one write per frame. */
    private readonly onViewportChange = (): void => {
        const ownerWindow = this.document.defaultView;
        if (!ownerWindow || this.viewportFrame !== null || this.destroyed) {
            return;
        }
        this.viewportFrame = ownerWindow.requestAnimationFrame(() => {
            this.viewportFrame = null;
            this.updateViewport();
        });
    };

    /** Anchors the layer to the visible viewport as the keyboard appears or the user zooms. */
    private updateViewport(): void {
        const ownerWindow = this.document.defaultView;
        const viewport = ownerWindow?.visualViewport;
        if (!this.frame) {
            return;
        }
        // On narrow screens, CSS centers all three horizontal positions.
        // Group entries the same way to prevent independent stacks from overlapping.
        const compact = (viewport?.width ?? ownerWindow?.innerWidth ?? 0) <= 639;
        if (compact !== this.compactViewport()) {
            this.compactViewport.set(compact);
        }
        if (viewport) {
            this.frame.style.width = `${viewport.width}px`;
            this.frame.style.height = `${viewport.height}px`;
            this.frame.style.left = `${viewport.offsetLeft}px`;
            this.frame.style.top = `${viewport.offsetTop}px`;
        }
        const bounds = this.frame.querySelector<HTMLElement>('[data-ui-toaster-bounds]');
        if (bounds) {
            this.measureAvailableSpace(bounds);
        }
    }

    /** CSS resolves rem, calc(), and safe areas. The measurement gives the final pixel value. */
    private measureAvailableSpace(bounds: HTMLElement): void {
        const height = bounds.clientHeight;
        const width = bounds.clientWidth;
        if (!this.destroyed && height > 0) {
            this.availableHeight.set(height);
        }
        if (!this.destroyed && width > 0) {
            this.availableWidth.set(width);
        }
    }

    /** An empty stack releases its pause and restores focus after the last dismissal. */
    private releaseEmptyPositions(positions: ReadonlySet<UiToastPosition>): void {
        const hovered = this.hoveredPosition();
        if (hovered && !positions.has(hovered)) {
            this.clearHover(hovered);
        }
        const focused = this.focusedPosition();
        if (focused && !positions.has(focused)) {
            this.setFocus(focused, false);
            this.restoreFocus();
        }
    }

    /**
     * Captures the current frame of departing cards before Angular updates the view. Reading
     * `getComputedStyle` in `ngOnDestroy` forced the browser to style new, partially initialized
     * nodes and consumed their `@starting-style`. Read only existing nodes absent from the next
     * stack.
     */
    private prepareOutgoingCards(
        renderedIds: ReadonlyMap<UiToastPosition, ReadonlySet<UiToastId>>,
    ): void {
        const cards = this.frame?.querySelectorAll<HTMLElement>(
            '[data-ui-toast-item]:not(.ui-toast-leave)',
        );
        if (!cards) {
            return;
        }
        for (const card of cards) {
            const value = card.parentElement?.getAttribute('data-position');
            const position = UI_TOAST_POSITIONS.find((candidate) => candidate === value);
            // Moving the same ID to another position creates new DOM. Finish its exit in the old stack.
            if (
                position &&
                renderedIds.get(position)?.has(Number(card.getAttribute('data-toast-id')))
            ) {
                continue;
            }
            const style = this.document.defaultView?.getComputedStyle(card);
            const transform = style?.transform;
            card.style.setProperty(
                '--ui-toast-leave-from',
                transform && transform !== 'none'
                    ? transform
                    : card.style.getPropertyValue('--ui-toast-transform'),
            );
            card.style.setProperty('--ui-toast-leave-opacity', style?.opacity || '1');
        }
    }

    /** The final exit animation releases the pending stack collapse. */
    private readonly onFrameAnimationEnd = (event: AnimationEvent): void => {
        const target = event.target;
        if (
            !(target instanceof HTMLElement) ||
            !target.matches('[data-ui-toast-item].ui-toast-leave')
        ) {
            return;
        }
        const value = target.parentElement?.getAttribute('data-position');
        const position = UI_TOAST_POSITIONS.find((candidate) => candidate === value);
        if (position) {
            this.flushHoverLeave(position, target);
        }
    };

    /**
     * Chooses the next focus target before removing a card. By `ngOnDestroy` the browser may have
     * reset `activeElement` to `body`. Choose the target in the parent before rendering and focus
     * it after `inert` updates.
     */
    private transferRemovedToastFocus(records: readonly UiToastRecord[]): void {
        const active = this.document.activeElement;
        const current =
            active instanceof HTMLElement
                ? active.closest<HTMLElement>('[data-ui-toast-item]')
                : null;
        if (!current || !this.frame?.contains(current) || !this.focusedPosition()) {
            return;
        }
        const id = Number(current.getAttribute('data-toast-id'));
        const currentRecord = records.find((toast) => toast.id === id);
        const currentPosition = currentRecord
            ? this.resolveStackPosition(currentRecord.position)
            : null;
        if (currentPosition === current.parentElement?.getAttribute('data-position')) {
            return;
        }
        if (currentRecord && currentPosition) {
            this.setFocus(currentPosition, true);
            this.focusAfterRender(current, () => {
                const viewport = this.frame?.querySelector<HTMLElement>(
                    `[data-position="${currentPosition}"]`,
                );
                return (
                    viewport?.querySelector<HTMLElement>(
                        `[data-toast-id="${id}"]:not([inert]):not(.ui-toast-leave)`,
                    ) ??
                    viewport?.querySelector<HTMLElement>(
                        '[data-front="true"]:not(.ui-toast-leave)',
                    ) ??
                    null
                );
            });
            return;
        }
        const activeIds = new Set(records.map((toast) => toast.id));
        const cards = [
            ...(current.parentElement?.querySelectorAll<HTMLElement>('[data-ui-toast-item]') ?? []),
        ];
        const index = cards.indexOf(current);
        const candidates = [...cards.slice(index + 1), ...cards.slice(0, index).reverse()];
        const next = candidates.find((card) =>
            activeIds.has(Number(card.getAttribute('data-toast-id'))),
        );
        if (!next) {
            return;
        }
        this.focusAfterRender(current, () => (next.isConnected ? next : null));
    }

    /** Restores focus after the DOM update unless the user has already selected another element. */
    private focusAfterRender(current: HTMLElement, resolveTarget: () => HTMLElement | null): void {
        queueMicrotask(() => {
            const focused = this.document.activeElement;
            if (this.destroyed || (focused !== this.document.body && !current.contains(focused))) {
                return;
            }
            const target = resolveTarget();
            if (target) {
                target.focus({ preventScroll: true });
            } else {
                const position = this.focusedPosition();
                if (position) this.setFocus(position, false);
                this.restoreFocus();
            }
        });
    }

    /** Cancels a pending pointer exit and pauses the entire selected stack. */
    private activateHover(position: UiToastPosition): void {
        const previous = this.hoveredPosition();
        if (previous && previous !== position) {
            this.clearHover(previous);
        }
        this.leaveTimers.get(position)?.unsubscribe();
        this.leaveTimers.delete(position);
        this.pendingHoverLeaves.delete(position);
        this.hoveredPosition.set(position);
        this.updateGroupPause(position, true, 'hover');
    }

    /**
     * Collapses the stack after pointer exit once no gesture or exit animation holds it open.
     * Exclude the completed element explicitly because `animationend` fires before Angular removes
     * its DOM.
     */
    private flushHoverLeave(position: UiToastPosition, completedElement?: HTMLElement): void {
        if (!this.pendingHoverLeaves.has(position) || this.interactions.has(position)) {
            return;
        }
        const viewport = this.frame?.querySelector<HTMLElement>(`[data-position="${position}"]`);
        const leaving = viewport?.querySelectorAll<HTMLElement>(
            '[data-ui-toast-item].ui-toast-leave',
        );
        if (leaving && [...leaving].some((element) => element !== completedElement)) {
            return;
        }
        this.clearHover(position);
    }

    /** Releases only the hover pause for this position and cancels its pending pointer exit. */
    private clearHover(position: UiToastPosition): void {
        this.pendingHoverLeaves.delete(position);
        this.leaveTimers.get(position)?.unsubscribe();
        this.leaveTimers.delete(position);
        if (this.hoveredPosition() === position) {
            this.hoveredPosition.set(null);
            this.updateGroupPause(position, false, 'hover');
        }
    }

    /** Tracks keyboard focus independently of mouse hover. */
    private setFocus(position: UiToastPosition, focused: boolean): void {
        if (focused) {
            const previous = this.focusedPosition();
            if (previous && previous !== position) {
                this.updateGroupPause(previous, false, 'focus');
            }
            this.focusedPosition.set(position);
        } else {
            if (this.focusedPosition() !== position) return;
            this.focusedPosition.set(null);
        }
        this.updateGroupPause(position, focused, 'focus');
    }

    /** Desktop uses six stacks. Mobile combines them into two queues along the top and bottom edges. */
    private resolveStackPosition(position: UiToastPosition): UiToastPosition {
        const { y } = splitPosition(position);
        return this.mergedEdges().has(y) ? `${y}-center` : position;
    }

    /**
     * Changing active positions can merge a row without a resize event. Preserve its hover and
     * focus pauses and release previous holds at all source positions so user interactions survive
     * layout changes.
     */
    private synchronizeGroupedPauses(): void {
        const hovered = this.hoveredPosition();
        if (hovered) {
            const resolved = this.resolveStackPosition(hovered);
            if (resolved !== hovered) this.activateHover(resolved);
            else this.updateGroupPause(resolved, true, 'hover');
        }
        const focused = this.focusedPosition();
        if (focused) {
            const active = this.document.activeElement;
            const card =
                active instanceof HTMLElement
                    ? active.closest<HTMLElement>('[data-ui-toast-item]')
                    : null;
            const id = Number(card?.getAttribute('data-toast-id'));
            const source =
                this.channelToasts().find((toast) => toast.id === id)?.position ?? focused;
            this.setFocus(this.resolveStackPosition(source), true);
        }
    }

    /**
     * Applies each pause to the visual stack while retaining each toast's original position. The
     * component tracks one hover and one focus target. Refresh all pause reasons together to
     * release old groups when switching between desktop and mobile layouts.
     */
    private updateGroupPause(
        position: UiToastPosition,
        paused: boolean,
        reason: 'hover' | 'focus',
    ): void {
        for (const source of UI_TOAST_POSITIONS) {
            this.toastService.setPositionPaused(
                source,
                paused && this.resolveStackPosition(source) === position,
                reason,
                this.toasterId(),
                this.pauseOwner,
            );
        }
    }

    /**
     * Releases only this instance's pause reasons, including on channel changes. Other owners at
     * the same position retain their own pauses.
     */
    private releaseChannelPauses(channel: string): void {
        for (const position of UI_TOAST_POSITIONS) {
            this.toastService.setPositionPaused(position, false, 'hover', channel, this.pauseOwner);
            this.toastService.setPositionPaused(position, false, 'focus', channel, this.pauseOwner);
        }
    }

    /**
     * Matches keys and modifiers without dynamic `KeyboardEvent` property access. Supports
     * `event.key`, `event.code`, and the modifier names `altKey`, `ctrlKey`, `metaKey`, and
     * `shiftKey`.
     */
    private matchesHotkey(event: KeyboardEvent): boolean {
        const keys = this.hotkey();
        return keys.length > 0 && keys.every((key) => {
            if (key === 'altKey') return event.altKey;
            if (key === 'ctrlKey') return event.ctrlKey;
            if (key === 'metaKey') return event.metaKey;
            if (key === 'shiftKey') return event.shiftKey;
            return event.key === key || event.code === key;
        });
    }

    /** Returns focus to the original element if still connected. Otherwise releases focus from the card. */
    private restoreFocus(): void {
        if (this.focusReturnTarget?.isConnected) {
            this.focusReturnTarget.focus({ preventScroll: true });
        } else if (
            this.document.activeElement instanceof HTMLElement &&
            this.frame?.contains(this.document.activeElement)
        ) {
            this.document.activeElement.blur();
        }
        this.focusReturnTarget = null;
    }

    /** Replaces nonnumeric values with the fallback and clamps dimensions to nonnegative values. */
    private nonNegative(value: number, fallback: number): number {
        return Number.isFinite(value) ? Math.max(0, value) : fallback;
    }
}

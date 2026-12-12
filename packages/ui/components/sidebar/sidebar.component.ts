import { Location, NgTemplateOutlet } from '@angular/common';
import {
    ApplicationRef,
    ChangeDetectionStrategy,
    Component,
    type EffectCleanupRegisterFn,
    ElementRef,
    Injector,
    afterNextRender,
    afterRenderEffect,
    booleanAttribute,
    computed,
    effect,
    inject,
    input,
    model,
    signal,
    viewChild,
} from '@angular/core';
import { UiViewportService } from '../../core/viewport';
import { cn } from '../../utils/cn';
import { UiIdGenerator } from '../../utils/id-generator';
import { UiSheetComponent, UiSheetContentComponent, UiSheetTriggerDirective } from '../sheet';
import { ownsSidebarShortcut } from './sidebar-keyboard';
import type { UiSidebarCollapsible, UiSidebarSide, UiSidebarVariant } from './sidebar.types';

/**
 * URLs captured at the start of a click. By the time the event bubbles, the router may have
 * changed both the current path and the dynamic link target.
 */
interface SidebarNavigation {
    readonly href: string;
    readonly previous: string;
}

/**
 * Preserves `booleanAttribute` behavior for existing string attributes and bindings. The named
 * `none` mode also disables the mobile dialog.
 * @param value Mode name or legacy boolean value.
 * @returns Collapse mode or flag for the desktop toggle.
 */
function normalizeCollapsible(value: unknown): boolean | UiSidebarCollapsible {
    if (value === 'icon' || value === 'offcanvas' || value === 'none') return value;
    return booleanAttribute(value);
}

/**
 * Tracks the persistent sidebar and mobile dialog separately. On phones, the same links move into
 * Sheet without duplicating handlers or DOM. An external `uiSidebarTrigger` can replace the
 * built-in button. Links, the keyboard shortcut, and both triggers update the same controlled
 * models. For intercepted links, Angular `Location` confirms the final URL.
 */
@Component({
    selector: 'ui-sidebar',
    imports: [NgTemplateOutlet, UiSheetComponent, UiSheetContentComponent, UiSheetTriggerDirective],
    template: `
        <ng-template #navigation>
            <nav
                #navigationElement
                [id]="navigationId"
                [hidden]="offcanvas()"
                [attr.aria-label]="ariaLabel()"
                data-sidebar="sidebar"
                data-slot="sidebar-inner"
                class="flex min-h-0 min-w-0 flex-1 flex-col gap-1 overflow-y-auto p-2 group-data-[collapsible=icon]/sidebar:px-1"
                (focusin)="rememberFocus($event)"
                (focusout)="releaseFocus($event)"
                (click)="onNavigationClick($event)"
            >
                <ng-content />
            </nav>
        </ng-template>
        @if (mobile()) {
            <ui-sheet [open]="mobileOpen()" (openChange)="mobileOpen.set($event === true)">
                @if (showTrigger()) {
                    <button
                        #toggle
                        uiSheetTrigger
                        data-sidebar="trigger"
                        (focus)="rememberFocus($event)"
                        (blur)="releaseFocus($event)"
                        type="button"
                        [attr.aria-label]="openLabel()"
                        [class]="triggerClass"
                    >
                        <svg
                            viewBox="0 0 24 24"
                            class="size-4"
                            fill="none"
                            stroke="currentColor"
                            aria-hidden="true"
                        >
                            <path
                                d="M3 6h18M3 12h18M3 18h18"
                                stroke-width="2"
                                stroke-linecap="round"
                            />
                        </svg>
                    </button>
                }
                <ui-sheet-content
                    [side]="sheetSide()"
                    [aria-label]="ariaLabel()"
                    [width]="mobileWidth()"
                    class="bg-[var(--sidebar,var(--background))] pt-12 text-[color:var(--sidebar-foreground,var(--foreground))]"
                >
                    <ng-container [ngTemplateOutlet]="navigation" />
                </ui-sheet-content>
            </ui-sheet>
        } @else {
            <div
                data-slot="sidebar-container"
                [attr.data-side]="sheetSide()"
                [class]="panelClass()"
            >
                @if (showTrigger() && canToggle()) {
                    <button
                        type="button"
                        #toggle
                        data-sidebar-toggle
                        data-sidebar="trigger"
                        (focus)="rememberFocus($event)"
                        (blur)="releaseFocus($event)"
                        [class]="triggerClass"
                        [attr.aria-label]="triggerLabel()"
                        [attr.aria-controls]="navigationId"
                        [attr.aria-expanded]="expanded()"
                        (click)="toggleSidebar()"
                    >
                        <svg
                            viewBox="0 0 24 24"
                            class="size-4"
                            fill="none"
                            stroke="currentColor"
                            aria-hidden="true"
                        >
                            <rect x="3" y="4" width="18" height="16" rx="3" stroke-width="2" />
                            <path
                                [attr.d]="sheetSide() === 'left' ? 'M9 4v16' : 'M15 4v16'"
                                stroke-width="2"
                            />
                        </svg>
                    </button>
                }
                <ng-container [ngTemplateOutlet]="navigation" />
                <ng-content select="[uiSidebarRail]" />
            </div>
        }
    `,
    host: {
        'data-slot': 'sidebar',
        '[attr.dir]': 'dir()',
        '[attr.data-side]': 'side()',
        '[attr.data-position]': 'sheetSide()',
        '[attr.data-mode]': 'mobile() ? "mobile" : "desktop"',
        '[attr.data-state]': 'expanded() ? "expanded" : "collapsed"',
        '[attr.data-variant]': 'variant()',
        '[attr.data-collapsible]': 'collapsedMode()',
        '[attr.data-collapsed]': 'collapsedMode() ? "" : null',
        '[style.--sidebar-width]': 'width()',
        '[style.--sidebar-width-icon]': 'iconWidth()',
        '[style.order]': 'atEnd() ? 1 : null',
        class: 'group/sidebar relative block h-full min-w-0 max-w-full shrink-0',
    },
    exportAs: 'uiSidebar',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSidebarComponent {
    private readonly viewport = inject(UiViewportService);
    private readonly injector = inject(Injector);
    /**
     * Only intercepted links need confirmation of a URL change. A new selection or dismissal of
     * the mobile dialog cancels the previous wait.
     */
    private readonly pendingNavigation = signal<SidebarNavigation | null>(null);
    private readonly navigationElement = viewChild<ElementRef<HTMLElement>>('navigationElement');
    private readonly navigationClicks = new WeakMap<MouseEvent, SidebarNavigation>();
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly ready = signal(false);
    private readonly containerWidth = signal<number | null>(null);
    private readonly sheet = viewChild(UiSheetComponent);
    private readonly toggle = viewChild<ElementRef<HTMLButtonElement>>('toggle');
    private focused: { element: HTMLElement; mobile: boolean } | null = null;
    private readonly inheritedRtl = signal(false);
    protected readonly navigationId = inject(UiIdGenerator).getId('ui-sidebar-');
    private readonly externalTriggers = new Set<HTMLButtonElement>();

    /**
     * Accessible name shared by the navigation region and mobile dialog.
     */
    readonly ariaLabel = input.required<string>();
    readonly dir = input<'ltr' | 'rtl' | null>(null);
    readonly side = input<UiSidebarSide>('start');
    readonly variant = input<UiSidebarVariant>('sidebar');

    /**
     * Viewport width in CSS pixels at which the persistent sidebar appears. Zero keeps it visible
     * on every screen.
     */
    readonly breakpoint = input(768);
    /**
     * Measures the window by default. In a split view or compact preview, an embedded sidebar can
     * use its parent container's width.
     */
    readonly breakpointSource = input<'viewport' | 'container'>('viewport');
    /**
     * Widths in CSS units. Omitted values inherit `--sidebar-width` and `--sidebar-width-icon`.
     */
    readonly width = input<string | null>(null);
    readonly iconWidth = input<string | null>(null);
    readonly mobileWidth = input('min(var(--sidebar-width-mobile, 18rem), 90vw)');
    readonly collapsible = input<boolean | UiSidebarCollapsible, unknown>(true, {
        transform: normalizeCollapsible,
    });
    readonly showTrigger = input(true, { transform: booleanAttribute });

    /**
     * Closes the mobile sidebar on selection by default. For links that prevent native navigation,
     * including `RouterLink`, waits for Angular to stabilize and closes only if the URL changes to
     * the link's `href`. A guard rejection or canceled native link leaves the dialog open.
     *
     * @remarks With `skipLocationChange`, redirects to another URL, or long-running background
     *   `PendingTasks`, disable `closeOnSelect` and update `[(mobileOpen)]` when routing finishes.
     */
    readonly closeOnSelect = input(true, { transform: booleanAttribute });
    /**
     * Shortcut letter for Ctrl or Command. An empty value removes the keyboard listener.
     */
    readonly keyboardShortcut = input<string | null>('b');

    /**
     * Preserves desktop state independently of the mobile Sheet.
     */
    readonly collapsed = model(false);
    readonly mobileOpen = model(false);
    readonly collapseLabel = input($localize`:@@ui.sidebar.collapse:Свернуть боковую панель`);
    readonly expandLabel = input($localize`:@@ui.sidebar.expand:Развернуть боковую панель`);
    readonly openLabel = input($localize`:@@ui.sidebar.open:Открыть боковую панель`);
    readonly className = input('', { alias: 'class' });

    readonly mobile = computed(() => {
        if (!this.ready() || this.collapsible() === 'none') return false;
        const width = this.containerWidth() ?? this.viewport.width();
        return width < this.breakpoint();
    });
    readonly canToggle = computed(
        () => this.mobile() || (this.collapsible() !== 'none' && this.collapsible() !== false),
    );
    readonly expanded = computed(() =>
        this.mobile() ? this.mobileOpen() : !this.canToggle() || !this.collapsed(),
    );
    protected readonly collapsedMode = computed(() => {
        if (this.mobile() || this.expanded()) return null;
        return this.collapsible() === 'offcanvas' ? 'offcanvas' : 'icon';
    });
    readonly compact = computed(() => this.collapsedMode() === 'icon');
    readonly offcanvas = computed(() => this.collapsedMode() === 'offcanvas');
    readonly controlsId = computed(() =>
        this.mobile() ? (this.sheet()?.getContentId() ?? null) : this.navigationId,
    );
    readonly triggerLabel = computed(() => {
        if (this.mobile()) return this.openLabel();
        return this.expanded() ? this.collapseLabel() : this.expandLabel();
    });

    private readonly rtl = computed(() =>
        this.dir() === null ? this.inheritedRtl() : this.dir() === 'rtl',
    );
    readonly sheetSide = computed<'left' | 'right'>(() => {
        const side = this.side();
        if (side === 'left' || side === 'right') return side;
        return (side === 'start') === this.rtl() ? 'right' : 'left';
    });
    protected readonly atEnd = computed(() => (this.sheetSide() === 'right') !== this.rtl());
    protected readonly triggerClass =
        'm-1.5 inline-flex size-9 shrink-0 items-center justify-center rounded-md text-foreground hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring';
    protected readonly panelClass = computed(() => {
        if (this.offcanvas()) return this.showTrigger() ? 'flex w-fit' : 'w-0 overflow-hidden';
        const floating = this.variant() === 'floating';
        return cn(
            'relative flex h-full min-h-0 max-w-full flex-col bg-[var(--sidebar,var(--background))] text-[color:var(--sidebar-foreground,var(--foreground))] motion-safe:transition-[width] motion-safe:duration-200',
            this.compact()
                ? 'w-[var(--sidebar-width-icon,3rem)]'
                : 'w-[var(--sidebar-width,16rem)]',
            this.variant() === 'sidebar' && (this.sheetSide() === 'left' ? 'border-r' : 'border-l'),
            floating &&
                'm-2 h-[calc(100%_-_1rem)] max-w-[calc(100%_-_1rem)] rounded-xl border shadow-xs',
            this.variant() === 'inset' && 'bg-transparent',
            'border-[color:var(--sidebar-border,var(--border))]',
            this.className(),
        );
    });

    /**
     * Renders the desktop layout during SSR. Document and direction listeners run only in the
     * browser and are removed on mode change or destruction.
     */
    constructor() {
        afterNextRender(() => this.ready.set(true));
        afterRenderEffect(() => this.restoreFocus(this.mobile(), this.offcanvas()));
        afterRenderEffect({
            read: (onCleanup) => {
                const parent = this.host.parentElement;
                const view = this.host.ownerDocument.defaultView;
                if (this.breakpointSource() !== 'container' || !parent || !view?.ResizeObserver) {
                    this.containerWidth.set(null);
                    return;
                }
                // Observe the parent container. Watching the sidebar itself would let
                // its collapse switch modes and cause a ResizeObserver loop.
                const observer = new view.ResizeObserver(([entry]) => {
                    if (entry) this.containerWidth.set(entry.contentRect.width);
                });
                observer.observe(parent);
                this.containerWidth.set(parent.clientWidth);
                onCleanup(() => observer.disconnect());
            },
        });
        afterRenderEffect({
            read: (onCleanup) => {
                if (this.dir() !== null) return;
                const view = this.host.ownerDocument.defaultView;
                if (!view) return;
                /**
                 * A change to an ancestor's dir must also reposition an already open portal.
                 */
                const updateDirection = (): void => {
                    const direction = this.host.closest('[dir]')?.getAttribute('dir');
                    this.inheritedRtl.set(
                        (direction || view.getComputedStyle(this.host).direction) === 'rtl',
                    );
                };
                updateDirection();
                if (!view.MutationObserver) return;
                const observer = new view.MutationObserver(updateDirection);
                for (let node: HTMLElement | null = this.host; node; node = node.parentElement) {
                    observer.observe(node, { attributes: true, attributeFilter: ['dir'] });
                }
                onCleanup(() => observer.disconnect());
            },
        });
        afterRenderEffect((onCleanup) => {
            if (!this.keyboardShortcut() || !this.canToggle()) return;
            const owner = this.host.ownerDocument;
            owner.addEventListener('keydown', this.onShortcut);
            onCleanup(() => owner.removeEventListener('keydown', this.onShortcut));
        });
        afterRenderEffect((onCleanup) => {
            if (!this.mobile() || !this.mobileOpen() || !this.closeOnSelect()) return;
            const nav = this.navigationElement()?.nativeElement;
            if (!nav) return;
            nav.addEventListener('click', this.captureNavigation, true);
            onCleanup(() => nav.removeEventListener('click', this.captureNavigation, true));
        });
        afterRenderEffect((onCleanup) => this.watchNavigation(onCleanup));
        effect(() => {
            if (this.ready() && !this.mobile() && this.mobileOpen()) {
                this.mobileOpen.set(false);
            }
        });
    }

    /**
     * Registers an external toggle with the active Sheet. On a mode change, Angular registers it
     * with the new dialog and releases the previous registration.
     * @param button Native toggle outside the mobile portal.
     * @returns Cleanup that removes the button from the set of focus restoration targets.
     */
    registerTrigger(button: HTMLButtonElement): () => void {
        const sheet = this.sheet();
        this.externalTriggers.add(button);
        sheet?.registerTrigger(button);
        return () => {
            this.externalTriggers.delete(button);
            sheet?.unregisterTrigger(button);
        };
    }

    /**
     * Updates only the current layout's state. On mobile, the Sheet controller receives the source
     * element and handles focus restoration.
     * @param source External button that opened the sidebar.
     * @param event Original press for the cancelable Sheet event.
     */
    toggleSidebar(source?: HTMLButtonElement, event?: MouseEvent): void {
        if (!this.canToggle()) return;
        if (this.mobile()) {
            this.sheet()?.requestOpenChange(
                !this.mobileOpen(),
                source ? 'trigger-press' : 'imperative-action',
                event,
                source,
            );
        } else {
            this.collapsed.update((collapsed) => !collapsed);
        }
    }

    /**
     * Routes external button shortcuts to their associated sidebar. Leaves commands in nested
     * editors, neighboring providers, and dialogs untouched.
     * @param event Event from the current application's document.
     */
    private readonly onShortcut = (event: KeyboardEvent): void => {
        const popupId = this.mobileOpen() ? this.controlsId() : null;
        if (
            !ownsSidebarShortcut(
                event,
                this.keyboardShortcut(),
                this.host,
                popupId,
                this.externalTriggers,
            )
        )
            return;
        event.preventDefault();
        this.toggleSidebar();
    };

    /**
     * Records the actual focus target in both the persistent sidebar and the portal.
     * @param event Focus entering a link or toggle.
     */
    protected rememberFocus(event: FocusEvent): void {
        const view = this.host.ownerDocument.defaultView;
        if (view && event.target instanceof view.HTMLElement) {
            this.focused = { element: event.target, mobile: this.mobile() };
        }
    }

    /**
     * An ordinary departure needs no focus restoration. Removing the active template branch can
     * itself cause a blur with no next target.
     * @param event Focus leaving the element.
     */
    protected releaseFocus(event: FocusEvent): void {
        if (event.relatedTarget || (this.focused?.mobile === this.mobile() && !this.offcanvas())) {
            this.focused = null;
        }
    }

    /**
     * Restores focus to the relocated link or the current layout's toggle.
     * @param mobile Whether the newly rendered branch uses the mobile layout.
     * @param hidden Whether the entire desktop navigation became unavailable.
     */
    private restoreFocus(mobile: boolean, hidden: boolean): void {
        const previous = this.focused;
        if (!previous || (previous.mobile === mobile && !hidden)) return;
        this.focused = null;
        const owner = this.host.ownerDocument;
        if (owner.activeElement !== owner.body && owner.activeElement !== previous.element) return;
        if (
            !hidden &&
            this.host.contains(previous.element) &&
            !previous.element.matches(':disabled')
        ) {
            previous.element.focus({ preventScroll: true });
            return;
        }
        const external = Array.from(this.externalTriggers).find(
            (button) => !button.disabled && button.isConnected,
        );
        const target =
            this.toggle()?.nativeElement ??
            external ??
            this.host.querySelector<HTMLElement>(
                '[data-slot="sidebar-link"]:not(:disabled, [aria-disabled="true"])',
            );
        target?.focus({ preventScroll: true });
    }

    /**
     * Checks whether an ordinary activation targets an enabled menu item.
     * @param event Click or keyboard activation.
     * @returns Item element, or `null` for disclosure buttons and independent dialogs.
     */
    private navigationItem(event: MouseEvent): Element | null {
        if (
            !this.mobile() ||
            !this.mobileOpen() ||
            !this.closeOnSelect() ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey ||
            event.altKey ||
            event.button !== 0
        ) {
            return null;
        }
        const element = this.host.ownerDocument.defaultView?.Element;
        if (!element || !(event.target instanceof element)) return null;
        const item = event.target.closest('[data-slot="sidebar-link"]');
        if (
            !item ||
            item.matches(':disabled, [aria-disabled="true"], [target="_blank"], [aria-expanded]')
        ) {
            return null;
        }
        return item;
    }

    /**
     * Captures the URL before the link's own `RouterLink` handler runs. Navigation microtasks can
     * finish before the click bubbles. A weak key lets the event be collected if the caller stops
     * propagation.
     * @param event Original click captured on the current `nav`.
     */
    private readonly captureNavigation = (event: MouseEvent): void => {
        const item = this.navigationItem(event);
        if (item?.localName !== 'a') return;
        const href = item.getAttribute('href');
        if (!href) return;
        const previous = this.injector.get(Location).path(true);
        this.navigationClicks.set(event, { href, previous });
    };

    /**
     * Closes the mobile sidebar after a valid item selection. If the link handler canceled native
     * navigation, checks whether routing succeeded.
     * @param event Activation event with its cancellation state, modifiers, and navigation target.
     */
    protected onNavigationClick(event: MouseEvent): void {
        if (!this.navigationItem(event)) return;
        if (!event.defaultPrevented) {
            this.mobileOpen.set(false);
            return;
        }
        const navigation = this.navigationClicks.get(event);
        if (navigation) this.pendingNavigation.set(navigation);
    }

    /**
     * Waits for pending tasks only for the most recent intercepted link in the open sidebar.
     * Changing modes or closing cancels the wait so a late guard result cannot close a reopened
     * dialog.
     * @param onCleanup Unsubscribes on the next selection or when the sidebar is destroyed.
     */
    private watchNavigation(onCleanup: EffectCleanupRegisterFn): void {
        const navigation = this.pendingNavigation();
        if (!navigation) return;
        if (!this.mobile() || !this.mobileOpen() || !this.closeOnSelect()) {
            this.pendingNavigation.set(null);
            return;
        }
        const application = this.injector.get(ApplicationRef);
        const subscription = application.isStable.subscribe((stable) => {
            if (!stable || navigation !== this.pendingNavigation()) return;
            this.pendingNavigation.set(null);
            if (this.reachedDestination(navigation.href, navigation.previous)) {
                this.mobileOpen.set(false);
            }
        });
        onCleanup(() => subscription.unsubscribe());
    }

    /**
     * `RouterLink` cancels the native click before route checks finish. Compare the final URL
     * after Angular tasks complete, when a rejected guard has restored the original page even if
     * history updated early.
     * @param href External link URL including the base path and hash strategy.
     * @param previous URL before navigation.
     * @returns Whether the URL changed to the selected destination.
     */
    private reachedDestination(href: string, previous: string): boolean {
        const location = this.injector.get(Location);
        const current = location.path(true);
        const destination = location.prepareExternalUrl(current || '/');
        return (
            current !== previous &&
            Location.stripTrailingSlash(destination) === Location.stripTrailingSlash(href)
        );
    }
}

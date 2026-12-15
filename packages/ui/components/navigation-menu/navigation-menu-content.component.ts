import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterRenderEffect,
    booleanAttribute,
    computed,
    inject,
    input,
    numberAttribute,
    viewChild,
} from '@angular/core';
import type { AfterViewInit, OnDestroy } from '@angular/core';

import { cn, isDomNode } from '../../utils';
import { UiViewportService } from '../../core/viewport';
import { UiNavigationMenuComponent } from './navigation-menu.component';
import { UiNavigationMenuItemComponent } from './navigation-menu-item.component';
import {
    focusNavigationMenuControl,
    getNavigationMenuBoundary,
    getNavigationMenuControls,
    getNavigationMenuScale,
    isNavigationMenuEditor,
} from './navigation-menu.dom';
import { calculateNavigationMenuLayout } from './navigation-menu.layout';
import type { UiNavigationMenuLayout } from './navigation-menu.layout';

/** Keys that navigate items without invoking typeahead. */
const panelNavigationKeys = new Set([
    'ArrowDown',
    'ArrowUp',
    'ArrowLeft',
    'ArrowRight',
    'Home',
    'End',
]);

/** Horizontal alignment of the panel relative to its trigger. */
export type UiNavigationMenuContentOrigin = 'start' | 'center' | 'end';

/**
 * Positions the panel relative to a menu row or beside a vertical list. Adaptive placement keeps
 * links in view and within reach of the pointer.
 *
 * Keep the panel component in the template when closed. The root's `value` controls visibility.
 * Preserving its DOM lets reopening reverse the current transition instead of restarting keyframes
 * from a fully open state. The content becomes inert immediately, then `display` switches after
 * the fade. The positioning element stays unscaled so measurements remain stable throughout the
 * animation.
 *
 * Set the panel width through `class` and let children fit the available space. Typeahead matches
 * a single letter or prefix until focus leaves the panel. Viewport tracking runs only while the
 * panel is open.
 *
 * Vertical scrolling stays inside the panel by default. Set
 * `--ui-navigation-menu-overscroll-y: auto` on the host to allow the surrounding
 * page to scroll when the panel reaches either edge.
 */
@Component({
    selector: 'ui-navigation-menu-content',
    template: `
        <div
            #positioner
            [id]="item.getContentId()"
            role="menu"
            [attr.aria-labelledby]="root.getTriggerId(item.value())"
            [attr.aria-hidden]="!isOpen()"
            [attr.inert]="isOpen() ? null : ''"
            [attr.data-state]="isOpen() ? 'open' : 'closed'"
            [attr.data-origin]="origin()"
            [class]="positionerClass()"
            (pointerenter)="root.cancelClose()"
            (focusout)="onFocusOut($event)"
            (keydown)="onKeydown($event)"
            (click)="onContentClick($event)"
        >
            <div class="ui-navigation-menu-motion">
                <div
                    #surface
                    class="ui-navigation-menu-content-surface rounded-xl border border-border bg-popover text-popover-foreground"
                >
                    <div #content class="ui-navigation-menu-content-inner"><ng-content /></div>
                </div>
                @if (showArrow()) {
                    <div class="ui-navigation-menu-content-arrow" aria-hidden="true"></div>
                }
            </div>
        </div>
    `,
    styles: [
        `
            :host {
                display: contents;
            }

            .ui-navigation-menu-content-positioner {
                --ui-navigation-menu-arrow-left: 32px;
                --ui-navigation-menu-side-offset: 18px;
                display: none;
                max-width: calc(100vw - 2rem);
                transition: display 180ms allow-discrete;
            }

            .ui-navigation-menu-content-positioner[data-state='open'] {
                display: block;
            }
            /*
               Changing visibility would keep links hidden until the next frame, preventing focus
               when the user first opens the panel from the keyboard.
            */
            .ui-navigation-menu-content-positioner:not([data-positioned]) {
                opacity: 0;
                pointer-events: none;
            }
            .ui-navigation-menu-content-positioner[data-state='closed'] {
                pointer-events: none;
            }

            .ui-navigation-menu-content-positioner::before {
                position: absolute;
                inset-inline: 0;
                top: calc(-1 * var(--ui-navigation-menu-side-offset));
                height: var(--ui-navigation-menu-side-offset);
                content: '';
            }

            .ui-navigation-menu-motion {
                opacity: 0;
                transform: translateY(-8px) scale(0.985);
                transform-origin: var(--ui-navigation-menu-arrow-left) top;
                transition:
                    opacity 180ms cubic-bezier(0.16, 1, 0.3, 1),
                    transform 180ms cubic-bezier(0.16, 1, 0.3, 1);
            }

            [data-state='open'] > .ui-navigation-menu-motion {
                opacity: 1;
                transform: translateY(0) scale(1);
            }

            .ui-navigation-menu-content-surface {
                position: relative;
                min-width: 0;
                /*
                   Apply the height before scrolling to the first focused item. Even a 0.01 ms
                   transition on all properties preserves the old height for one frame.
                */
                transition-property: none;
                max-height: var(--ui-navigation-menu-available-height, calc(100dvh - 2rem));
                overflow-x: hidden;
                overflow-y: auto;
                overscroll-behavior: contain var(--ui-navigation-menu-overscroll-y, contain);
                /* Leave room for the item and its focus ring during arrow-key navigation. */
                scroll-padding-block: 0.75rem;
                scrollbar-width: thin;
                white-space: normal;
                overflow-wrap: anywhere;
                /* A subtle shadow separates the panel from the page without a wide dark halo. */
                box-shadow: var(
                    --ui-navigation-menu-shadow,
                    0 4px 12px rgb(0 0 0 / 0.08),
                    0 1px 3px rgb(0 0 0 / 0.04)
                );
            }

            .ui-navigation-menu-content-inner {
                display: grid;
                grid-template-columns: minmax(0, 1fr);
                gap: 2px;
                padding: 6px;
                min-width: 0;
                max-width: 100%;
            }

            .ui-navigation-menu-content-arrow {
                position: absolute;
                top: -5px;
                left: var(--ui-navigation-menu-arrow-left);
                width: 10px;
                height: 10px;
                border-top: 1px solid var(--border);
                border-left: 1px solid var(--border);
                background: var(--popover);
                transform: translateX(-50%) rotate(45deg);
                pointer-events: none;
            }

            [data-side='top']::before {
                top: auto;
                bottom: calc(-1 * var(--ui-navigation-menu-side-offset));
            }
            [data-side='top'] > .ui-navigation-menu-motion {
                transform-origin: var(--ui-navigation-menu-arrow-left) bottom;
            }
            [data-side='top'][data-state='closed'] > .ui-navigation-menu-motion {
                transform: translateY(8px) scale(0.985);
            }
            [data-side='top'] .ui-navigation-menu-content-arrow {
                top: auto;
                bottom: -5px;
                transform: translateX(-50%) rotate(225deg);
            }

            /*
               A transparent bridge connects the trigger and side panel so even a slow pointer
               stays within the menu tree.
            */
            [data-side='left']::before,
            [data-side='right']::before {
                inset-inline: auto;
                top: 0;
                width: var(--ui-navigation-menu-side-offset);
                height: 100%;
            }
            [data-side='left']::before {
                right: calc(-1 * var(--ui-navigation-menu-side-offset));
            }
            [data-side='right']::before {
                left: calc(-1 * var(--ui-navigation-menu-side-offset));
            }
            [data-side='left'] > .ui-navigation-menu-motion {
                transform-origin: right var(--ui-navigation-menu-arrow-top);
            }
            [data-side='right'] > .ui-navigation-menu-motion {
                transform-origin: left var(--ui-navigation-menu-arrow-top);
            }
            [data-side='left'][data-state='closed'] > .ui-navigation-menu-motion {
                transform: translateX(8px) scale(0.985);
            }
            [data-side='right'][data-state='closed'] > .ui-navigation-menu-motion {
                transform: translateX(-8px) scale(0.985);
            }
            [data-side='left'] .ui-navigation-menu-content-arrow {
                top: var(--ui-navigation-menu-arrow-top);
                left: auto;
                right: -5px;
                transform: translateY(-50%) rotate(135deg);
            }
            [data-side='right'] .ui-navigation-menu-content-arrow {
                top: var(--ui-navigation-menu-arrow-top);
                left: -5px;
                transform: translateY(-50%) rotate(-45deg);
            }

            @starting-style {
                [data-state='open'] > .ui-navigation-menu-motion {
                    opacity: 0;
                    transform: translateY(-8px) scale(0.985);
                }
                [data-side='top'][data-state='open'] > .ui-navigation-menu-motion {
                    transform: translateY(8px) scale(0.985);
                }
                [data-side='left'][data-state='open'] > .ui-navigation-menu-motion {
                    transform: translateX(8px) scale(0.985);
                }
                [data-side='right'][data-state='open'] > .ui-navigation-menu-motion {
                    transform: translateX(-8px) scale(0.985);
                }
            }

            @media (prefers-reduced-motion: reduce) {
                .ui-navigation-menu-content-positioner,
                .ui-navigation-menu-motion {
                    transition: none;
                }
            }
        `,
    ],
    host: { 'data-slot': 'navigation-menu-content' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiNavigationMenuContentComponent implements AfterViewInit, OnDestroy {
    protected readonly root = inject(UiNavigationMenuComponent);
    protected readonly item = inject(UiNavigationMenuItemComponent);
    private readonly viewport = inject(UiViewportService);
    private readonly positionerRef = viewChild.required<ElementRef<HTMLElement>>('positioner');
    private readonly surfaceRef = viewChild.required<ElementRef<HTMLElement>>('surface');
    private readonly contentRef = viewChild.required<ElementRef<HTMLElement>>('content');
    private positionFrameId: number | null = null;
    private searchText = '';
    private lastSearchTime = 0;

    /** Additional positioning classes, such as a preferred panel width. */
    readonly className = input<string | null>(null, { alias: 'class' });
    /** Nonnegative gap between the trigger and panel, in CSS pixels. */
    readonly sideOffset = input(18, { transform: numberAttribute });
    /** Alignment follows text direction and adjusts near viewport edges. */
    readonly origin = input<UiNavigationMenuContentOrigin>('start');
    /** Toggles the decorative arrow without affecting placement. */
    readonly showArrow = input(true, { transform: booleanAttribute });
    /** Inherits panel state from the root and respects the item's disabled state. */
    protected readonly isOpen = computed(() => this.root.isActive(this.item.value()));
    /** Combines caller-supplied dimensions with absolute positioning. */
    protected readonly positionerClass = computed(() =>
        cn(
            'ui-navigation-menu-content-positioner absolute left-0 z-50 w-max overflow-visible',
            this.className(),
        ),
    );

    /**
     * Separates layout reads from style writes. Observes only the open panel, its trigger, and the
     * list that determines side placement. Keeps the original `VisualViewport` for cleanup because
     * the window may return `null` once the document is inactive.
     */
    constructor() {
        afterRenderEffect({
            earlyRead: () => {
                if (!this.isOpen()) {
                    return null;
                }
                this.viewport.size();
                this.className();
                this.origin();
                this.sideOffset();
                return this.readLayout();
            },
            write: (layout) => {
                const value = layout();
                if (value) {
                    this.writeLayout(value);
                }
            },
        });
        afterRenderEffect((onCleanup) => {
            if (!this.isOpen()) {
                return;
            }
            const panel = this.positionerRef().nativeElement;
            const documentRef = panel.ownerDocument;
            const view = documentRef.defaultView;
            const visualViewport = view?.visualViewport;
            const observer = view?.ResizeObserver
                ? new view.ResizeObserver(this.schedulePosition)
                : null;
            observer?.observe(panel);
            observer?.observe(this.surfaceRef().nativeElement);
            observer?.observe(this.contentRef().nativeElement);
            const trigger = this.item.getTriggerElement();
            if (trigger) {
                observer?.observe(trigger);
            }
            const list = panel.closest('[role="menubar"]');
            if (list) {
                observer?.observe(list);
            }
            if (panel.offsetParent) {
                observer?.observe(panel.offsetParent);
            }
            documentRef.addEventListener('scroll', this.schedulePosition, {
                capture: true,
                passive: true,
            });
            visualViewport?.addEventListener('resize', this.schedulePosition, {
                passive: true,
            });
            visualViewport?.addEventListener('scroll', this.schedulePosition, {
                passive: true,
            });
            documentRef.addEventListener('transitionend', this.schedulePosition, true);
            onCleanup(() => {
                observer?.disconnect();
                documentRef.removeEventListener('scroll', this.schedulePosition, true);
                visualViewport?.removeEventListener('resize', this.schedulePosition);
                visualViewport?.removeEventListener('scroll', this.schedulePosition);
                documentRef.removeEventListener('transitionend', this.schedulePosition, true);
                this.cancelPosition();
            });
        });
    }

    /** Registers the mounted panel with the root for focus entry and Tab handling. */
    ngAfterViewInit(): void {
        this.item.registerContentElement(this.positionerRef().nativeElement);
    }

    /** Unregisters the panel and cancels the view's pending animation frame. */
    ngOnDestroy(): void {
        this.cancelPosition();
        this.item.unregisterContentElement(this.positionerRef().nativeElement);
    }

    /**
     * Supports arrow keys, Home, End, and typeahead within the current level. Text fields, system
     * shortcuts, and IME composition keep their normal behavior without moving focus to another
     * action. Other keys skip reading styles for every item.
     *
     * @param event Keyboard event bubbling through the current panel.
     */
    protected onKeydown(event: KeyboardEvent): void {
        if (
            event.defaultPrevented ||
            event.isComposing ||
            event.keyCode === 229 ||
            isNavigationMenuEditor(event.target) ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey
        ) {
            return;
        }
        const isTextKey = event.key.length === 1 && event.key !== ' ';
        if (!isTextKey && !panelNavigationKeys.has(event.key)) {
            return;
        }
        const panel = this.positionerRef().nativeElement;
        // An independent nested menu handles its own keys and focus.
        if (
            !isDomNode(event.target) ||
            !('closest' in event.target) ||
            (event.target as Element).closest('[role="menu"]') !== panel
        ) {
            return;
        }
        const controls = getNavigationMenuControls(panel);
        if (controls.length === 0) {
            return;
        }
        const current = controls.findIndex(
            (control) => control === panel.ownerDocument.activeElement,
        );
        let next: number | null = null;
        switch (event.key) {
            case 'ArrowDown':
                next = (current + 1) % controls.length;
                break;
            case 'ArrowUp':
                next =
                    current < 0
                        ? controls.length - 1
                        : (current - 1 + controls.length) % controls.length;
                break;
            case 'Home':
                next = 0;
                break;
            case 'End':
                next = controls.length - 1;
                break;
            case 'ArrowLeft':
            case 'ArrowRight':
                if (this.root.orientation() === 'vertical') {
                    const closeKey = this.root.isRtl() ? 'ArrowRight' : 'ArrowLeft';
                    if (event.key === closeKey) {
                        event.preventDefault();
                        event.stopPropagation();
                        this.root.closeMenu(true, true);
                    }
                    return;
                }
                event.preventDefault();
                event.stopPropagation();
                this.root.focusRelativeItem(
                    this.item.value(),
                    (event.key === 'ArrowRight') !== this.root.isRtl() ? 'next' : 'prev',
                );
                return;
            default:
                this.focusByText(event.key, controls, current);
                return;
        }
        event.preventDefault();
        event.stopPropagation();
        focusNavigationMenuControl(controls[next]);
    }

    /**
     * Closes the current panel when a link or final action is selected. Nested menus and
     * expandable sections manage their own state.
     * @param event Click inside the panel, including a click on a button icon.
     */
    protected onContentClick(event: MouseEvent): void {
        if (!isDomNode(event.target) || !('closest' in event.target)) {
            return;
        }
        const control = (event.target as Element).closest<HTMLElement>(
            'a[href], button, [role="menuitem"]',
        );
        if (
            !control ||
            control.closest('[role="menu"]') !== this.positionerRef().nativeElement ||
            control.matches(':disabled, [aria-disabled="true"], [aria-haspopup], [aria-expanded]')
        ) {
            return;
        }
        this.root.closeMenu(true, true);
    }

    /**
     * Clears the typeahead prefix on exit. Escape and a quick reopen can happen between Angular
     * renders.
     *
     * @param event Focus change from a menu item.
     */
    protected onFocusOut(event: FocusEvent): void {
        const next = event.relatedTarget;
        if (!isDomNode(next) || !this.positionerRef().nativeElement.contains(next)) {
            this.searchText = '';
            this.lastSearchTime = 0;
        }
    }

    /**
     * Focuses the next item matching the typed prefix. Repeated letters cycle through matches. A
     * pause starts a new search.
     * @param key Typed character.
     * @param controls Available controls on this level in navigation order.
     * @param current Active index, or −1 before the first move.
     */
    private focusByText(key: string, controls: readonly HTMLElement[], current: number): void {
        const now = Date.now();
        this.searchText = now - this.lastSearchTime > 700 ? key : this.searchText + key;
        this.lastSearchTime = now;
        const letters = this.searchText.toLocaleLowerCase();
        const [first] = letters;
        const prefix = first && [...letters].every((letter) => letter === first) ? first : letters;
        for (let offset = 1; offset <= controls.length; offset += 1) {
            const control = controls[(Math.max(current, -1) + offset) % controls.length];
            if (control?.textContent?.trim().toLocaleLowerCase().startsWith(prefix)) {
                focusNavigationMenuControl(control);
                return;
            }
        }
    }

    /**
     * Measures the trigger and full list before animation. Uses `scrollHeight` to include all
     * content even when the panel height is constrained.
     *
     * @returns Layout in local coordinates, or `null` for a hidden parent.
     */
    private readLayout(): UiNavigationMenuLayout | null {
        const panel = this.positionerRef().nativeElement;
        const trigger = this.item.getTriggerElement();
        const parent = panel.offsetParent as HTMLElement | null;
        const view = panel.ownerDocument.defaultView;
        if (!trigger || !parent || !view) {
            return null;
        }
        const parentRect = parent.getBoundingClientRect();
        const { x: scaleX, y: scaleY } = getNavigationMenuScale(parent, parentRect);
        if (!scaleX || !scaleY) {
            return null;
        }
        const surface = this.surfaceRef().nativeElement;
        const visualViewport = view.visualViewport;
        const anchor = trigger.getBoundingClientRect();
        const orientation = this.root.orientation();
        const list = orientation === 'vertical' ? panel.closest('[role="menubar"]') : null;
        return calculateNavigationMenuLayout({
            anchor,
            orientation,
            list: list?.getBoundingClientRect() ?? anchor,
            parent: {
                left: parentRect.left + parent.clientLeft * scaleX,
                top: parentRect.top + parent.clientTop * scaleY,
                width: parentRect.width,
                height: parentRect.height,
            },
            viewport: getNavigationMenuBoundary(panel, {
                left: visualViewport?.offsetLeft ?? 0,
                top: visualViewport?.offsetTop ?? 0,
                width: visualViewport?.width ?? this.viewport.width(),
                height: visualViewport?.height ?? this.viewport.height(),
            }),
            panelWidth: panel.getBoundingClientRect().width,
            panelHeight:
                (surface.scrollHeight + surface.offsetHeight - surface.clientHeight) * scaleY,
            scaleX,
            scaleY,
            sideOffset: this.sideOffset(),
            origin: this.origin(),
            rtl: this.root.isRtl(),
            collisionPadding: 0,
        });
    }

    /**
     * Applies placement, size limits, and arrow coordinates together.
     *
     * @param layout Measurements relative to the positioning ancestor.
     */
    private writeLayout(layout: UiNavigationMenuLayout): void {
        const panel = this.positionerRef().nativeElement;
        panel.style.left = `${layout.left}px`;
        panel.style.top = `${layout.top}px`;
        panel.style.maxWidth = `${layout.maxWidth}px`;
        panel.style.setProperty('--ui-navigation-menu-available-height', `${layout.maxHeight}px`);
        panel.style.setProperty('--ui-navigation-menu-arrow-left', `${layout.arrowLeft}px`);
        panel.style.setProperty('--ui-navigation-menu-arrow-top', `${layout.arrowTop}px`);
        const gap = Number.isFinite(this.sideOffset()) ? Math.max(0, this.sideOffset()) : 18;
        panel.style.setProperty('--ui-navigation-menu-side-offset', `${gap}px`);
        panel.dataset['side'] = layout.side;
        panel.dataset['positioned'] = 'true';
    }

    /** Coalesces scroll and resize updates into one frame without a continuous measurement loop. */
    private readonly schedulePosition = (): void => {
        const view = this.positionerRef().nativeElement.ownerDocument.defaultView;
        if (!view || this.positionFrameId !== null || !this.isOpen()) {
            return;
        }
        this.positionFrameId = view.requestAnimationFrame(() => {
            this.positionFrameId = null;
            if (!this.isOpen()) {
                return;
            }
            const layout = this.readLayout();
            if (layout) {
                this.writeLayout(layout);
            }
        });
    };

    /**
     * Cancels pending measurements on close or destruction so the next frame cannot reposition a
     * detached element.
     */
    private cancelPosition(): void {
        if (this.positionFrameId !== null) {
            this.positionerRef().nativeElement.ownerDocument.defaultView?.cancelAnimationFrame(
                this.positionFrameId,
            );
            this.positionFrameId = null;
        }
    }
}

import { UiPanelTarget } from '../../core/overlay/adaptive';
import {
    DestroyRef,
    Directive,
    ElementRef,
    HostAttributeToken,
    computed,
    inject,
    input,
    type OnInit,
} from '@angular/core';
import { UiIdGenerator } from '../../utils/id-generator';
import { UiContextMenuComponent } from './context-menu.component';

const HOLD_DELAY_MS = 500;
const MOVE_TOLERANCE_PX = 8;

/**
 * The browser and long-press timer can both open the menu for one touch. Record the first open and
 * use one controller to cancel the timer and release temporary listeners when the finger lifts.
 */
interface ContextMenuPress {
    readonly controller: AbortController;
    opened: boolean;
}

/**
 * Enables pointer and keyboard context menus without interfering with primary clicks, native
 * editors, or disabled buttons.
 */
@Directive({
    selector: '[uiContextMenuTrigger]',
    host: {
        'data-slot': 'context-menu-trigger',
        '[attr.id]': 'renderedId()',
        '[attr.tabindex]': 'tabIndex',
        '[attr.aria-haspopup]': 'menu.disabled() ? null : target.dialogId() ? "dialog" : "menu"',
        '[attr.aria-controls]': 'expanded() ? target.dialogId() ?? menu.getContentId() : null',
        '[attr.aria-expanded]': 'menu.disabled() ? null : expanded()',
        '(pointerdown)': 'onPointerDown($event)',
        '(contextmenu)': 'onContextMenu($event)',
        '(keydown)': 'onKeydown($event)',
    },
})
export class UiContextMenuTriggerDirective implements OnInit {
    protected readonly target = inject(UiPanelTarget);
    protected readonly menu = inject(UiContextMenuComponent);
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly destroyRef = inject(DestroyRef);
    private press: ContextMenuPress | null = null;
    protected readonly fallbackId = inject(UiIdGenerator).getId('ui-context-menu-trigger-');
    protected readonly tabIndex =
        inject(new HostAttributeToken('tabindex'), { optional: true }) ?? '0';
    protected readonly expanded = computed(
        () => this.menu.isOpen() && this.menu.getTriggerElement() === this.element,
    );

    readonly id = input<string | null>(null);

    /**
     * A single signal updates the region ID and its portal reference together. An empty ID cannot
     * serve as an accessible name reference.
     */
    protected readonly renderedId = computed(() => this.id() || this.fallbackId);

    /**
     * Registers each target independently. Removing the active target closes its menu without
     * trying to focus a detached node.
     */
    ngOnInit(): void {
        this.menu.registerTrigger(this.element, this.renderedId);
        this.destroyRef.onDestroy(() => {
            this.press?.controller.abort();
            this.menu.unregisterTrigger(this.element);
        });
    }

    /**
     * Checks nested inputs and canceled native actions before opening the menu.
     */
    private accepts(event: Event): boolean {
        if (
            event.defaultPrevented ||
            this.menu.disabled() ||
            this.element.matches(':disabled, [aria-disabled="true"]')
        ) {
            return false;
        }
        const view = this.element.ownerDocument.defaultView;
        if (!view || !(event.target instanceof view.Element)) return false;
        return !event.target.closest(
            'input, textarea, select, button:disabled, [aria-disabled="true"], ' +
                '[role="textbox"], [contenteditable]:not([contenteditable="false"])',
        );
    }

    /**
     * Starts a long press for the first finger only. Avoid pointer capture and `preventDefault` to
     * preserve native scrolling and short taps. Canceling the gesture releases all its listeners.
     *
     * @param event Initial contact in viewport coordinates.
     */
    protected onPointerDown(event: PointerEvent): void {
        if (
            event.pointerType !== 'touch' ||
            !event.isPrimary ||
            event.button !== 0 ||
            !this.accepts(event)
        ) {
            return;
        }
        const owner = this.element.ownerDocument;
        const view = owner.defaultView;
        if (!view) return;
        const controller = new view.AbortController();
        const press = { controller, opened: false };
        this.press = press;
        const options = { capture: true, signal: controller.signal };

        /**
         * Cancels the pending press on document exit, a second touch, or scrolling. Also removes
         * the trailing click guard if the menu has already opened.
         */
        const cancel = (): void => controller.abort();
        let timer = setTimeout(() => {
            if (press.opened) return;
            if (!this.element.isConnected || !this.accepts(event)) {
                cancel();
                return;
            }
            press.opened = true;
            this.menu.openFrom(this.element, event);
        }, HOLD_DELAY_MS);
        controller.signal.addEventListener(
            'abort',
            () => {
                clearTimeout(timer);
                this.press = null;
            },
            { once: true },
        );
        // Only a blur targeting the window indicates leaving the tab. Capture also sees focus
        // moving from a trigger to a newly opened command.
        view.addEventListener('blur', cancel, { signal: controller.signal });
        owner.addEventListener('pointerdown', cancel, options);
        owner.addEventListener('pointercancel', cancel, options);
        owner.addEventListener('scroll', cancel, options);
        owner.addEventListener(
            'pointermove',
            (move) => {
                if (move.pointerId !== event.pointerId || press.opened) return;
                const distance = Math.hypot(
                    move.clientX - event.clientX,
                    move.clientY - event.clientY,
                );
                if (distance > MOVE_TOLERANCE_PX) cancel();
            },
            { ...options, passive: true },
        );
        owner.addEventListener(
            'pointerup',
            (end) => {
                if (end.pointerId !== event.pointerId) return;
                if (!press.opened) {
                    cancel();
                    return;
                }
                // Mobile browsers can delay the click after a long press. A new press before the
                // timer expires starts a separate gesture.
                clearTimeout(timer);
                timer = setTimeout(cancel, HOLD_DELAY_MS);
            },
            options,
        );
        this.guardRelease(view, press);
    }

    /**
     * Chromium retargets clicks on touch release. The finger may now be over the backdrop or a menu
     * item. Suppress that click before focus changes or CDK handling, and clear the guard on a new
     * `pointerdown`.
     *
     * @param view Window of the trigger's own document, including an iframe.
     * @param press Current touch. Ordinary taps and keyboard activation still pass through.
     */
    private guardRelease(view: Window, press: ContextMenuPress): void {
        const options = { capture: true, signal: press.controller.signal };
        view.addEventListener(
            'mousedown',
            (down) => {
                if (press.opened && down.button === 0) down.preventDefault();
            },
            options,
        );
        view.addEventListener(
            'click',
            (click) => {
                if (!press.opened || click.detail === 0) return;
                click.preventDefault();
                click.stopImmediatePropagation();
                press.controller.abort();
            },
            options,
        );
    }

    /**
     * Uses pointer coordinates when available. Keyboard context menus without coordinates anchor to
     * the target region. The native event and long-press timer can open the panel only once per
     * gesture.
     *
     * @param event Browser context menu request over the target.
     */
    protected onContextMenu(event: MouseEvent): void {
        if (!this.accepts(event)) return;
        event.preventDefault();
        event.stopPropagation();
        // The native menu event and the long-press timer may fire in either order.
        if (this.press?.opened) return;
        if (this.press) this.press.opened = true;
        const keyboard = event.button === 0 && event.clientX === 0 && event.clientY === 0;
        this.menu.openFrom(this.element, keyboard ? null : event);
    }

    /**
     * Supports the Context Menu key and Shift+F10 while preserving system shortcuts.
     */
    protected onKeydown(event: KeyboardEvent): void {
        if (
            event.isComposing ||
            event.keyCode === 229 ||
            event.metaKey ||
            event.ctrlKey ||
            event.altKey ||
            !(event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) ||
            !this.accepts(event)
        ) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        this.menu.openFrom(this.element, null);
    }
}

import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    Directive,
    ElementRef,
    Renderer2,
    TemplateRef,
    afterNextRender,
    afterRenderEffect,
    booleanAttribute,
    computed,
    contentChild,
    effect,
    inject,
    input,
    linkedSignal,
    model,
    signal,
    untracked,
    viewChild,
} from '@angular/core';
import type { OnInit } from '@angular/core';
import { EventPhase } from '@angular/core/primitives/event-dispatch';
import { bindUiAction } from '../../utils/activation';
import { isUiFocusAvailable } from '../../utils/focus';
import { UiViewportService } from '../../core/viewport';
import { UiIdGenerator } from '../../utils/id-generator';
import { UiDrawerComponent, UiDrawerContentComponent } from '../drawer';
import { UiPopoverComponent, UiPopoverContentComponent } from '../popover';
import type { UiPopoverAlign } from '../popover';

/**
 * Selects the presentation at the current viewport or container width.
 */
export type UiResponsiveOverlayMode = 'popover' | 'drawer';

/**
 * Exposes the active presentation to the template's `let-mode` variable.
 */
export interface UiResponsiveOverlayContext {
    readonly $implicit: UiResponsiveOverlayMode;
}

/**
 * Records the focus target before the old portal disappears. Applies the CSS selector only in the
 * new portal. The caller owns field values.
 */
interface FocusTransfer {
    readonly selector: string;
    readonly selection: readonly [number, number, 'forward' | 'backward' | 'none'] | null;
}

/**
 * Identifies text fields by DOM element name without global browser constructors.
 */
function isTextControl(element: Element): element is HTMLInputElement | HTMLTextAreaElement {
    return element.tagName === 'INPUT' || element.tagName === 'TEXTAREA';
}

/**
 * Captures the named active element and its text selection. Escapes special characters in the key
 * for use inside a CSS selector string.
 */
function captureFocus(panel: HTMLElement | null, active: Element | null): FocusTransfer | null {
    const key = active?.getAttribute('data-responsive-focus');
    if (!active || !key || !panel?.contains(active)) return null;
    const escaped = key.replace(
        /["\\\u0000-\u001f\u007f]/gu,
        (character) => `\\${character.charCodeAt(0).toString(16)} `,
    );
    const selector = `[data-responsive-focus="${escaped}"]`;
    if (isTextControl(active) && active.selectionStart !== null && active.selectionEnd !== null) {
        return {
            selector,
            selection: [
                active.selectionStart,
                active.selectionEnd,
                active.selectionDirection ?? 'none',
            ],
        };
    }
    return { selector, selection: null };
}

/**
 * Supplies a lazy template to the single active panel. The insertion injector makes the Drawer
 * title and dismissal controls available inside its branch.
 */
@Directive({ selector: 'ng-template[uiResponsiveOverlayContent]' })
export class UiResponsiveOverlayContentDirective {
    readonly template = inject<TemplateRef<UiResponsiveOverlayContext>>(TemplateRef);

    /**
     * Restricts the template's let variable to the two supported modes.
     */
    static ngTemplateContextGuard(
        _directive: UiResponsiveOverlayContentDirective,
        _context: unknown,
    ): _context is UiResponsiveOverlayContext {
        return true;
    }
}

/**
 * Preserves one native button across viewport changes. Keyboard, mouse, and touch clicks toggle the
 * shared open state.
 */
@Directive({
    selector: 'button[uiResponsiveOverlayTrigger]',
    host: {
        type: 'button',
        'aria-haspopup': 'dialog',
        '[attr.aria-expanded]': 'root.open() && root.mode() !== null ? "true" : "false"',
        '[attr.aria-controls]': 'root.open() ? root.panelId() : null',
        '(click)': 'onReplayClick($event)',
    },
})
export class UiResponsiveOverlayTriggerDirective implements OnInit {
    readonly element = inject<ElementRef<HTMLButtonElement>>(ElementRef);
    protected readonly root = inject(UiResponsiveOverlayComponent);

    private readonly renderer = inject(Renderer2);
    private readonly destroyRef = inject(DestroyRef);

    /**
     * Registers native activation after application handlers. Canceled clicks and disabled buttons
     * leave the panel unchanged.
     */
    ngOnInit(): void {
        bindUiAction(
            this.element.nativeElement,
            this.renderer,
            this.destroyRef,
            false,
            () => this.isDisabled(),
            () => this.toggle(),
        );
    }

    /**
     * Angular replays early clicks only for declarative handlers. Regular clicks use `bindUiAction`
     * so a caller can prevent activation and a single press cannot toggle twice. During replay, the
     * directive may run first. Wait for synchronous template handlers before changing the panel.
     * @param event Native button click, including Enter or Space activation.
     */
    protected onReplayClick(event: MouseEvent): void {
        if (event.eventPhase !== EventPhase.REPLAY || event.defaultPrevented || this.isDisabled()) return;
        queueMicrotask(() => {
            if (!this.destroyRef.destroyed && !event.defaultPrevented && !this.isDisabled()) {
                this.toggle();
            }
        });
    }

    /**
     * Checks native button disabling, inherited fieldset state, and ARIA restrictions.
     */
    private isDisabled(): boolean {
        return this.element.nativeElement.matches(':disabled, [aria-disabled="true"]');
    }

    /**
     * Toggles the shared state of both presentations after an accepted press.
     */
    private toggle(): void {
        this.root.open.update((value) => !value);
    }
}

/**
 * Renders one template in a Popover or modal Drawer at the requested width threshold. A
 * shared model, stable trigger, and `data-responsive-focus` keys connect both views. Until the
 * first client render, the markup contains only the button at every width.
 */
@Component({
    selector: 'ui-responsive-overlay',
    imports: [
        NgTemplateOutlet,
        UiPopoverComponent,
        UiPopoverContentComponent,
        UiDrawerComponent,
        UiDrawerContentComponent,
    ],
    host: { style: 'display: contents', 'data-slot': 'responsive-overlay' },
    template: `
        <ng-content select="[uiResponsiveOverlayTrigger]" />
        <ng-template #renderBody>
            @if (mode(); as layout) {
                @if (content(); as body) {
                    <ng-container
                        [ngTemplateOutlet]="body.template"
                        [ngTemplateOutletContext]="{ $implicit: layout }"
                        ngTemplateOutletInjector="outlet"
                    />
                }
            }
        </ng-template>
        @switch (mode()) {
            @case ('popover') {
                <ui-popover
                    [id]="rootId"
                    [open]="panelOpen()"
                    (openChange)="updateOpen('popover', $event)"
                >
                    <ui-popover-content
                        presentation="anchored"
                        [class]="popoverClass()"
                        [aria-label]="panelLabel()"
                        [align]="popoverAlign()"
                        [sideOffset]="popoverSideOffset()"
                        [bodyTemplate]="renderBody"
                        [initialFocus]="transfer()?.selector ?? null"
                    />
                </ui-popover>
            }
            @case ('drawer') {
                <ui-drawer
                    [id]="rootId"
                    [open]="panelOpen()"
                    (openChange)="updateOpen('drawer', $event)"
                >
                    <ui-drawer-content
                        [class]="drawerClass()"
                        [aria-label]="panelLabel()"
                        [panelMaxHeight]="drawerMaxHeight()"
                        [showHandle]="drawerShowHandle()"
                        [showCloseButton]="drawerShowCloseButton()"
                        [bodyTemplate]="renderBody"
                        [initialFocus]="transfer() ? drawerFocus : undefined"
                    />
                </ui-drawer>
            }
        }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiResponsiveOverlayComponent {
    /** Open state of the single panel. Resizing preserves its value. */
    readonly open = model(false);
    /**
     * Measures the viewport by default. Set to `container` to also constrain the presentation
     * to the parent element’s content width. Only open overlays observe their container.
     * Switching sources while open preserves keyed focus until the new layout is ready.
     */
    readonly widthSource = input<'viewport' | 'container'>('viewport');
    /**
     * Minimum available width in CSS pixels for a Popover. Defaults to 768.
     */
    readonly breakpoint = input(768);
    /** Accessible name of the active dialog in either mode. */
    readonly panelLabel = input.required<string>();
    readonly popoverClass = input('');
    readonly popoverAlign = input<UiPopoverAlign>('center');
    readonly popoverSideOffset = input(4);
    readonly drawerClass = input('');
    readonly drawerMaxHeight = input<string | null>(null);
    readonly drawerShowHandle = input<boolean | null>(null);
    readonly drawerShowCloseButton = input(false, { transform: booleanAttribute });

    private readonly document = inject(DOCUMENT);
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly containerWidth = signal<number | null>(null);
    private readonly viewport = inject(UiViewportService);
    private readonly destroyRef = inject(DestroyRef);
    /**
     * Wait for the first container measurement on each opening. Switching an existing viewport
     * panel to container sizing must keep the old view mounted until focus can be captured.
     */
    protected readonly panelOpen = linkedSignal<boolean, boolean>({
        source: this.open,
        computation: (open, previous) =>
            open &&
            (this.widthSource() === 'viewport' ||
                this.containerWidth() !== null ||
                previous?.value === true),
    });
    protected readonly rootId = inject(UiIdGenerator).getId('ui-responsive-overlay-');
    private readonly ready = signal(false);
    private readonly activeMode = signal<UiResponsiveOverlayMode | null>(null);
    readonly mode = this.activeMode.asReadonly();
    readonly panelId = computed(() => (this.mode() === null ? null : `${this.rootId}-content`));
    protected readonly content = contentChild(UiResponsiveOverlayContentDirective);
    private readonly trigger = contentChild(UiResponsiveOverlayTriggerDirective);
    private readonly popover = viewChild(UiPopoverComponent);
    private readonly drawer = viewChild(UiDrawerComponent);
    protected readonly transfer = signal<FocusTransfer | null>(null);
    private releaseFocusListener: (() => void) | null = null;

    /**
     * Resolves the target in the mounted Drawer portal after its initial frames. The panel receives
     * focus if the new view lacks the control or has disabled it.
     */
    protected readonly drawerFocus = (): HTMLElement | null => {
        const panel = this.panel();
        const selector = this.transfer()?.selector;
        const target = selector ? panel?.querySelector<HTMLElement>(selector) : null;
        return target && isUiFocusAvailable(target) ? target : panel;
    };

    /**
     * Synchronizes the mode with available space after hydration. Both presentations use the same
     * button for positioning and focus restoration.
     */
    constructor() {
        afterNextRender(() => this.ready.set(true));
        afterRenderEffect({
            read: (cleanup) => {
                if (this.widthSource() !== 'container' || !this.open()) {
                    this.containerWidth.set(null);
                    return;
                }
                const parent = this.host.parentElement;
                const view = this.document.defaultView;
                if (!parent || !view) {
                    this.containerWidth.set(this.viewport.width());
                    return;
                }
                // Read once before mounting either portal. ResizeObserver also reports the
                // content box, so padding cannot push a narrow parent over the breakpoint.
                const style = view.getComputedStyle(parent);
                const padding =
                    (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
                this.containerWidth.set(Math.max(0, parent.clientWidth - padding));
                if (!view.ResizeObserver) {
                    this.viewport.width();
                    return;
                }
                let observing = true;
                const observer = new view.ResizeObserver(([entry]) => {
                    if (observing && entry) this.containerWidth.set(entry.contentRect.width);
                });
                observer.observe(parent);
                cleanup(() => {
                    observing = false;
                    observer.disconnect();
                });
            },
        });
        effect(() => {
            if (!this.ready()) return;
            const open = this.open();
            const viewport = this.viewport.width();
            const container = this.widthSource() === 'container' ? this.containerWidth() : null;
            if (this.widthSource() === 'container' && container === null) {
                if (!open) untracked(() => this.finishTransfer());
                return;
            }
            const available = Math.min(viewport, container ?? viewport);
            const next = available >= this.breakpoint() ? 'popover' : 'drawer';
            untracked(() => this.synchronizeMode(next, open));
        });
        let previousTrigger: ElementRef<HTMLButtonElement> | undefined;
        effect(() => {
            const trigger = this.trigger()?.element;
            const popover = this.popover();
            const drawer = this.drawer();
            untracked(() => {
                // The old primitive is already destroyed after a view change. Only the live owner
                // should unregister a button replaced by the caller.
                if (previousTrigger && previousTrigger !== trigger) {
                    popover?.unregisterTrigger(previousTrigger);
                    drawer?.unregisterTrigger(previousTrigger.nativeElement);
                }
                if (trigger) {
                    popover?.registerTrigger(trigger);
                    drawer?.registerTrigger(trigger.nativeElement);
                }
                previousTrigger = trigger;
            });
        });
        this.destroyRef.onDestroy(() => this.releaseFocusListener?.());
    }

    /**
     * Synchronizes only the active primitive. Unregistering the previous Popover can synchronously
     * emit a close during a mode change.
     */
    protected updateOpen(source: UiResponsiveOverlayMode, value: boolean | null): void {
        if (this.mode() === source && !this.destroyRef.destroyed) this.open.set(value === true);
    }

    /**
     * Finds this instance's single open panel in the application document.
     */
    private panel(): HTMLElement | null {
        const id = this.panelId();
        return id ? this.document.getElementById(id) : null;
    }

    /**
     * Captures focus before removing the old view. Preserves an unfinished transfer across rapid
     * orientation changes before the target appears.
     */
    private synchronizeMode(next: UiResponsiveOverlayMode, open: boolean): void {
        if (!open) this.finishTransfer();
        if (next === this.mode()) return;
        const snapshot = open
            ? (captureFocus(this.panel(), this.document.activeElement) ?? this.transfer())
            : null;
        this.finishTransfer();
        this.activeMode.set(next);
        if (!snapshot) return;
        this.transfer.set(snapshot);
        /**
         * Restores selection once the primitive has focused the new panel. Reaching a fallback
         * target also completes the one-time transfer.
         */
        const focus = (event: FocusEvent): void => {
            const target = event.target;
            const view = this.document.defaultView;
            if (!view || !(target instanceof view.HTMLElement) || !this.panel()?.contains(target))
                return;
            if (
                snapshot.selection &&
                target.matches(snapshot.selector) &&
                isTextControl(target) &&
                target.selectionStart !== null
            ) {
                target.setSelectionRange(...snapshot.selection);
            }
            this.finishTransfer();
        };
        this.document.addEventListener('focusin', focus);
        this.releaseFocusListener = () => this.document.removeEventListener('focusin', focus);
    }

    /**
     * Removes the temporary transfer handler and clears its target before the next ordinary
     * opening.
     */
    private finishTransfer(): void {
        this.releaseFocusListener?.();
        this.releaseFocusListener = null;
        this.transfer.set(null);
    }
}

import { UiPanelTarget } from '../../core/overlay/adaptive';
import { createUiPanel } from '../../core/overlay/create-panel';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    Renderer2,
    TemplateRef,
    afterRenderEffect,
    computed,
    effect,
    forwardRef,
    inject,
    input,
    signal,
    untracked,
    viewChild,
    type Signal,
} from '@angular/core';
import { UI_ANCHORED_OVERLAY_STYLES } from '../../core/overlay/anchored-overlay';
import { UiPortalContext } from '../../core/overlay/portal-context';
import { cn } from '../../utils/cn';
import { isDomNode } from '../../utils/dom';
import { UI_DROPDOWN_MENU_CONTEXT, UiDropdownMenuComponent } from '../dropdown-menu';
import { handleDropdownMenuKeydown } from '../dropdown-menu/dropdown-menu-keyboard';

/**
 * Retains the active root command during interaction with its child portal. If focus has no new
 * target, recheck once command availability updates.
 */
interface ContextMenuFocus {
    readonly element: HTMLElement;
    readonly blurred: boolean;
    readonly submenu?: HTMLElement;
}

/**
 * Opens the menu at the pointer or current keyboard target. Items, checkboxes, and submenus share
 * the standard Dropdown Menu context. The original trigger retains focus ownership regardless of
 * anchor coordinates.
 */
@Component({
    selector: 'ui-context-menu',
    template: `
        <div #scope class="relative min-w-0">
            <ng-content select="[uiContextMenuTrigger]" />
            <span
                #point
                data-slot="context-menu-point"
                aria-hidden="true"
                style="pointer-events: none; position: absolute; width: 0; height: 0"
            ></span>
        </div>
        <ng-template #panel>
            <div
                [id]="getContentId()"
                [class]="panelClass()"
                role="menu"
                [attr.data-modal-panel]="panelTarget.dialogId() ? '' : null"
                tabindex="-1"
                data-slot="context-menu-content"
                data-ui-dropdown-menu-overlay="true"
                [attr.aria-labelledby]="getTriggerElement() ? getTriggerId() : null"
                [attr.aria-hidden]="isOpen() ? null : 'true'"
                [attr.inert]="isOpen() ? null : ''"
                [attr.data-state]="isOpen() ? 'open' : 'closed'"
                [attr.data-side]="floating.placedSide()"
                [attr.dir]="floating.direction()"
                (focusin)="onPanelFocus($event)"
                (focusout)="onPanelBlur($event)"
                (keydown)="onMenuKeydown($event)"
            >
                <ng-content />
            </div>
        </ng-template>
    `,
    styles: [UI_ANCHORED_OVERLAY_STYLES],
    providers: [UiPanelTarget, { provide: UI_DROPDOWN_MENU_CONTEXT, useExisting: forwardRef(() => UiContextMenuComponent) }],
    host: { 'data-slot': 'context-menu' },
    exportAs: 'uiContextMenu',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiContextMenuComponent extends UiDropdownMenuComponent {
    private readonly renderer = inject(Renderer2);
    private readonly triggerIds = new WeakMap<HTMLElement, Signal<string>>();
    private readonly focusedItem = signal<ContextMenuFocus | null>(null);
    private readonly scope = viewChild.required<ElementRef<HTMLElement>>('scope');
    private readonly point = viewChild.required<ElementRef<HTMLElement>>('point');
    private readonly panelTemplate = viewChild<TemplateRef<unknown>>('panel');
    private readonly pointContext = new UiPortalContext();
    private readonly pointerOrigin = signal<{ x: number; y: number } | null>(null);
    protected readonly floating = createUiPanel(this.panelTarget);

    /**
     * Offset from the invocation point and minimum viewport margin, in CSS pixels.
     */
    readonly sideOffset = input(2);
    readonly collisionPadding = input(8);
    readonly className = input('', { alias: 'class' });

    protected readonly panelClass = computed(() => cn(
        'ui-anchored-overlay ui-dropdown-menu-content z-50 min-w-40 rounded-lg bg-popover p-1 text-popover-foreground',
        'shadow-md ring-1 ring-foreground/10 outline-none',
        this.className(),
    ));

    /**
     * Synchronizes the portal once its template exists. Assign focus once per opening after nested
     * items register. Track focus in child portals until the branch changes or the menu closes. For
     * pointer placement, also observe the original trigger's context until keyboard invocation or
     * dismissal.
     */
    constructor() {
        super();
        afterRenderEffect((onCleanup) => {
            this.restoreItemFocus();
            // Child portal events do not bubble through the root panel. Watch for focus leaving
            // only the branch that received it.
            const submenu = this.focusedItem()?.submenu;
            if (submenu) {
                /**
                 * Applying `inert` can fire `focusout` synchronously during rendering. Keep the
                 * parent menu independent of child template computations.
                 *
                 * @param event Focus leaving the active child portal.
                 */
                const onFocusOut = (event: FocusEvent): void => {
                    untracked(() => this.onPanelBlur(event));
                };
                submenu.addEventListener('focusout', onFocusOut);
                onCleanup(() => submenu.removeEventListener('focusout', onFocusOut));
            }
        });
        effect((onCleanup) => {
            if (!this.isOpen() || !this.pointerOrigin()) return;
            const trigger = this.getTriggerElement();
            if (!trigger) return;
            // The point anchor sits beside the trigger. Transfer the trigger's own direction,
            // language, and tokens to the portal and keep them current as they change.
            this.pointContext.connect(trigger, this.point().nativeElement);
            onCleanup(() => this.pointContext.disconnect());
        });
        effect(() => {
            const template = this.panelTemplate();
            if (!template) return;
            this.pendingFocus();
            const trigger = this.getTriggerElement();
            const anchor = this.pointerOrigin() && trigger ? this.point().nativeElement : trigger;
            this.floating.synchronize({
                task: 'menu',
                label: trigger?.getAttribute('aria-label'),
                dismiss: () => this.closeMenu({ restoreFocus: true }),
                open: this.isOpen(),
                acceptsKeydown: this.isOpen,
                anchor,
                template,
                side: 'bottom',
                align: 'start',
                sideOffset: this.sideOffset(),
                alignOffset: 0,
                collisionPadding: this.collisionPadding(),
                modal: this.modal(),
                onPanelChange: (element) => {
                    this.registerPanel(element, element ? this.consumePendingOpenFocusMode() : 'none');
                },
                onOutside: (event) => {
                    // Firefox and WebKit can deliver the right-button release to the new backdrop.
                    // An `auxclick` completes the handled gesture. A new request will arrive as
                    // `contextmenu`.
                    if (event.type === 'auxclick' && event.button === 2 && this.pointerOrigin()) return;
                    if (isDomNode(event.target) && !this.containsNode(event.target)) {
                        this.closeMenu({ restoreFocus: false });
                    }
                },
                onKeydown: (event) => this.onMenuKeydown(event),
                onDetach: () => this.closeMenu({ restoreFocus: false }),
            });
        });
    }

    /**
     * Associates the ID signal with the native anchor. A weak key lets the browser collect a
     * removed trigger and its binding.
     *
     * @param element Target registered by the shared controller.
     * @param id Directive ID signal, including its fallback.
     */
    override registerTrigger(element: HTMLElement, id?: Signal<string>): void {
        if (id) this.triggerIds.set(element, id);
        super.registerTrigger(element);
    }

    /**
     * Resolves the current region's reactive ID to label the open panel. Preserves existing
     * behavior for manually registered native elements.
     */
    override getTriggerId(): string {
        const trigger = this.getTriggerElement();
        return (trigger && this.triggerIds.get(trigger)?.()) || super.getTriggerId();
    }

    /**
     * Tracks commands without taking focus from editors inside the panel.
     */
    protected onPanelFocus(event: FocusEvent): void {
        const target = event.target;
        const view = this.getPanelElement()?.ownerDocument.defaultView;
        const command = view && target instanceof view.HTMLElement &&
            target.matches('[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]');
        this.focusedItem.set(command ? { element: target, blurred: false } : null);
    }

    /**
     * Retains the submenu trigger as the active command when focus enters a child portal. Moving to
     * a sibling cancels restoration. Browser removal of the focused command can leave
     * `relatedTarget` empty.
     *
     * @param event Focus leaving a parent or submenu command.
     */
    protected onPanelBlur(event: FocusEvent): void {
        if (this.panelTarget.dialogId()) return;
        const focused = this.focusedItem();
        if (!focused || !isDomNode(event.target)) return;
        if (focused.element !== event.target && !focused.submenu?.contains(event.target)) return;

        const target = event.relatedTarget;
        const view = focused.element.ownerDocument.defaultView;
        if (view && target instanceof view.Element) {
            if (focused.submenu?.contains(target)) return;
            const submenu = target.closest<HTMLElement>('[data-ui-dropdown-menu-sub-overlay]');
            if (submenu && this.containsNode(submenu)) {
                this.focusedItem.set({ ...focused, submenu });
                return;
            }
        }
        this.focusedItem.set(target ? null : { ...focused, blurred: true });
    }

    /**
     * If a command disappears or becomes unavailable, move focus from it or its closing submenu to
     * the first enabled item. With no items the container still handles Escape. Search again only
     * when a target is lost, avoiding work on every render.
     */
    private restoreItemFocus(): void {
        if (!this.isOpen()) {
            this.focusedItem.set(null);
            return;
        }
        const focused = this.focusedItem();
        if (!focused) return;
        const item = this.items().find((entry) => entry.element === focused.element);
        if (item && !item.disabled()) {
            // An enabled command lost focus explicitly, independently of removal or disablement.
            if (focused.blurred) this.focusedItem.set(null);
            return;
        }
        const panel = this.getPanelElement();
        this.focusedItem.set(null);
        if (!panel) return;
        const owner = panel.ownerDocument;
        if (
            owner.activeElement === focused.element ||
            owner.activeElement === owner.body ||
            focused.submenu?.contains(owner.activeElement)
        ) {
            untracked(() => this.registerPanel(panel, 'first'));
        }
    }

    /**
     * Positions a zero-sized anchor inside the trigger, accounting for CSS scaling. Measure only on
     * invocation, never during SSR.
     *
     * @param trigger Registered region that will regain focus.
     * @param pointer Viewport coordinates, or `null` for a keyboard request.
     */
    openFrom(trigger: HTMLElement, pointer: MouseEvent | null): void {
        if (this.disabled()) return;
        this.activateTrigger(trigger);
        if (pointer) {
            const scope = this.scope().nativeElement;
            const bounds = scope.getBoundingClientRect();
            const scaleX = bounds.width && scope.offsetWidth ? bounds.width / scope.offsetWidth : 1;
            const scaleY = bounds.height && scope.offsetHeight ? bounds.height / scope.offsetHeight : 1;
            const x = (pointer.clientX - bounds.left) / scaleX;
            const y = (pointer.clientY - bounds.top) / scaleY;
            const point = this.point().nativeElement;
            this.renderer.setStyle(point, 'left', x + 'px');
            this.renderer.setStyle(point, 'top', y + 'px');
            this.pointerOrigin.set({ x, y });
        } else {
            this.pointerOrigin.set(null);
        }
        this.openMenu({ focus: 'first' });
    }

    /**
     * Reserves Escape for the topmost open layer. The menu containing the event target handles
     * other navigation keys. IME confirmation never activates a command.
     *
     * @param event Key event from the portal or the CDK dispatcher.
     */
    protected onMenuKeydown(event: KeyboardEvent): void {
        if (this.panelTarget.dialogId() && event.key === 'Tab') return;
        if (event.isComposing || event.keyCode === 229) return;
        const ownTarget = isDomNode(event.target) && this.floating.getPanel()?.contains(event.target);
        if (this.floating.owns(event) || (event.key !== 'Escape' && ownTarget)) {
            handleDropdownMenuKeydown(this, event, false, this.floating.direction());
        }
    }
}

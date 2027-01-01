import { UiPanelTarget } from '../../core/overlay/adaptive';
import { createUiPanel } from '../../core/overlay/create-panel';
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    inject,
    input,
    signal,
    viewChild,
} from '@angular/core';
import type { AfterViewInit, TemplateRef } from '@angular/core';
import { cn, isDomNode } from '../../utils';
import { UI_ANCHORED_OVERLAY_STYLES } from '../../core/overlay/anchored-overlay';
import { UiDropdownMenuSubComponent } from './dropdown-menu-sub.component';
import { handleDropdownMenuKeydown } from './dropdown-menu-keyboard';
import type { UiDropdownMenuAlign, UiDropdownMenuSide } from './dropdown-menu.types';

/**
 * Renders a submenu panel in a separate portal.
 *
 * Constrain the panel to available viewport space and scroll long menus internally. Text
 * direction, alignment, and animation reflect the side chosen after collision detection.
 */
@Component({
    selector: 'ui-dropdown-menu-sub-content',
    template: `
        <ng-template #contentTemplate>
            <div
                [id]="menu.getContentId()"
                [class]="panelClass()"
                role="menu"
                [attr.data-modal-panel]="target.dialogId() ? '' : null"
                tabindex="-1"
                data-slot="dropdown-menu-sub-content"
                data-ui-dropdown-menu-sub-overlay="true"
                [attr.aria-labelledby]="menu.getTriggerElement()?.id || null"
                [attr.aria-hidden]="menu.isOpen() ? null : 'true'"
                [attr.inert]="menu.isOpen() ? null : ''"
                [attr.data-state]="menu.isOpen() ? 'open' : 'closed'"
                [attr.data-side]="floating.placedSide()"
                [attr.dir]="floating.direction()"
                (keydown)="onKeydown($event)"
            >
                <ng-content />
            </div>
        </ng-template>
    `,
    styles: [UI_ANCHORED_OVERLAY_STYLES],
    host: { 'data-slot': 'dropdown-menu-sub-content-host' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDropdownMenuSubContentComponent implements AfterViewInit {
    protected readonly menu = inject(UiDropdownMenuSubComponent);
    protected readonly target = inject(UiPanelTarget);
    protected readonly floating = createUiPanel(this.target);
    private readonly template = viewChild.required<TemplateRef<unknown>>('contentTemplate');
    private readonly ready = signal(false);

    /**
     * Preferred position. Fallback sides are selected automatically.
     */
    readonly side = input<UiDropdownMenuSide>('inline-end');
    readonly align = input<UiDropdownMenuAlign>('start');
    readonly sideOffset = input(0);
    readonly alignOffset = input(-3);
    readonly collisionPadding = input(8);
    readonly className = input<string>('', { alias: 'class' });

    protected readonly panelClass = computed(() =>
        cn(
            'ui-anchored-overlay ui-dropdown-menu-sub-content z-50 min-w-24 rounded-lg bg-popover p-1 text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none',
            '[--ui-dropdown-menu-transform-origin:var(--transform-origin)]',
            this.className(),
        ),
    );

    /**
     * Updates the portal from signal inputs without recreating content. Apply initial focus
     * after the nested template registers its items.
     */
    constructor() {
        effect(() => {
            if (!this.ready()) {
                return;
            }
            this.menu.pendingFocus();
            this.floating.synchronize({
                task: 'menu',
                nested: true,
                dismiss: () => this.menu.closeMenu({ restoreFocus: true }),
                open: this.menu.isOpen(),
                acceptsKeydown: this.menu.isOpen,
                anchor: this.menu.getTriggerElement(),
                template: this.template(),
                side: this.side(),
                align: this.align(),
                sideOffset: this.sideOffset(),
                alignOffset: this.alignOffset(),
                collisionPadding: this.collisionPadding(),
                onPanelChange: (panel) => {
                    const focus = panel ? this.menu.consumePendingOpenFocusMode() : 'none';
                    this.menu.registerPanel(panel, focus);
                },
                onOutside: (event) => {
                    if (isDomNode(event.target) && !this.menu.containsNode(event.target)) {
                        this.menu.closeMenu({
                            restoreFocus: false,
                            closeParents: !this.menu.getParentMenuContext().containsNode(event.target),
                        });
                    }
                },
                onKeydown: (event) => this.onKeydown(event),
                onDetach: () => this.menu.closeMenu({ restoreFocus: false }),
            });
        });
    }

    /**
     * Allows opening once Angular has created the panel template.
     */
    ngAfterViewInit(): void {
        this.ready.set(true);
    }

    /**
     * Routes keyboard events only to the topmost open layer in this tree.
     */
    protected onKeydown(event: KeyboardEvent): void {
        if (this.target.dialogId() && event.key === 'Tab') return;
        const ownPanelEvent =
            isDomNode(event.target) && this.floating.getPanel()?.contains(event.target) === true;
        if (this.floating.owns(event) || (event.key !== 'Escape' && ownPanelEvent)) {
            handleDropdownMenuKeydown(this.menu, event, true, this.floating.direction());
        }
    }
}

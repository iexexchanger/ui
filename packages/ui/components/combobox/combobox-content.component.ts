import { UiPanelTarget } from '../../core/overlay/adaptive';
import { createUiPanel } from '../../core/overlay/create-panel';
import type { UiPanelPresentation } from '../../core/overlay/adaptive';
import { listDensityClasses } from '../../utils/list-density';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    afterNextRender,
    computed,
    contentChild,
    effect,
    inject,
    input,
    signal,
    viewChild,
} from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { UI_ANCHORED_OVERLAY_STYLES } from '../../core/overlay/anchored-overlay';
import { cn } from '../../utils';
import { UI_COMBOBOX_CONTEXT, UI_COMBOBOX_POPUP } from './combobox.tokens';
import type { UiComboboxAlign, UiComboboxSide } from './combobox.types';
import { UiComboboxInputComponent } from './combobox-input.component';
import { handleComboboxKeydown } from './combobox-keyboard';

/**
 * Displays results in a shared overlay that honors the theme, RTL, and viewport bounds. Keeps the
 * portal mounted during exit. The shared controller cancels timers, observers, and subscriptions on
 * rapid reopening or teardown. In a short search panel, reduce list padding to keep a
 * full result available above the software keyboard.
 */
@Component({
    selector: 'ui-combobox-content',
    imports: [UiComboboxInputComponent],
    providers: [{ provide: UI_COMBOBOX_POPUP, useValue: true }],
    template: `
        <ng-template #contentTemplate>
            <div
                [class]="panelClass()"
                [attr.data-modal-panel]="target.dialogId() ? '' : null"
                data-slot="combobox-content"
                [attr.data-density]="combobox.getDensity?.() ?? 'default'"
                data-ui-combobox-overlay="true"
                tabindex="-1"
                [attr.data-state]="combobox.isOpen() ? 'open' : 'closed'"
                [attr.data-side]="layer.placedSide()"
                [attr.dir]="layer.direction()"
                (keydown)="onKeydown($event)"
                (focusout)="combobox.onFocusOut?.($event)"
            >
                @if (target.dialogId() && !projectedEditor()) {
                    <ui-combobox-input
                        [showTrigger]="false"
                        [aria-label]="panelLabel() ?? combobox.getSearchPlaceholder()"
                    />
                }
                <ng-content />
            </div>
        </ng-template>
    `,
    styles: [
        UI_ANCHORED_OVERLAY_STYLES,
        `
            .ui-anchored-overlay.ui-combobox-content[data-modal-panel] {
                inline-size: 100%;
                min-inline-size: 0;
                border-radius: 0;
                box-shadow: none;
                animation: none;
            }
            @container ui-picker (max-height: 12rem) {
                .ui-combobox-content[data-modal-panel] {
                    --ui-list-padding: 0.125rem;
                }
            }
            :host {
                display: contents;
            }
            .ui-combobox-content.ui-anchored-overlay {
                display: flex;
                flex-direction: column;
                overflow: hidden;
                transform-origin: var(--transform-origin);
            }
            .ui-combobox-content > ui-combobox-input {
                padding: var(--ui-list-padding, 0.375rem);
            }
        `,
    ],
    host: { 'data-slot': 'combobox-portal' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiComboboxContentComponent {
    protected readonly combobox = inject(UI_COMBOBOX_CONTEXT);
    protected readonly target = inject(UiPanelTarget);
    protected readonly layer = createUiPanel(this.target);
    /**
     * Overrides the adaptive profile for this panel. Omit to use the nearest family policy.
     */
    readonly presentation = input<UiPanelPresentation>();
    /**
     * Accessible name for a modal presentation. Defaults to the trigger label.
     */
    readonly panelLabel = input<string>();
    protected readonly projectedEditor = contentChild(UiComboboxInputComponent);
    private readonly template = viewChild.required<TemplateRef<unknown>>('contentTemplate');
    private readonly destroyRef = inject(DestroyRef);
    private readonly ready = signal(false);
    private removeFocusListener: (() => void) | null = null;

    /**
     * Uses the same positioning options as other overlays. A 6 px gap separates the list from the
     * field.
     */
    readonly side = input<UiComboboxSide>('bottom');
    readonly align = input<UiComboboxAlign>('start');
    readonly sideOffset = input(6);
    readonly alignOffset = input(0);
    readonly collisionPadding = input(8);
    readonly className = input('', { alias: 'class' });
    protected readonly panelClass = computed(() =>
        cn(
            'ui-combobox-content ui-anchored-overlay w-full min-w-0 rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10',
            listDensityClasses(this.combobox.getDensity?.() ?? 'default'),
            this.className(),
        ),
    );

    /**
     * Initializes positioning after the first client render. Tracking the anchor signal lets the
     * child input register later.
     */
    constructor() {
        afterNextRender(() => this.ready.set(true));
        effect(() => this.sync());
        this.destroyRef.onDestroy(() => this.setPanel(null));
    }

    /**
     * Updates the shared controller without recreating the panel on every keystroke.
     */
    private sync(): void {
        if (!this.ready()) {
            return;
        }
        this.layer.synchronize({
            task: 'combobox',
            presentation: this.presentation(),
            label: this.panelLabel(),
            search: true,
            selectedCount: this.combobox.isMultiple() ? this.combobox.getSelectedValues().length : undefined,
            dismiss: () => this.combobox.closeCombobox({ restoreFocus: true }),
            open: this.combobox.isOpen(),
            acceptsKeydown: () => this.combobox.isOpen(),
            anchor: this.combobox.getTriggerElement(),
            template: this.template(),
            side: this.side(),
            align: this.align(),
            sideOffset: this.sideOffset(),
            alignOffset: this.alignOffset(),
            collisionPadding: this.collisionPadding(),
            exitDuration: 100,
            onPosition: (anchor, pane) => {
                const viewport = anchor.ownerDocument.documentElement.clientWidth;
                const width = Math.max(
                    0,
                    Math.min(anchor.getBoundingClientRect().width, viewport - this.collisionPadding() * 2),
                );
                pane.style.width = `${width}px`;
            },
            onOpen: (panel) => this.activate(panel),
            onPanelChange: (panel) => this.setPanel(panel),
            onOutside: (event) => {
                if (this.combobox.shouldCloseFromOutsidePointer(event)) {
                    this.combobox.closeCombobox();
                }
            },
            onKeydown: (event) => this.onKeydown(event),
            onDetach: () => this.combobox.closeCombobox(),
        });
    }

    /**
     * Initializes the highlight on open and focuses a separate search field inside the panel when
     * present. Otherwise the external input keeps focus.
     */
    private activate(panel: HTMLElement): void {
        const mode = this.combobox.consumePendingOpenFocusMode();
        if (mode.startsWith('last')) {
            this.combobox.highlightLastItem();
        } else if (mode.startsWith('first')) {
            this.combobox.highlightFirstItem();
        }
        const input = panel.querySelector<HTMLInputElement>('input[role="combobox"]');
        if (input) {
            input.focus({ preventScroll: true });
        } else if (mode === 'panel') {
            panel.focus({ preventScroll: true });
        } else if (this.combobox.virtualScroll?.() && this.combobox.getTriggerElement()?.tagName === 'BUTTON') {
            panel.querySelector<HTMLElement>('[role="listbox"]')?.focus({ preventScroll: true });
        } else if (mode === 'first' || mode === 'last') {
            this.combobox
                .getVisibleItems()
                .find((item) => this.combobox.isItemHighlighted(item.id))
                ?.focus();
        }
    }

    /**
     * Listen for focus leaving only while the panel exists. Check `owns` so focusing nested
     * overlays keeps the parent open.
     */
    private setPanel(panel: HTMLElement | null): void {
        this.removeFocusListener?.();
        this.removeFocusListener = null;
        this.combobox.registerPanel?.(panel);
        if (!panel || this.target.dialogId()) {
            return;
        }
        const listener = (event: FocusEvent): void => {
            if (
                this.layer.owns(event) &&
                event.target instanceof Node &&
                !panel.contains(event.target) &&
                !this.combobox.getTriggerElement()?.contains(event.target)
            ) {
                this.combobox.closeCombobox();
            }
        };
        panel.ownerDocument.addEventListener('focusin', listener);
        this.removeFocusListener = () => panel.ownerDocument.removeEventListener('focusin', listener);
    }

    /**
     * Handles keys only in the topmost overlay and skips events already handled by the input.
     */
    protected onKeydown(event: KeyboardEvent): void {
        if (this.target.dialogId() && event.key === 'Tab') return;
        if (this.layer.owns(event)) {
            handleComboboxKeydown(event, this.combobox);
        }
    }
}

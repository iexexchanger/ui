import { uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    inject,
    input,
    model,
    output,
    ElementRef,
    viewChild,
} from '@angular/core';
import { UI_LAYOUT } from '../../core/behavior/layout';
import type { UiAction } from '../../utils/action';
import { UiIdGenerator } from '../../utils/id-generator';

/**
 * Reveal contextual actions at the logical end of a row. Swiping never executes a command.
 * Keep vertical scrolling native and offer the same commands from a visible button.
 */
@Component({
    selector: 'ui-swipe-actions',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '(pointerdown)': 'start($event)',
        '(pointerup)': 'finish($event)',
        '(pointercancel)': 'cancel()',
        '(keydown.escape)': 'escape($event)',
    },
    template: `
        <div class="row">
            <div><ng-content /></div>
            <button
                #toggle
                type="button"
                [attr.aria-expanded]="open()"
                [attr.aria-controls]="id"
                (click)="open.set(!open())"
            >
                {{ localizedLabel() }}
            </button>
        </div>
        <div [id]="id" class="commands" [hidden]="!open()">
            @for (item of actions(); track item.id) {
                <button
                    type="button"
                    [disabled]="item.disabled ?? false"
                    (click)="invoke(item, toggle)"
                >
                    {{ item.label }}
                </button>
            }
        </div>
    `,
    styles: `
        :host {
            display: block;
            min-width: 0;
            touch-action: pan-y pinch-zoom;
        }
        .row,
        .commands:not([hidden]) {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 0.5rem;
            justify-content: end;
        }
        .row > div {
            min-width: 0;
            flex: 1;
            overflow-wrap: anywhere;
        }
        button {
            padding: 0.5rem 0.75rem;
            border-radius: var(--radius);
            min-height: 44px;
            overflow-wrap: anywhere;
        }
        .commands button {
            background: var(--muted);
        }
    `,
})
export class UiSwipeActionsComponent {
    /** Ordered commands. Only enabled buttons emit an id. */
    readonly actions = input.required<readonly UiAction[]>();
    /** Accessible fallback for keyboard and switch input. */
    readonly label = input('Actions');
    protected readonly localizedLabel = uiLabel(
        this.label, 'ui.swipeActions.label', 'Actions', 'Действия',
    );
    /** Reflects the visibility of this row's actions. */
    readonly open = model(false);
    /** A deliberate button activation, never a swipe. */
    readonly invoked = output<string>();
    protected readonly id = inject(UiIdGenerator).getId('ui-row-actions-');
    private readonly layout = inject(UI_LAYOUT);
    private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('toggle');
    private gesture: PointerEvent | null = null;

    /**
     * Ignore nested editing surfaces and multi-pointer gestures.
     */
    protected start(event: PointerEvent): void {
        this.gesture = null;
        if (
            this.layout.swipeActions === false ||
            !event.isPrimary ||
            event.button !== 0 ||
            event.pointerType === 'mouse'
        )
            return;
        if (
            event.target instanceof Element &&
            event.target.closest('button,input,a,textarea,select,[contenteditable],[role=slider]')
        )
            return;
        this.gesture = event;
    }
    /**
     * Require deliberate horizontal movement and mirror the reveal direction in RTL.
     */
    protected finish(event: PointerEvent): void {
        const start = this.gesture;
        this.cancel();
        if (!start || start.pointerId !== event.pointerId) return;
        const dx = event.clientX - start.clientX;
        if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(event.clientY - start.clientY) * 1.5)
            return;
        const rtl =
            event.currentTarget instanceof Element && event.currentTarget.matches(':dir(rtl)');
        this.open.set(rtl ? dx > 0 : dx < 0);
    }
    /**
     * Let native scrolling terminate a pending swipe.
     */
    protected cancel(): void {
        this.gesture = null;
    }
    /**
     * Close the commands and return focus to their trigger. A projected editor may
     * still be composing text when its input method consumes Escape. Some browsers
     * report only the legacy composition key code on the final keystroke.
     *
     * @param event Escape event forwarded by the host key binding.
     */
    protected escape(event: Event): void {
        if (
            !this.open() ||
            event.defaultPrevented ||
            !(event instanceof KeyboardEvent) ||
            event.isComposing ||
            event.keyCode === 229
        ) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        this.open.set(false);
        this.button().nativeElement.focus();
    }
    /**
     * Release focus before the host potentially removes the row.
     */
    protected invoke(item: UiAction, button: HTMLButtonElement): void {
        if (item.disabled) return;
        this.open.set(false);
        button.focus();
        this.invoked.emit(item.id);
    }
}

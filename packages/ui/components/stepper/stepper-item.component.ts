import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    booleanAttribute,
    computed,
    contentChild,
    effect,
    inject,
    input,
    signal,
    untracked,
} from '@angular/core';
import type { OnDestroy, OnInit } from '@angular/core';

import { cn } from '../../utils';
import { UiStepperDescriptionComponent } from './stepper-description.component';
import { UiStepperTitleComponent } from './stepper-title.component';
import { UiStepperComponent } from './stepper.component';

/**
 * Represents a step in the list. Labels inside or beside the button describe the same trigger,
 * even when added dynamically. The step number and availability are reactive. Each item owns its
 * focus callback so renumbering cannot move focus to another registration.
 *
 * If a button becomes unavailable, focus moves to an allowed tab stop whether the button was
 * disabled explicitly or a neighboring step changed the linear navigation constraints.
 */
@Component({
    selector: 'ui-stepper-item',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                display: flex;
                min-inline-size: 0;
            }

            :host([data-orientation='vertical']:not(:last-of-type)) {
                padding-block-end: var(--ui-stepper-step-gap, 1.5rem);
            }

            :host(:last-of-type) {
                --stepper-connector-display: none;
            }
        `,
    ],
    host: {
        'data-slot': 'stepper-item',
        role: 'listitem',
        '[attr.data-step]': 'step()',
        '[attr.data-state]': 'state()',
        '[attr.data-disabled]': 'unavailable() ? "true" : null',
        '[attr.data-orientation]': 'stepper.orientation()',
        '[class]': 'hostClass()',
    },
    exportAs: 'uiStepperItem',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiStepperItemComponent implements OnInit, OnDestroy {
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private releaseRegistration: (() => void) | null = null;
    private readonly triggerFocus = signal<(() => void) | null>(null);

    /**
     * The root tracks step order and linear navigation constraints.
     */
    protected readonly stepper = inject(UiStepperComponent);

    /**
     * Finds labels in flat markup and within a wrapper. Removing the text also removes its ID from
     * the button's ARIA attributes.
     */
    readonly title = contentChild(UiStepperTitleComponent, { descendants: true });
    readonly description = contentChild(UiStepperDescriptionComponent, { descendants: true });

    /**
     * Step number.
     */
    readonly step = input.required<number>();

    /**
     * Whether the step is complete.
     */
    readonly completed = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Whether the step is disabled.
     */
    readonly disabled = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Shares one reactive calculation across the indicator, separator, and button so a model
     * update needs no separate registry scan for each part.
     */
    readonly state = computed(() => this.stepper.getStepState(this.step()));

    /**
     * Combines explicit disabling with incomplete intermediate steps. The list item's
     * `data-disabled` and the button's `disabled` use the same value.
     */
    readonly unavailable = computed(() => !this.stepper.canActivateStep(this.step()));

    /**
     * Gives horizontal columns equal width regardless of label length. Vertical labels align to
     * the inline start, including in RTL.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'group group/stepper-item relative min-w-0',
            this.stepper.orientation() === 'horizontal'
                ? 'flex flex-1 flex-col items-center gap-2 text-center'
                : 'flex w-full items-start gap-3 text-start',
            this.className(),
        );
    });

    /**
     * Tracks effective availability before the native `disabled` attribute updates. If the button
     * becomes disabled, focus moves to an allowed button without changing the selection. Other
     * fields and nested steppers keep their focus.
     */
    public constructor() {
        effect(() => {
            if (!this.unavailable()) {
                return;
            }
            untracked(() => this.restoreTriggerFocus());
        });
    }

    /**
     * Registers a stable entry after the required input is bound. A getter tracks the current
     * number reactively so swapping numbers needs no new registration.
     */
    public ngOnInit(): void {
        const readStep = this.step;
        this.releaseRegistration = this.stepper.registerItem({
            /**
             * Reads the current number from the existing Angular step component.
             */
            get step(): number {
                return readStep();
            },
            disabled: this.disabled,
            completed: this.completed,
            focus: () => this.triggerFocus()?.(),
            triggerFocus: this.triggerFocus,
        });
    }

    /**
     * Releases the exact registration even if the number changed before removal.
     */
    public ngOnDestroy(): void {
        this.releaseRegistration?.();
        this.triggerFocus.set(null);
    }

    /**
     * Includes the mounted button in keyboard navigation independently of the step number. Cleanup
     * for an old trigger preserves its replacement's callback.
     *
     * @param focus Callback that focuses the trigger button.
     * @returns Cleanup that removes only this callback.
     */
    public registerTriggerFocus(focus: () => void): () => void {
        this.triggerFocus.set(focus);
        return () => {
            if (this.triggerFocus() === focus) {
                this.triggerFocus.set(null);
            }
        };
    }

    /**
     * Moves focus only from this item's own button. Reading the entry point and calling the user's
     * callback must not subscribe the effect to focus changes.
     */
    private restoreTriggerFocus(): void {
        const trigger = this.element.ownerDocument.activeElement?.closest('ui-stepper-trigger');
        if (trigger?.closest('ui-stepper-item') !== this.element) {
            return;
        }
        const tabStop = this.stepper
            .getOrderedItems()
            .find((entry) => this.stepper.getStepTabIndex(entry.step) === 0);
        tabStop?.focus();
    }
}

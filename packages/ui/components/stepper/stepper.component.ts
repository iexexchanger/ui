import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    effect,
    input,
    isSignal,
    linkedSignal,
    model,
    signal,
    type WritableSignal,
} from '@angular/core';

import { uiContentWidth } from '../../core/behavior/layout';
import { cn } from '../../utils';
import type { UiStepperOrientation, UiStepperState } from './stepper.types';

/**
 * Registered step with a stable identity. A reactive getter can supply the number so renumbering
 * preserves focus ownership.
 */
interface UiStepperRegisteredItem {
    /**
     * Step number.
     */
    step: number;

    /**
     * Whether the step is disabled.
     */
    disabled: () => boolean;

    /**
     * Whether the step is complete.
     */
    completed: () => boolean;

    /**
     * Focuses the step trigger.
     */
    focus: () => void;

    /**
     * Tracks the current button when the trigger mounts separately from its step. Manual
     * registrations with a fixed focus callback can omit this signal.
     */
    triggerFocus?: WritableSignal<(() => void) | null>;
}

/**
 * Presents steps as a list with one tab stop. Arrow keys move focus within the list. Enter and
 * Space confirm the selection.
 *
 * Tracks step numbers separately from navigation eligibility. Renumbering updates the order, while
 * a selection change recomputes only availability. Manual registrations can supply ordinary
 * functions in place of signals.
 */
@Component({
    selector: 'ui-stepper',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                display: flex;
                width: 100%;
                min-width: 0;
                --stepper-size: var(--ui-stepper-indicator-size, 2rem);
                --stepper-clearance: var(--ui-stepper-separator-gap, 0.375rem);
            }
        `,
    ],
    exportAs: 'uiStepper',
    host: {
        'data-slot': 'stepper',
        '[attr.data-compact]': 'compact() ? "" : null',
        role: 'list',
        '[attr.data-orientation]': 'orientation()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiStepperComponent {
    /**
     * Initial selection.
     */
    readonly defaultValue = input(1);
    /**
     * Collapse inactive labels when columns are narrower than the requested CSS pixel width.
     * Zero disables the compact layout. Step buttons and accessible names stay available.
     */
    readonly compactBelow = input(92);
    private readonly width = uiContentWidth(
        () => this.compactBelow() > 0 && this.orientation() === 'horizontal',
    );
    /** Controls visual labels without changing the active step or keyboard traversal. */
    readonly compact = computed(
        () =>
            this.orientation() === 'horizontal' &&
            (this.width() ?? Infinity) < this.items().length * this.compactBelow(),
    );

    /**
     * Currently active step.
     */
    readonly value = model<number | null>(null);

    /**
     * Layout direction of the stepper.
     */
    readonly orientation = input<UiStepperOrientation>('horizontal');

    /**
     * Whether navigation is linear.
     */
    readonly linear = input(true, {
        transform: booleanAttribute,
    });

    /**
     * Registry of steps.
     */
    private readonly items = signal<UiStepperRegisteredItem[]>([]);

    /**
     * Reindexes signal-based registrations when steps are added, removed, or renumbered. Reads the
     * number even for a single step. Manual callbacks can return a different value without
     * notification, so their results are read on every access.
     */
    private readonly stepIndex = computed(() => {
        const items = this.items();
        const byNumber = new Map<number, UiStepperRegisteredItem>();
        for (const item of items) {
            if (!isSignal(item.disabled) || !isSignal(item.completed)) {
                return null;
            }
            const number = item.step;
            if (!byNumber.has(number)) {
                byNumber.set(number, item);
            }
        }
        const ordered = [...items].sort((left, right) => left.step - right.step);
        return { byNumber, ordered };
    });

    /**
     * Shares one pass over intermediate steps across all buttons and keyboard navigation. Ordering
     * is independent of the model value.
     */
    private readonly reachableLimit = computed(() => {
        const index = this.stepIndex();
        return index ? this.lastReachableStep(index.ordered) : null;
    });

    /**
     * Resets the tab stop to the active step when available after a model or list change. During
     * arrow-key navigation, the tab stop follows focus so Tab and Shift+Tab leave the list
     * immediately.
     */
    private readonly tabStopStep = linkedSignal<number | null>(() => {
        const items = this.getFocusableItems();
        const active = this.currentStep();
        const tabStop = items.find((item) => item.step === active) ?? items[0];
        return tabStop?.step ?? null;
    });

    /**
     * Whether the default value has been applied.
     */
    private defaultApplied = false;

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Horizontal steps share the width evenly with no gaps between columns. In vertical mode, each
     * step reserves room for its own connector.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            this.orientation() === 'horizontal'
                ? 'flex w-full min-w-0 items-start'
                : 'flex w-full min-w-0 flex-col items-stretch',
            this.className(),
        );
    });

    /**
     * Applies the initial value after input binding. An explicit parent model takes precedence and
     * continues to control the selection.
     */
    public constructor() {
        effect(() => {
            if (this.defaultApplied) {
                return;
            }

            if (this.value() !== null) {
                this.defaultApplied = true;
                return;
            }

            this.value.set(Math.max(1, Math.floor(this.defaultValue())));
            this.defaultApplied = true;
        });
    }

    /**
     * Registers a step by its stable entry identity. When a new item appears, nearby Angular views
     * may still hold their old numbers. A temporary duplicate number must never remove a live
     * registration.
     *
     * @param item Step to register.
     * @returns Cleanup for this exact entry, regardless of its current number.
     */
    public registerItem(item: UiStepperRegisteredItem): () => void {
        this.items.update((current) => (current.includes(item) ? current : [...current, item]));
        return () => {
            this.items.update((current) => current.filter((entry) => entry !== item));
        };
    }

    /**
     * Removes a step from the registry.
     *
     * @param step Number of the step to remove.
     */
    public unregisterItem(step: number): void {
        this.items.update((current) => current.filter((entry) => entry.step !== step));
    }

    /**
     * Registers the trigger's focus callback. Preserves the entry object and its number getter for
     * existing manual registrations.
     *
     * @param step Step number.
     * @param focus Callback that focuses the trigger.
     */
    public registerTriggerFocus(step: number, focus: () => void): void {
        this.setTriggerFocus(step, focus);
    }

    /**
     * Removes the button from keyboard navigation while keeping the step available for
     * programmatic navigation.
     *
     * @param step Step number.
     */
    public unregisterTriggerFocus(step: number): void {
        this.setTriggerFocus(step, null);
    }

    /**
     * Returns a separate array sorted by step number. Reordering the result leaves keyboard
     * navigation and registration order unchanged.
     */
    public getOrderedItems(): UiStepperRegisteredItem[] {
        const index = this.stepIndex();
        return index
            ? [...index.ordered]
            : [...this.items()].sort((left, right) => left.step - right.step);
    }

    /**
     * Returns the requested number while that step is registered. If removed, finds the lowest
     * remaining number without sorting the registry.
     */
    public currentStep(): number {
        const current = this.value() ?? Math.max(1, Math.floor(this.defaultValue()));
        const index = this.stepIndex();
        if (index) {
            return index.byNumber.has(current) ? current : (index.ordered[0]?.step ?? current);
        }
        let firstStep: number | undefined;
        for (const item of this.items()) {
            const step = item.step;
            if (step === current) {
                return current;
            }
            if (firstStep === undefined || step < firstStep) {
                firstStep = step;
            }
        }
        return firstStep ?? current;
    }

    /**
     * Returns the number of registered steps regardless of order.
     */
    public totalSteps(): number {
        return this.items().length;
    }

    /**
     * Whether a previous step exists.
     */
    public hasPrev(): boolean {
        return this.getPrevStep() !== null;
    }

    /**
     * Whether a next step exists.
     */
    public hasNext(): boolean {
        return this.getNextStep() !== null;
    }

    /**
     * Checks whether a step is active.
     *
     * @param step Step number.
     */
    public isActive(step: number): boolean {
        return this.currentStep() === step;
    }

    /**
     * Maintains one tab stop among available steps. When the active step is disabled, the first
     * allowed destination becomes the entry point. A fully disabled stepper adds no tab stops.
     *
     * @param step Step number whose `tabindex` is being calculated.
     * @returns Zero at the entry point and −1 elsewhere.
     */
    public getStepTabIndex(step: number): 0 | -1 {
        return this.tabStopStep() === step ? 0 : -1;
    }

    /**
     * Records the focused button without changing the selected step. Programmatic focus follows
     * the same constraints as arrow-key navigation.
     *
     * @param step Number of the step that received browser focus.
     */
    public onStepFocus(step: number): void {
        if (this.canActivateStep(step)) {
            this.tabStopStep.set(step);
        }
    }

    /**
     * Returns the state of a step.
     *
     * @param step Step number.
     */
    public getStepState(step: number): UiStepperState {
        const current = this.currentStep();
        const item = this.findItem(step);

        if (step === current) {
            return 'active';
        }

        if (step < current || item?.completed()) {
            return 'completed';
        }

        return 'inactive';
    }

    /**
     * Checks the button and all required intermediate steps. Linear mode allows navigation up to
     * and including the first incomplete step.
     *
     * @param step Destination step number.
     */
    public canActivateStep(step: number): boolean {
        const target = this.findItem(step);

        if (!target || target.disabled()) {
            return false;
        }

        if (!this.linear() || step <= this.currentStep() + 1) {
            return true;
        }

        return step <= (this.reachableLimit() ?? this.lastReachableStep(this.getOrderedItems()));
    }

    /**
     * Navigates to a step.
     *
     * @param step Destination step number.
     */
    public goToStep(step: number): void {
        if (!this.canActivateStep(step)) {
            return;
        }

        this.value.set(step);
    }

    /**
     * Advances to the next step.
     */
    public nextStep(): void {
        const next = this.getNextStep();

        if (next !== null) {
            this.goToStep(next);
        }
    }

    /**
     * Returns to the previous step.
     */
    public prevStep(): void {
        const prev = this.getPrevStep();

        if (prev !== null) {
            this.goToStep(prev);
        }
    }

    /**
     * Moves focus between steps.
     *
     * @param currentStep Step that currently has focus.
     * @param direction Direction of travel.
     */
    public focusRelativeStep(
        currentStep: number,
        direction: 'next' | 'prev' | 'first' | 'last',
    ): void {
        const items = this.getFocusableItems();

        if (items.length === 0) {
            return;
        }

        if (direction === 'first') {
            items[0]?.focus();
            return;
        }

        if (direction === 'last') {
            items[items.length - 1]?.focus();
            return;
        }

        const currentIndex = items.findIndex((entry) => entry.step === currentStep);

        if (currentIndex === -1) {
            items[0]?.focus();
            return;
        }

        const nextIndex =
            direction === 'next'
                ? (currentIndex + 1) % items.length
                : (currentIndex - 1 + items.length) % items.length;

        items[nextIndex]?.focus();
    }

    /**
     * Updates manually managed buttons through the same signal keyboard navigation reads. If a
     * registration has a fixed callback, the first replacement creates the signal and refreshes
     * the snapshot for mounted triggers.
     *
     * @param step Registered step number.
     * @param focus New focus callback, or `null` when removing the button.
     */
    private setTriggerFocus(step: number, focus: (() => void) | null): void {
        const item = this.findItem(step);
        if (!item) return;
        if (item.triggerFocus) {
            item.triggerFocus.set(focus);
            return;
        }

        const triggerFocus = signal(focus);
        item.triggerFocus = triggerFocus;
        item.focus = () => triggerFocus()?.();
        this.items.update((items) => [...items]);
    }

    /**
     * Finds the first registration with a given number. This preserves existing behavior when two
     * steps temporarily share a number during a swap.
     *
     * @param step Step number.
     */
    private findItem(step: number): UiStepperRegisteredItem | undefined {
        const index = this.stepIndex();
        return index ? index.byNumber.get(step) : this.items().find((entry) => entry.step === step);
    }

    /**
     * Calculates the inclusive limit for linear navigation. The next number is immediately
     * reachable. Going farther requires completing the intervening steps.
     *
     * @param ordered Steps in ascending numerical order.
     * @returns Number of the first blocking step, or infinity if unrestricted.
     */
    private lastReachableStep(ordered: readonly UiStepperRegisteredItem[]): number {
        if (!this.linear()) {
            return Infinity;
        }
        const current = this.currentStep();
        const barrier = ordered.find(
            (item) => item.step > current && (item.disabled() || !item.completed()),
        );
        return barrier ? Math.max(current + 1, barrier.step) : Infinity;
    }

    /**
     * Builds one snapshot of buttons for a keyboard move or tab order update. The first incomplete
     * step ahead is reachable. Advancing beyond it requires it to be complete and enabled. As in
     * `canActivateStep`, `current + 1` is always reachable when its own button is available.
     *
     * @returns Buttons in step order with the latest registration state applied.
     */
    private getFocusableItems(): UiStepperRegisteredItem[] {
        const ordered = this.getOrderedItems();
        const lastReachable = this.reachableLimit() ?? this.lastReachableStep(ordered);
        return ordered.filter(
            (item) =>
                item.step <= lastReachable && !item.disabled() && item.triggerFocus?.() !== null,
        );
    }

    /**
     * Returns the next available step.
     */
    private getNextStep(): number | null {
        const current = this.currentStep();

        for (const item of this.getOrderedItems()) {
            if (item.step > current && this.canActivateStep(item.step)) {
                return item.step;
            }
        }

        return null;
    }

    /**
     * Returns the previous available step.
     */
    private getPrevStep(): number | null {
        const current = this.currentStep();
        const ordered = this.getOrderedItems().reverse();

        for (const item of ordered) {
            if (item.step < current && !item.disabled()) {
                return item.step;
            }
        }

        return null;
    }
}

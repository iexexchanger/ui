import {computed, Directive, inject, input,} from '@angular/core';
import type {OnChanges, OnDestroy, OnInit} from '@angular/core';

import {cn} from '../../utils';
import {UiFormItemComponent} from './form-item.component';

/**
 * Connects a native `<label>` to a field or composite group and applies iEX UI label styling.
 * Registers a stable ID with `ui-form-item` before the control renders. Inputs use `label[for]` and
 * radio groups use `aria-labelledby`. Changes to the ID or label presence update both registration
 * and ARIA references. Host classes reflect the adapter's current invalid and disabled states.
 */
@Directive({
    selector: 'label[uiFormLabel]',
    host: {
        'data-slot': 'form-label',
        '[attr.id]': 'resolvedId()',
        '[attr.for]': 'formItem.getControlId()',
        '[attr.data-invalid]': 'formItem.shouldShowErrorState() ? "true" : null',
        '[attr.data-disabled]': 'formItem.isDisabled() ? "true" : null',
        '[class]': 'getHostClass()',
    },
})
export class UiFormLabelDirective implements OnInit, OnChanges, OnDestroy {
    /**
     * Parent form item.
     */
    protected readonly formItem = inject(UiFormItemComponent);
    private registeredId: string | null = null;

    /**
     * Label ID used by composite groups for `aria-labelledby`. Falls back to the parent field's
     * stable ID.
     */
    readonly id = input<string | null>(null);

    /**
     * Uses the same ID during SSR and the first browser render.
     */
    protected readonly resolvedId = computed<string>(() => this.id() ?? this.formItem.getFallbackLabelId());

    /**
     * Static classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Registers the label before the child control computes its ARIA attributes.
     */
    ngOnInit(): void {
        this.synchronizeLabelId();
    }

    /**
     * Updates the ARIA association when the caller changes the ID.
     */
    ngOnChanges(): void {
        this.synchronizeLabelId();
    }

    /**
     * Removes the stale reference when a conditional label disappears.
     */
    ngOnDestroy(): void {
        if (this.registeredId !== null) {
            this.formItem.unregisterLabel(this.registeredId);
        }
    }

    /**
     * Keeps a single registration in sync with the current ID and avoids redundant writes.
     */
    private synchronizeLabelId(): void {
        const id = this.resolvedId();
        if (id === this.registeredId) {
            return;
        }
        if (this.registeredId !== null) {
            this.formItem.unregisterLabel(this.registeredId);
        }
        this.formItem.registerLabel(id);
        this.registeredId = id;
    }

    /**
     * Resolves label styling with exactly one color, `text-foreground` or `text-destructive`.
     *
     * @returns Classes for the label.
     */
    protected getHostClass(): string {
        const hasErrorState = this.formItem.shouldShowErrorState();
        const isDisabled = this.formItem.isDisabled();

        return cn(
            'text-sm font-medium leading-none select-none mb-2 block',
            hasErrorState ? 'text-destructive' : 'text-foreground',
            isDisabled && 'cursor-not-allowed opacity-70',
            this.className(),
        );
    }
}

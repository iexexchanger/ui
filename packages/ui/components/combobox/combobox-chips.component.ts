import { inputSizeVariants } from '../input/input.variants';
import type { UiInputSize } from '../input';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input } from '@angular/core';
import type { AfterViewInit, OnDestroy } from '@angular/core';

import { cn } from '../../utils';
import { UI_COMBOBOX_CONTEXT } from './combobox.tokens';

/**
 * Shared frame for selected chips and the multi-select search input. Anchors the panel so its width
 * stays independent of text length and chip wrapping.
 */
@Component({
    selector: 'ui-combobox-chips',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                display: flex;
                width: 100%;
            }
        `,
    ],
    host: {
        'data-slot': 'combobox-chips',
        '[class]': 'hostClass()',
        '(click)': 'onClick()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiComboboxChipsComponent implements AfterViewInit, OnDestroy {
    /**
     * Shared combobox context.
     */
    protected readonly combobox = inject(UI_COMBOBOX_CONTEXT);

    /**
     * DOM container that determines the panel's position and width.
     */
    private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    /**
     * Classes provided by the caller.
     */
    readonly size = input<UiInputSize>('default');
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Sizes the frame, focus indicator, and chips. Use the same `--input` and `--input-background`
     * tokens as single selection. The transparent input lets chips, gaps, and text share one
     * background. Fit chip height to the field's inner height. Reduce vertical padding for XS and
     * SM to leave at least 20 px per line and cap it at 6 px for larger sizes. Fixed 26 px chips
     * with the old padding stretched even XS fields to 40 px.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'flex min-h-[var(--ui-input-control-height)] w-full min-w-0 flex-wrap items-center gap-1.5 rounded-[var(--input-border-radius,var(--field-container-radius,var(--radius-lg)))] border border-input bg-input-background px-[var(--ui-input-padding-x)] py-[var(--ui-chips-padding-y)] transition-colors motion-reduce:transition-none',
            inputSizeVariants(this.size()),
            '[--ui-chips-padding-y:clamp(0px,calc((var(--ui-input-control-height)-22px)/2),6px)]',
            '[--ui-chip-height:min(var(--ui-chip-preferred-height),calc(var(--ui-input-control-height)-2*var(--ui-chips-padding-y)-2px))]',
            this.combobox.getDensity?.() === 'compact'
                ? '[--ui-chip-preferred-height:21px]'
                : this.combobox.getDensity?.() === 'comfortable'
                  ? '[--ui-chip-preferred-height:30px]'
                  : '[--ui-chip-preferred-height:26px]',
            'focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50',
            'has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-3 has-[input[aria-invalid=true]]:ring-destructive/20 dark:has-[input[aria-invalid=true]]:ring-destructive/40',
            this.combobox.isDisabled() && 'cursor-not-allowed opacity-50',
            this.className(),
        );
    });

    /**
     * Registers the frame after view creation so an open panel can measure its full width,
     * including chips.
     */
    public ngAfterViewInit(): void {
        this.combobox.registerTrigger(this.hostElement);
    }

    /**
     * Releases the anchor and its DOM reference on teardown.
     */
    public ngOnDestroy(): void {
        this.combobox.unregisterTrigger(this.hostElement);
    }

    /**
     * Opens the list when the user clicks empty space in the frame. Focuses the input without
     * scrolling the page.
     */
    protected onClick(): void {
        if (this.combobox.isDisabled()) {
            return;
        }

        this.combobox.openCombobox({ focus: 'input' });

        const input = this.hostElement.querySelector<HTMLInputElement>('input');
        if (input) {
            input.focus({ preventScroll: true });
        }
    }
}

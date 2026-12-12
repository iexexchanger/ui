import { NgTemplateOutlet } from '@angular/common';
import type { TemplateRef } from '@angular/core';
import type { UiSelectValueContext } from './select.types';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { cn } from '../../utils';
import { UiSelectComponent } from './select.component';

/**
 * Displays the selected value.
 */
@Component({
    selector: 'ui-select-value',
    imports: [NgTemplateOutlet],
    template: `
        @if (template(); as custom) {
            <ng-container [ngTemplateOutlet]="custom" [ngTemplateOutletContext]="templateContext()" />
        } @else {
            <span class="truncate" [class.text-muted-foreground]="!hasValue()">
                {{ displayText() }}
            </span>
        }
    `,
    styles: [
        `
            :host {
                display: flex;
                min-width: 0;
            }
        `,
    ],
    host: {
        'data-slot': 'select-value',
        '[class]': 'hostClasses()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSelectValueComponent {
    /**
     * Parent Select.
     */
    protected readonly select = inject(UiSelectComponent);

    /**
     * Classes supplied by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Placeholder shown when nothing is selected.
     */
    readonly placeholder = input<string | null>(null);

    /**
     * Maximum number of visible labels in multiple-selection mode.
     */
    readonly maxVisibleLabels = input<number>(2);

    /**
     * A custom Angular template receives the value and labels for formatting or adding icons.
     * Without a template, the component shows the default text and multi-select count.
     */
    readonly template = input<TemplateRef<UiSelectValueContext> | null>(null);
    protected readonly templateContext = computed<UiSelectValueContext>(() => ({
        $implicit: this.select.value(),
        labels: this.select.getSelectedLabels(),
    }));

    /**
     * Host classes.
     */
    protected readonly hostClasses = computed<string>(() => {
        return cn('flex min-w-0 flex-1 items-center gap-1.5 text-start', this.className());
    });

    /**
     * Whether a value is selected.
     */
    protected readonly hasValue = computed<boolean>(() => {
        return this.select.getSelectedLabels().length > 0;
    });

    /**
     * Text or labels to display.
     */
    protected readonly displayText = computed<string>(() => {
        const labels = this.select.getSelectedLabels();

        if (labels.length === 0) {
            return this.placeholder() ?? this.select.getPlaceholder();
        }

        if (!this.select.multiple()) {
            return labels[0] ?? this.select.getPlaceholder();
        }

        const requested = this.maxVisibleLabels();
        const limit = Number.isFinite(requested) ? Math.max(1, Math.floor(requested)) : 2;
        const visible = labels.slice(0, limit);
        const hidden = labels.length - visible.length;

        return hidden > 0 ? `${visible.join(', ')} +${hidden}` : visible.join(', ');
    });
}

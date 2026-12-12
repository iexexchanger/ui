import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { cn, UiIdGenerator } from '../../utils';

/**
 * Step description exposed as a separate hint alongside the button's accessible name. The
 * application-scoped ID remains stable during SSR.
 */
@Component({
    selector: 'ui-stepper-description',
    template: `
        <span [id]="labelId" [class]="textClass()"><ng-content /></span>
    `,
    styles: [
        `
            :host {
                display: contents;
            }
        `,
    ],
    host: { 'data-slot': 'stepper-description' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiStepperDescriptionComponent {
    readonly labelId = inject(UiIdGenerator).getId('ui-stepper-description-');

    /**
     * Custom classes apply to the visible text.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Wraps long words within the available width while keeping the indicator aligned.
     */
    protected readonly textClass = computed(() =>
        cn(
            'block min-w-0 max-w-full [overflow-wrap:anywhere] text-xs leading-5 group-data-[orientation=vertical]/stepper-item:leading-4 text-muted-foreground',
            this.className(),
        ),
    );
}

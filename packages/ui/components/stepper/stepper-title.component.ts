import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { cn, UiIdGenerator } from '../../utils';

/**
 * Provides the native button's accessible name regardless of where the title is projected. The
 * application-scoped ID remains stable during SSR.
 */
@Component({
    selector: 'ui-stepper-title',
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
    host: { 'data-slot': 'stepper-title' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiStepperTitleComponent {
    readonly labelId = inject(UiIdGenerator).getId('ui-stepper-title-');

    /**
     * Custom classes apply to the visible text.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Wraps long words within the available width while keeping the indicator aligned.
     */
    protected readonly textClass = computed(() =>
        cn(
            'block min-w-0 max-w-full [overflow-wrap:anywhere] text-sm font-semibold leading-5 group-data-[orientation=vertical]/stepper-item:leading-4 text-foreground group-data-[state=active]/stepper-item:text-primary',
            this.className(),
        ),
    );
}

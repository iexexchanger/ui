import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { cn } from '../../utils';
import { UiStepperItemComponent } from './stepper-item.component';

/**
 * Shows a number for the current or pending step and a check mark for a completed one. Projected
 * content replaces the default symbol. For icon-only buttons, the step number remains accessible
 * after completion.
 */
@Component({
    selector: 'ui-stepper-indicator',
    template: `
        <span [class]="indicatorClass()" [attr.data-state]="state()">
            <ng-content>
                @if (state() === 'completed') {
                    <svg aria-hidden="true" class="size-4" viewBox="0 0 16 16" fill="none">
                        <path
                            d="m3 8 3.25 3.25L13 4.5"
                            stroke="currentColor"
                            stroke-width="1.8"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                        />
                    </svg>
                    <span class="sr-only">{{ item.step() }}</span>
                } @else {
                    {{ item.step() }}
                }
            </ng-content>
        </span>
    `,
    styles: [
        `
            :host {
                display: contents;
            }
        `,
    ],
    host: { 'data-slot': 'stepper-indicator' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiStepperIndicatorComponent {
    protected readonly item = inject(UiStepperItemComponent);
    protected readonly state = this.item.state;

    /**
     * Custom classes apply directly to the indicator.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * The circle and its connectors share a size. A contrasting outline distinguishes the active
     * number from completed steps without changing the geometry.
     */
    protected readonly indicatorClass = computed(() => {
        const state = this.state();
        return cn(
            'inline-flex size-(--stepper-size) shrink-0 items-center justify-center rounded-full border text-sm leading-none font-semibold tabular-nums transition-colors',
            state === 'active' &&
                'border-primary bg-primary text-primary-foreground ring-4 ring-primary/10',
            state === 'completed' && 'border-primary bg-primary text-primary-foreground',
            state === 'inactive' && 'border-border bg-background text-muted-foreground',
            this.className(),
        );
    });
}

import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { cn } from '../../utils';
import { UiStepperItemComponent } from './stepper-item.component';
import { UiStepperComponent } from './stepper.component';

/**
 * Draws a decorative line from this indicator to the next. Logical spacing mirrors horizontal
 * connectors in RTL. Vertical connectors follow the full height of the step, including wrapped
 * label lines.
 */
@Component({
    selector: 'ui-stepper-separator',
    template: `
        <span [class]="separatorClass()"></span>
    `,
    styles: [
        `
            :host {
                display: contents;
            }
            span {
                --radius-offset: calc(var(--stepper-size) / 2);
                --line-thickness: 2px;
                --line-center: calc(var(--radius-offset) - var(--line-thickness) / 2);
                display: var(--stepper-connector-display, block);
                position: absolute;
                pointer-events: none;
            }
            :host([data-orientation='horizontal']) span {
                inset-block-start: var(--line-center);
                inset-inline-start: calc(50% + var(--radius-offset) + var(--stepper-clearance));
                inset-inline-end: calc(-50% + var(--radius-offset) + var(--stepper-clearance));
                block-size: var(--line-thickness);
            }
            :host([data-orientation='vertical']) span {
                inset-inline-start: var(--line-center);
                inset-block-start: calc(var(--stepper-size) + var(--stepper-clearance));
                inset-block-end: var(--stepper-clearance);
                inline-size: var(--line-thickness);
            }
        `,
    ],
    host: {
        'data-slot': 'stepper-separator',
        'aria-hidden': 'true',
        '[attr.data-orientation]': 'stepper.orientation()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiStepperSeparatorComponent {
    protected readonly stepper = inject(UiStepperComponent);
    private readonly item = inject(UiStepperItemComponent);

    /**
     * Custom classes apply directly to the connector.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Highlights the completed path without resizing connectors as the active step changes.
     */
    protected readonly separatorClass = computed(() =>
        cn(
            'rounded-full transition-colors',
            this.item.state() === 'completed' ? 'bg-primary' : 'bg-border',
            this.className(),
        ),
    );
}

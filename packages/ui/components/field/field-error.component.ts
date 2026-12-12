import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';
import type { UiFieldErrorLike } from './field.types';

/**
 * Shows projected content or unique error messages. Projection stays mounted so dynamic text
 * survives conditional rendering. CSS picks the content and hides an empty container without
 * observers, timers, or extra Angular passes. The alert role already supplies live announcements.
 */
@Component({
    selector: 'ui-field-error',
    template: `
        <span data-slot="field-error-content" class="contents"><ng-content /></span>
        @if (messages().length === 1) {
            <span data-slot="field-error-messages">{{ messages()[0] }}</span>
        } @else if (messages().length > 1) {
            <ul data-slot="field-error-messages" class="ms-4 flex list-disc flex-col gap-1">
                @for (message of messages(); track message) {
                    <li>{{ message }}</li>
                }
            </ul>
        }
    `,
    styles: [`
        /*
         * The :empty selector ignores the comments Angular leaves in empty projections. Projected
         * content takes precedence over the errors array. Hidden messages stay out of both the
         * layout and the accessibility tree.
         */
        :host:not(:has(> [data-slot="field-error-content"]:not(:empty))):not(:has(> [data-slot="field-error-messages"])) {
            display: none;
        }

        :host:has(> [data-slot="field-error-content"]:not(:empty)) > [data-slot="field-error-messages"] {
            display: none;
        }
    `],
    host: {
        'data-slot': 'field-error',
        'role': 'alert',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiFieldErrorComponent {
    /**
     * Accepts strings and objects with a `message` property, including Signal Forms errors. Skips
     * blanks and duplicates.
     */
    readonly errors = input<readonly UiFieldErrorLike[] | null>(null);

    /**
     * Additional message container styles. Empty containers remain hidden and add no spacing.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Normalizes messages in one pass and preserves their order. The computed signal reuses the
     * result until the errors array changes.
     */
    protected readonly messages = computed<readonly string[]>(() => {
        const unique = new Set<string>();
        for (const error of this.errors() ?? []) {
            const message = typeof error === 'string' ? error : error?.message;
            const normalized = message?.trim();
            if (normalized) {
                unique.add(normalized);
            }
        }
        return Array.from(unique);
    });

    /**
     * Uses regular text weight for readable long errors and the current theme's semantic
     * destructive color.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn('block text-sm font-normal text-destructive', this.className());
    });
}

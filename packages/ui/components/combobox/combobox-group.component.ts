import { ChangeDetectionStrategy, Component, computed, contentChild, inject, input } from '@angular/core';

import { UiComboboxLabelComponent } from './combobox-label.component';
import { cn, UiIdGenerator } from '../../utils';
import { UI_COMBOBOX_CONTEXT } from './combobox.tokens';

/**
 * Groups options under a shared label. Filtering out all options hides the group and its heading
 * together.
 */
@Component({
    selector: 'ui-combobox-group',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                display: flex;
                flex-direction: column;
                gap: var(--ui-list-gap, 0.125rem);
            }
        `,
    ],
    exportAs: 'uiComboboxGroup',
    host: {
        'data-slot': 'combobox-group',
        role: 'group',
        '[attr.aria-labelledby]': 'label()?.id ?? null',
        '[style.display]': 'combobox.hasVisibleItemsInGroup(groupId()) ? null : "none"',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiComboboxGroupComponent {
    /**
     * Links the projected label to the group with `aria-labelledby`.
     */
    protected readonly label = contentChild(UiComboboxLabelComponent);

    /**
     * Shared combobox context.
     */
    protected readonly combobox = inject(UI_COMBOBOX_CONTEXT);

    /**
     * Explicit group ID.
     */
    readonly id = input<string | null>(null);

    /**
     * Fallback ID consistent with the Angular CDK generator.
     */
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-combobox-group-');

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Classes applied to the option group.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn('min-w-0 text-foreground', this.className());
    });

    /**
     * Returns the group ID.
     */
    public getGroupId(): string {
        return this.id() ?? this.fallbackId;
    }

    /**
     * Returns the ID used by the template to check group visibility.
     */
    protected groupId(): string {
        return this.getGroupId();
    }
}

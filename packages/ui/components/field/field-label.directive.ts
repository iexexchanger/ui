import { computed, Directive, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Styles a native label or a selectable card. Standard labels retain their `for` and `id`
 * association. A direct Field child adds a border, padding, selection highlight, and keyboard focus
 * ring. No simulated clicks or per-field subscriptions are needed.
 */
@Directive({
    selector: 'label[uiFieldLabel]',
    host: {
        'data-slot': 'field-label',
        '[class]': 'hostClass()',
    },
})
export class UiFieldLabelDirective {
    /**
     * Additional label classes override the defaults. Set the nested Field's padding to adjust card
     * content spacing.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Keeps labels and cards in sync with the native control. Disabled controls, including those
     * inside disabled fieldsets, suppress hover highlights. CSS handles selection and focus without
     * traversing the DOM.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'group/field-label peer/field-label flex w-fit items-center gap-2 text-sm leading-snug font-medium select-none',
            'group-data-[invalid=true]/field:text-destructive group-data-[disabled=true]/field:opacity-50',
            'peer-disabled:cursor-not-allowed peer-disabled:opacity-50',
            'peer-data-[disabled=true]:cursor-not-allowed peer-data-[disabled=true]:opacity-50',
            'has-[:disabled]:cursor-not-allowed',
            'has-data-checked:border-primary/30 has-data-checked:bg-primary/5',
            'dark:has-data-checked:border-primary/20 dark:has-data-checked:bg-primary/10',
            'has-[>[data-slot=field]]:w-full has-[>[data-slot=field]]:flex-col has-[>[data-slot=field]]:rounded-lg has-[>[data-slot=field]]:border',
            'has-[>[data-slot=field]]:not-has-[:disabled,[data-disabled]]:hover:bg-muted/50',
            'has-[>[data-slot=field]]:has-[:focus-visible]:border-ring has-[>[data-slot=field]]:has-[:focus-visible]:ring-3 has-[>[data-slot=field]]:has-[:focus-visible]:ring-ring/50',
            '*:data-[slot=field]:p-2.5',
            this.className(),
        );
    });
}

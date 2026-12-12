import { Directive, computed, input } from '@angular/core';
import { cn } from '../../utils/cn';

/**
 * Replaces the default filename and language with custom header content. Preserves the chosen
 * element's native semantics.
 */
@Directive({
    selector: '[uiCodeBlockHeader]',
    host: {
        'data-slot': 'code-block-header-content',
        '[class]': 'hostClass()',
    },
})
export class UiCodeBlockHeaderDirective {
    /**
     * Applies custom styles after the base header layout.
     */
    readonly className = input('', { alias: 'class' });

    /**
     * Reserves room for controls while allowing long filenames to truncate.
     */
    protected readonly hostClass = computed(() => cn('min-w-0 flex-1 text-sm', this.className()));
}

/**
 * Adds native actions beside the copy button. The block leaves keyboard handling to the links and
 * buttons in this slot.
 */
@Directive({
    selector: '[uiCodeBlockActions]',
    host: {
        'data-slot': 'code-block-actions',
        '[class]': 'hostClass()',
    },
})
export class UiCodeBlockActionsDirective {
    /**
     * Additional classes for custom actions.
     */
    readonly className = input('', { alias: 'class' });

    /**
     * Keeps actions on one line without shrinking the buttons.
     */
    protected readonly hostClass = computed(() =>
        cn('flex shrink-0 items-center gap-1', this.className()),
    );
}

/**
 * Displays a description, warning, or execution result after the code. The application supplies the
 * content. The component never runs it.
 */
@Directive({
    selector: '[uiCodeBlockFooter]',
    host: {
        'data-slot': 'code-block-footer',
        '[class]': 'hostClass()',
    },
})
export class UiCodeBlockFooterDirective {
    /**
     * Additional classes for the footer.
     */
    readonly className = input('', { alias: 'class' });

    /**
     * Separates notes from the source using semantic theme tokens.
     */
    protected readonly hostClass = computed(() =>
        cn(
            'block border-t border-border px-4 py-3 text-sm text-muted-foreground',
            this.className(),
        ),
    );
}

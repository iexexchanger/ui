import { Directive, computed, input } from '@angular/core';

import { cn } from '../../utils';
import { inputVariants } from '../input/input.variants';

/**
 * Styles a native input inside the shared Input Group border.
 *
 * The browser or Angular Forms controls the value, validation, and disabled state. The directive
 * leaves `name`, `type`, `autocomplete`, `aria-*`, and native label associations intact and adds
 * no second `ControlValueAccessor`. A dedicated `data-input-group-control` connects the field to
 * the group even when a form directive overrides `data-slot`.
 */
@Directive({
    selector: 'input[uiInputGroupInput]',
    host: {
        'data-slot': 'input-group-control',
        'data-input-group-control': '',
        '[class]': 'hostClasses()',
    },
})
export class UiInputGroupInputDirective {
    /**
     * Additional utilities on the native input. For example, `text-end` aligns an amount without
     * moving the add-ons.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Uses the group's border and focus ring. On narrow screens, 16 px text prevents mobile Safari
     * from zooming on focus. Desktop text uses 14 px. Reserve enough space for
     * the caret and typed characters before the group moves an add-on to another line.
     * A field in a narrower column can still use the entire available width.
     */
    protected readonly hostClasses = computed<string>(() => {
        return inputVariants({
            inheritSize: true,
            className: cn(
                'h-[var(--ui-input-group-input-height,calc(var(--ui-input-control-height,2.5rem)-2px))] min-w-[min(100%,calc(2rem+var(--ui-input-padding-x,0.75rem)))] flex-1 rounded-none border-0 bg-transparent shadow-none ring-0',
                'focus-visible:ring-0 disabled:opacity-100 disabled:bg-transparent aria-invalid:ring-0 data-[invalid=true]:ring-0 dark:bg-transparent dark:disabled:bg-transparent',
                this.className(),
            ),
        });
    });
}

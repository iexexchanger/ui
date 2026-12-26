import { cn } from '../../utils';
import type { UiButtonGroupOrientation } from './button-group.types';

/**
 * Style options shared by the component and custom group containers.
 */
export interface UiButtonGroupVariantsOptions {
    readonly orientation?: UiButtonGroupOrientation;
    readonly className?: string | null;
}

/**
 * Builds group classes without DOM measurements, listeners, or observers. Local tokens align
 * inputs and Select with 28, 32, and 36 px buttons. In a row with an input or Select, buttons
 * stretch to the tallest control while retaining the padding of their own size.
 *
 * @param options Group orientation and additional classes.
 * @returns Container classes with local sizing tokens.
 */
export function buttonGroupVariants(options: UiButtonGroupVariantsOptions = {}): string {
    return cn(
        'ui-button-group-root flex w-fit min-w-0 max-w-full items-stretch',
        '[--control-height-sm:1.75rem] [--control-height:2rem] [--control-height-lg:2.25rem]',
        'has-[>[data-slot=button-group]]:gap-2',
        '[&>input]:min-w-0 [&>input]:flex-1 [&>[data-slot=input-group]]:min-w-0',
        '[&>input]:rounded-lg [&>[data-slot=input-group]]:rounded-lg',
        // A token sets the default width so explicit w-*, max-w-*, and responsive
        // classes on Select take precedence without increasing specificity.
        '[&>[data-slot=select]]:[--ui-select-width:fit-content]',
        '[&>[data-slot=select-trigger]]:[--ui-select-trigger-width:fit-content]',
        '[&>[data-slot=select]_[data-slot=select-trigger]>button]:rounded-lg [&>[data-slot=select-trigger]>button]:rounded-lg',
        // Compact height applies only to single-line fields. Textareas and
        // separate rows of add-ons can still grow and wrap.
        '[&>[data-slot=input-group]:not(:has(textarea,[data-align=block-start],[data-align=block-end]))]:flex-nowrap',
        '[&>[data-slot=input-group]:not(:has(textarea,[data-align=block-start],[data-align=block-end]))]:[--ui-input-group-padding-y:0px]',
        // The field sets the row height and buttons stretch to match it.
        // The Input or Input Group size determines whether the layout is compact.
        'data-[orientation=horizontal]:has-[>input,>[data-slot=input-group],>[data-slot=select],>[data-slot=select-trigger]]:[&>[data-slot=button]]:h-auto',
        options.orientation === 'vertical' ? 'flex-col' : 'flex-wrap',
        options.className,
    );
}

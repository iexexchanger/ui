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
 * Sets the initial layout using the available width. In a row with an
 * input or Select, buttons stretch to the tallest control while retaining their padding. Single-line
 * input groups share the remaining width with adjacent actions. When there is too little
 * room to type, the group lets the next action move to a separate row.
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
        'data-[orientation=horizontal]:[&>input]:flex-[1_1_3.5rem]',
        '[&>input]:rounded-lg [&>[data-slot=input-group]]:rounded-lg',
        // A token sets the default width so explicit w-*, max-w-*, and responsive
        // classes on Select take precedence without increasing specificity.
        '[&>[data-slot=select]]:[--ui-select-width:fit-content]',
        '[&>[data-slot=select-trigger]]:[--ui-select-trigger-width:fit-content]',
        '[&>[data-slot=select]_[data-slot=select-trigger]>button]:rounded-lg [&>[data-slot=select-trigger]>button]:rounded-lg',
        // Reserve a small typing area before allowing the action to wrap. A full-width
        // flex basis would force the button onto a second line even in a wide container.
        'data-[orientation=horizontal]:[&>[data-slot=input-group]:not(:has(textarea,[data-align=block-start],[data-align=block-end]))]:flex-[1_1_3.5rem]',
        '[&>[data-slot=input-group]:not(:has(textarea,[data-align=block-start],[data-align=block-end]))]:[--ui-input-group-padding-y:0px]',
        // The field sets the row height and buttons stretch to match it.
        // The Input or Input Group size determines whether the layout is compact.
        'data-[orientation=horizontal]:has-[>input,>[data-slot=input-group],>[data-slot=select],>[data-slot=select-trigger]]:[&>[data-slot=button]]:h-auto',
        options.orientation === 'vertical' ? 'flex-col' : 'flex-wrap',
        options.className,
    );
}

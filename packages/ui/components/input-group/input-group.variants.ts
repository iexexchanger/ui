import { buttonVariants } from '../button';
import type { UiButtonVariant } from '../button';
import { cn } from '../../utils';
import type { UiInputGroupAddonAlign, UiInputGroupButtonSize } from './input-group.types';

/**
 * Add-on styling options for the component and custom layouts. Additional classes can override
 * alignment and padding.
 */
export interface UiInputGroupAddonVariantsOptions {
    readonly align?: UiInputGroupAddonAlign;
    readonly className?: string | null;
}

/**
 * Inline button options use the shared Button colors and the compact Input Group size scale.
 */
export interface UiInputGroupButtonVariantsOptions {
    readonly variant?: UiButtonVariant;
    readonly size?: UiInputGroupButtonSize;
    readonly disabled?: boolean;
    readonly className?: string | null;
}

/**
 * Leave at least 4 px between the action and the outer border, increasing the gap with size. Avoid
 * negative margins so add-ons stay within the container without causing scrollbars. This also
 * covers buttons inside menu or tooltip wrappers. Text and icons use the padding for the selected
 * size. Stretch to the height of the current line. A wrapped add-on still needs a full row
 * for its label or button, with enough space on the outside for the focus indicator.
 * Respect the editor's height override so a compact group's add-on cannot shift the
 * center of its input below the center of the border.
 */
const INLINE_ADDON_CLASSES = [
    'max-w-[calc(100%-var(--ui-input-padding-x,0.75rem))]',
    'min-h-[var(--ui-input-group-input-height,calc(var(--ui-input-control-height,2.5rem)-2px))]',
    'self-stretch text-balance wrap-anywhere py-0',
];

const ADDON_ALIGN_CLASSES: Readonly<Record<UiInputGroupAddonAlign, string>> = {
    'inline-start': [
        ...INLINE_ADDON_CLASSES,
        'order-first me-auto',
        'ps-[var(--ui-input-padding-x,0.75rem)]',
        'has-[[data-input-group-button]]:ps-[calc(var(--ui-input-action-gap,0.375rem)-1px)]',
        'has-[[data-input-group-button]:is([data-size=xs],[data-size=icon-xs])]:ps-[max(3px,calc((var(--ui-input-control-height,2.5rem)-1.5rem)/2-1px))]',
        'has-[[data-input-group-button]:is([data-size=sm],[data-size=icon-sm])]:ps-[max(3px,calc((var(--ui-input-control-height,2.5rem)-2rem)/2-1px))]',
        'has-[>kbd,>[data-slot=kbd]]:ps-[0.35rem]',
    ].join(' '),
    'inline-end': [
        ...INLINE_ADDON_CLASSES,
        'order-last ms-auto',
        'pe-[var(--ui-input-padding-x,0.75rem)]',
        'has-[[data-input-group-button]]:pe-[calc(var(--ui-input-action-gap,0.375rem)-1px)]',
        'has-[[data-input-group-button]:is([data-size=xs],[data-size=icon-xs])]:pe-[max(3px,calc((var(--ui-input-control-height,2.5rem)-1.5rem)/2-1px))]',
        'has-[[data-input-group-button]:is([data-size=sm],[data-size=icon-sm])]:pe-[max(3px,calc((var(--ui-input-control-height,2.5rem)-2rem)/2-1px))]',
        'has-[>kbd,>[data-slot=kbd]]:pe-[0.35rem]',
    ].join(' '),
    'block-start':
        'order-first w-full justify-start px-[var(--ui-input-padding-x,0.75rem)] pt-2 [&.border-b]:pb-2',
    'block-end':
        'order-last w-full justify-start px-[var(--ui-input-padding-x,0.75rem)] pb-2 [&.border-t]:pt-2',
};

const BUTTON_SIZE_CLASSES: Readonly<Record<UiInputGroupButtonSize, string>> = {
    default:
        'min-h-[max(var(--ui-input-action-min),var(--ui-input-action-size,1.75rem))] gap-1.5 px-2 [--ui-button-fa-icon-size:var(--ui-input-icon-size,0.75rem)] [&_svg:not([class*=size-])]:size-[var(--ui-input-svg-size,1rem)]!',
    icon: 'size-[var(--ui-input-action-size,1.75rem)] p-0 [--ui-button-fa-icon-size:var(--ui-input-icon-size,0.75rem)] [&_svg:not([class*=size-])]:size-[var(--ui-input-svg-size,1rem)]!',
    xs: 'min-h-[max(var(--ui-input-action-min),1.5rem)] gap-1 rounded-[calc(var(--radius)-3px)] px-1.5 [&_svg:not([class*=size-])]:size-3.5! [--ui-button-fa-icon-size:0.625rem]',
    sm: 'min-h-[max(var(--ui-input-action-min),2rem)]',
    'icon-xs': 'size-6 rounded-[calc(var(--radius)-3px)] p-0 [--ui-button-fa-icon-size:0.625rem]',
    'icon-sm': 'size-8 p-0',
};

/**
 * Styles an add-on without reordering or measuring the DOM.
 *
 * Native SVGs scale from 14 to 24 px with the group. Denser Font Awesome artwork occupies 12 px
 * within the same slot. Explicit `size-*` utilities take precedence.
 *
 * @param options Logical position and custom classes.
 * @returns Add-on classes in override order.
 */
export function inputGroupAddonVariants(options: UiInputGroupAddonVariantsOptions = {}): string {
    return cn(
        'flex h-auto min-w-0 cursor-text items-center justify-center gap-2 py-1.5 text-[length:var(--ui-input-font-size,0.875rem)] font-medium text-muted-foreground select-none',
        'group-data-[disabled=true]/input-group:opacity-50 [&>kbd]:rounded-[calc(var(--radius)-5px)] [&>[data-slot=kbd]>kbd]:rounded-[calc(var(--radius)-5px)]',
        '[&>svg:not([class*=size-])]:size-[var(--ui-input-svg-size,1rem)] [&>svg]:shrink-0',
        '[&>ui-icon_svg:not([class*=size-])]:size-full [&>ui-icon]:inline-flex [&>ui-icon]:size-[var(--ui-input-svg-size,1rem)] [&>ui-icon]:shrink-0 [&>ui-icon]:items-center [&>ui-icon]:justify-center',
        '[&>ui-icon>svg[data-provider=fontawesome]:not([class*=size-])]:size-[var(--ui-input-icon-size,0.75rem)]!',
        ADDON_ALIGN_CLASSES[options.align ?? 'inline-start'],
        options.className,
    );
}

/**
 * Matches the colors, focus treatment, and disabled state of a standard Button.
 *
 * Input Group uses its own `sm` size of 32 px, compared with 28 px for a standalone button. `cn`
 * applies caller classes last. Use a minimum height for text so a translated action can
 * grow to a second line without losing the height imposed by the button density token.
 *
 * @param options Variant, compact size, disabled state, and additional classes.
 * @returns CSS classes for the native button or link.
 */
export function inputGroupButtonVariants(options: UiInputGroupButtonVariantsOptions = {}): string {
    return buttonVariants({
        variant: options.variant ?? 'ghost',
        disabled: options.disabled ?? false,
        className: cn(
            'flex items-center gap-2 text-sm text-balance shadow-none',
            // Keep the standard Button minimum where it fits. In compact fields reserve
            // 4 px at each edge and allow a multi-line label to grow beyond that minimum.
            '[--ui-input-action-min:min(var(--control-height,2rem),calc(var(--ui-input-control-height,2.5rem)-0.5rem))]',
            'min-h-[var(--ui-input-action-min)] leading-[min(1.25rem,calc(var(--ui-input-action-size,1.75rem)-2px))]',
            BUTTON_SIZE_CLASSES[options.size ?? 'default'],
            options.className,
        ),
    });
}

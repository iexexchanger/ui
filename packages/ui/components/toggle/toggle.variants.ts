import { cn } from '../../utils';
import type { UiToggleSize, UiToggleVariant } from './toggle.types';

/**
 * Shared styling contract for standalone Toggle buttons and Toggle Group items. Caller classes
 * take precedence. Group items retain the `pressed` state.
 */
export interface UiToggleVariantsOptions {
    readonly variant?: UiToggleVariant;
    readonly size?: UiToggleSize;
    readonly pressed?: boolean;
    readonly className?: string | null;
}

/**
 * Base layout and accessible states without gradients or text scaling. Transitions apply only
 * to color, borders, and focus and are disabled for reduced motion. Explicit `size-*` classes
 * preserve custom SVG dimensions. Font Awesome uses a smaller optical size because its artwork
 * fills more of the viewBox.
 */
const TOGGLE_BASE_CLASS = cn(
    'group/toggle inline-flex shrink-0 items-center justify-center gap-1 rounded-lg text-sm font-medium whitespace-normal wrap-anywhere max-w-full min-h-min outline-none select-none',
    'transition-[color,background-color,border-color,box-shadow] duration-150 ease-in-out motion-reduce:transition-none',
    'hover:bg-muted hover:text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
    'disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
    'aria-pressed:bg-muted data-[state=on]:bg-muted',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4!',
    '[&_ui-icon]:inline-flex [&_ui-icon]:items-center [&_ui-icon]:justify-center [&_svg]:block',
    '[--ui-toggle-fa-icon-size:0.75rem] [&_ui-icon_svg[data-provider=fontawesome]:not([class*=size-])]:size-(--ui-toggle-fa-icon-size)!',
);

/**
 * The outline variant adds only a border. The background stays transparent when the button is
 * off.
 */
const VARIANT_CLASSES: Readonly<Record<UiToggleVariant, string>> = {
    default: 'bg-transparent',
    outline: 'border border-input bg-transparent hover:bg-muted',
};

/**
 * Height and padding match the compact sizes of other buttons. Logical padding accommodates RTL
 * for icons at `inline-start` and `inline-end`.
 */
const SIZE_CLASSES: Readonly<Record<UiToggleSize, string>> = {
    default: 'h-8 min-w-8 px-2.5 has-data-[icon=inline-end]:pe-2 has-data-[icon=inline-start]:ps-2',
    sm: cn(
        'h-7 min-w-7 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem]',
        'has-data-[icon=inline-end]:pe-1.5 has-data-[icon=inline-start]:ps-1.5',
        '[&_svg:not([class*=size-])]:size-3.5! [--ui-toggle-fa-icon-size:0.75rem]',
    ),
    lg: 'h-9 min-w-9 px-2.5 has-data-[icon=inline-end]:pe-2 has-data-[icon=inline-start]:ps-2 [--ui-toggle-fa-icon-size:0.875rem]',
};

/**
 * Builds button styles with optional `className` overrides. Attributes can also set the pressed
 * state, so the same classes work for native buttons and existing group items.
 */
export function toggleVariants(options: UiToggleVariantsOptions = {}): string {
    return cn(
        TOGGLE_BASE_CLASS,
        VARIANT_CLASSES[options.variant ?? 'default'],
        SIZE_CLASSES[options.size ?? 'default'],
        options.pressed && 'bg-muted',
        options.className,
    );
}

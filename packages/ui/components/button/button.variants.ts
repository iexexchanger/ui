import { cn } from '../../utils/cn';
import type { UiButtonSize, UiButtonVariant } from './button.types';

/**
 * Options shared by the style factory for buttons and links.
 */
export interface UiButtonVariantsOptions {
    readonly variant?: UiButtonVariant;
    readonly size?: UiButtonSize;
    readonly disabled?: boolean;
    readonly className?: string | null;
}

/**
 * Focus and error states use semantic theme colors. Only properties that change animate, and
 * reduced motion disables transitions. Font Awesome artwork fills more of its SVG than Lucide, so
 * it uses a slightly smaller optical size in the same button. Explicit `size-*` utilities on
 * custom SVGs take precedence.
 *
 * Leave `translate` untouched on press. Compound fields and carousels rely on it to center
 * buttons. Overriding it in `active` or `data-active` resets the offset and makes the button jump.
 * Only colors and the focus ring transition.
 */
const BUTTON_BASE_CLASS = [
    'group/button inline-flex shrink-0 items-center justify-center border bg-clip-padding',
    'font-medium whitespace-normal wrap-anywhere max-w-full outline-none select-none',
    'transition-[color,background-color,border-color,box-shadow] duration-150 ease-in-out motion-reduce:transition-none',
    'focus-visible:ring-3',
    'disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50',
    'aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20',
    'dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40',
    '[&_ui-icon]:inline-flex [&_ui-icon]:shrink-0 [&_ui-icon]:items-center [&_ui-icon]:justify-center [&_ui-icon]:leading-none [&_svg]:pointer-events-none [&_svg]:shrink-0',
    '[&_svg[data-provider=fontawesome]:not([class*=size-])]:size-(--ui-button-fa-icon-size)!',
].join(' ');

/**
 * Each conflicting utility belongs to one group. The outline variant has its own border and the
 * destructive variant has its own keyboard focus ring.
 */
const STANDARD_FOCUS = 'focus-visible:border-ring focus-visible:ring-ring/50';
const STANDARD_BORDER = 'border-transparent ' + STANDARD_FOCUS;

/**
 * Variants supply colors only. Geometry and state styles are shared.
 *
 * The default button accepts dedicated colors from the design editor. Existing `primary-button`
 * variables keep buttons independent of other brand elements and fall back to the shared primary
 * tokens. Compute the hover mix on the button using its local background, weight, and mix color. A
 * `color-mix` on `:root` would lock inherited styles to the root brand color. An explicit
 * `primary-button-hover-bg-color` overrides the theme mix.
 *
 * The soft destructive background needs contrasting text. `error-foreground` preserves the red
 * error color across light and dark themes.
 */
const VARIANT_CLASSES: Readonly<Record<UiButtonVariant, string>> = {
    default: [
        STANDARD_BORDER,
        'bg-[var(--primary-button-bg-color,var(--primary))] text-[var(--primary-button-text-color,var(--primary-foreground))]',
        'hover:bg-[var(--primary-button-hover-bg-color,color-mix(in_oklab,var(--primary-button-bg-color,var(--primary))_var(--primary-button-hover-bg-weight),var(--primary-button-hover-mix-color)))]',
    ].join(' '),
    outline: [
        STANDARD_FOCUS,
        'border-border bg-background hover:bg-muted hover:text-foreground',
        'aria-expanded:bg-muted aria-expanded:text-foreground',
        'dark:border-input dark:bg-input/30 dark:hover:bg-input/50',
    ].join(' '),
    secondary: [
        STANDARD_BORDER,
        'bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)]',
        'aria-expanded:bg-secondary aria-expanded:text-secondary-foreground',
    ].join(' '),
    ghost: STANDARD_BORDER + ' hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50',
    destructive: [
        'border-transparent',
        'bg-destructive/10 text-[color:var(--error-foreground)] hover:bg-destructive/20',
        'focus-visible:border-destructive/40 focus-visible:ring-destructive/20',
        'dark:bg-destructive/20 dark:hover:bg-destructive/30 dark:focus-visible:ring-destructive/40',
    ].join(' '),
    link: STANDARD_BORDER + ' text-primary underline-offset-4 hover:underline',
};

/**
 * Square buttons retain the default text size. `icon-sm` sets its own corner radius, and `icon-xs`
 * also shrinks the icon.
 */
const STANDARD_GEOMETRY = 'rounded-lg text-sm [&_svg:not([class*=size-])]:size-4!';
const STANDARD_SIZE = STANDARD_GEOMETRY + ' [--ui-button-fa-icon-size:0.75rem]';

/**
 * Size controls the horizontal padding and the gap between text and icon.
 *
 * The chevron already fills most of its SVG, so `data-icon` leaves the padding symmetric,
 * including in RTL. Square icon buttons center their content without extra padding. The default,
 * small, and large sizes read the existing `--control-height*` tokens so the editor can adjust
 * minimum height. Long labels can wrap within a narrow parent without clipping a second line.
 * Explicit utility classes still take precedence.
 */
const SIZE_CLASSES: Readonly<Record<UiButtonSize, string>> = {
    default: STANDARD_SIZE + ' min-h-[var(--control-height,2rem)] gap-2 px-3',
    xs: [
        'min-h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg',
        '[&_svg:not([class*=size-])]:size-3! [--ui-button-fa-icon-size:0.625rem]',
    ].join(' '),
    sm: [
        'min-h-[var(--control-height-sm,1.75rem)] gap-1.5 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg',
        '[&_svg:not([class*=size-])]:size-3.5! [--ui-button-fa-icon-size:0.75rem]',
    ].join(' '),
    lg: STANDARD_GEOMETRY + ' min-h-[var(--control-height-lg,2.25rem)] gap-2 px-4 [--ui-button-fa-icon-size:0.875rem]',
    icon: STANDARD_SIZE + ' size-[var(--control-height,2rem)]',
    'icon-xs':
        'text-sm size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&_svg:not([class*=size-])]:size-3! [--ui-button-fa-icon-size:0.625rem]',
    'icon-sm':
        'text-sm [&_svg:not([class*=size-])]:size-4! size-[var(--control-height-sm,1.75rem)] rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg [--ui-button-fa-icon-size:0.75rem]',
    'icon-lg': STANDARD_GEOMETRY + ' size-[var(--control-height-lg,2.25rem)] [--ui-button-fa-icon-size:0.875rem]',
};

/**
 * Builds nonconflicting classes for native buttons and links. Import this helper directly to let
 * the bundler omit Tailwind class merging. The caller manages events, button type, and native
 * `disabled` behavior.
 *
 * @param options Color variant, size, and disabled styling.
 * @returns Button styles before caller overrides.
 */
export function nativeButtonClasses(
    options: Omit<UiButtonVariantsOptions, 'className'> = {},
): string {
    const variant = VARIANT_CLASSES[options.variant ?? 'default'];
    const size = SIZE_CLASSES[options.size ?? 'default'];
    const classes = BUTTON_BASE_CLASS + ' ' + variant + ' ' + size;
    return options.disabled ? classes + ' pointer-events-none opacity-50' : classes;
}

/**
 * Styles the component and custom button compositions consistently.
 *
 * Base classes handle focus and state. Lookup tables supply color and size. `cn` merges caller
 * utilities last so local overrides take precedence.
 *
 * @param options Color, size, disabled state, and additional classes.
 * @returns Merged CSS class string.
 */
export function buttonVariants(options: UiButtonVariantsOptions = {}): string {
    const classes = nativeButtonClasses(options);
    return options.className ? cn(classes, options.className) : classes;
}

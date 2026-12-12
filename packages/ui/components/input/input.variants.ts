import { cn } from '../../utils/cn';
import type { UiInputSize } from './input.types';

/**
 * Options for the shared native input style factory. Additional classes apply last to support
 * composition with Input Group.
 */
export interface UiInputVariantsOptions {
    readonly size?: UiInputSize;
    /**
     * Inherits sizing from the parent group while retaining the shared base styles. Intended
     * for fields inside composite controls such as Input Group.
     */
    readonly inheritSize?: boolean;
    readonly className?: string | null;
}

/**
 * Base input sizing and visual states. The field retains control of its own value.
 *
 * `aria-invalid` conveys the error state. Form adapters can still use `data-invalid="true"`.
 * Read-only fields remain focusable and visually distinct from disabled fields. Colors and
 * density follow the compact Button scale.
 *
 * Both themes use `--input` for the border and `--input-background` for the fill. A transparent
 * fill or the border color would bypass the background chosen by the app's palette. Disabled
 * fields use reduced opacity to preserve the palette and dimensions.
 */
const INPUT_BASE_CLASS = [
    'peer h-[var(--ui-input-height,var(--ui-input-control-height,2.5rem))] w-full min-w-0 rounded-[var(--input-border-radius,var(--field-container-radius,var(--radius-lg)))] border border-input bg-input-background px-[var(--ui-input-padding-x,0.75rem)] py-[var(--ui-input-padding-y,0.5rem)] text-base outline-none md:text-[length:var(--ui-input-font-size,0.875rem)]',
    'transition-colors motion-reduce:transition-none',
    'file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground',
    'placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
    'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
    'aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20',
    'data-[invalid=true]:border-destructive data-[invalid=true]:ring-3 data-[invalid=true]:ring-destructive/20',
    'dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40',
    'dark:data-[invalid=true]:border-destructive/50 dark:data-[invalid=true]:ring-destructive/40',
].join(' ');

/**
 * Both names for the standard height use the same variables.
 */
const DEFAULT_INPUT_SIZE = [
    '[--ui-input-control-height:var(--input-container-height,var(--input-control-height,2.5rem))] [--ui-input-padding-x:0.75rem] [--ui-input-padding-y:0.5rem]',
    '[--ui-input-action-size:1.75rem] [--ui-input-action-gap:0.375rem] [--ui-input-icon-size:0.75rem] [--ui-input-svg-size:1rem]',
    '[--ui-input-font-size:0.875rem]',
].join(' ');

/**
 * Size controls both height and padding. Mobile text stays at 16 px at every density to prevent
 * Safari from zooming on focus. An explicit height variable supports composition with Button
 * Group and other controls. Each size uses the `--input-control-height*` scale, which shares
 * density settings with buttons. Only `default` and `md` give priority to the theme builder's
 * legacy `--input-container-height`. An explicit `--ui-input-height` overrides the height
 * locally. Corner radii support both the legacy `--input-border-radius` and the shared
 * `--field-container-radius`, with class overrides still available.
 */
const INPUT_SIZE_CLASSES: Readonly<Record<UiInputSize, string>> = {
    xs: [
        '[--ui-input-control-height:var(--input-control-height-xs,1.75rem)] [--ui-input-padding-x:0.5rem] [--ui-input-padding-y:0px]',
        '[--ui-input-action-size:1.25rem] [--ui-input-action-gap:0.25rem] [--ui-input-icon-size:0.625rem] [--ui-input-svg-size:0.875rem]',
        '[--ui-input-font-size:0.875rem]',
    ].join(' '),
    sm: [
        '[--ui-input-control-height:var(--input-control-height-sm,2rem)] [--ui-input-padding-x:0.625rem] [--ui-input-padding-y:0.25rem]',
        '[--ui-input-action-size:1.5rem] [--ui-input-action-gap:0.25rem] [--ui-input-icon-size:0.625rem] [--ui-input-svg-size:0.875rem]',
        '[--ui-input-font-size:0.875rem]',
    ].join(' '),
    default: DEFAULT_INPUT_SIZE,
    md: DEFAULT_INPUT_SIZE,
    lg: [
        '[--ui-input-control-height:var(--input-control-height-lg,3rem)] [--ui-input-padding-x:1rem] [--ui-input-padding-y:0.75rem]',
        '[--ui-input-action-size:2rem] [--ui-input-action-gap:0.5rem] [--ui-input-icon-size:0.875rem] [--ui-input-svg-size:1.25rem]',
        '[--ui-input-font-size:1rem]',
    ].join(' '),
    xl: [
        '[--ui-input-control-height:var(--input-control-height-xl,3.5rem)] [--ui-input-padding-x:1rem] [--ui-input-padding-y:1rem]',
        '[--ui-input-action-size:2.25rem] [--ui-input-action-gap:0.625rem] [--ui-input-icon-size:1rem] [--ui-input-svg-size:1.5rem]',
        '[--ui-input-font-size:1rem]',
    ].join(' '),
};

/**
 * Shares a single size scale across the input, group, search field, and inline actions.
 *
 * CSS inheritance lets children use the group's tokens without dependency injection, DOM
 * measurements, or separate copies of the size table.
 *
 * @param size Control density. Both `default` and `md` use the theme height or fall back to 40
 *     px.
 * @returns Static utility classes that set CSS variables for the selected size.
 */
export function inputSizeVariants(size: UiInputSize = 'default'): string {
    return INPUT_SIZE_CLASSES[size];
}

/**
 * Returns static classes for a native field at a given size. Importing this function alone does
 * not load the Tailwind class merger. The caller handles accessibility and input events.
 *
 * @param options Field height and whether to inherit sizing from a composite control.
 * @returns Ready-to-use classes without custom overrides.
 */
export function nativeInputClasses(
    options: Omit<UiInputVariantsOptions, 'className'> = {},
): string {
    if (options.inheritSize) {
        return INPUT_BASE_CLASS;
    }
    return INPUT_BASE_CLASS + ' ' + inputSizeVariants(options.size);
}

/**
 * Builds Input styles for the native directive and composite controls.
 *
 * CSS handles focus, disabled, and error states. The factory neither reads the DOM nor installs
 * handlers. `cn` resolves conflicts between utilities and custom classes.
 *
 * @param options Custom classes for the field or composite group.
 * @returns CSS class string ready to apply to an input.
 */
export function inputVariants(options: UiInputVariantsOptions = {}): string {
    const classes = nativeInputClasses(options);
    return options.className ? cn(classes, options.className) : classes;
}

/**
 * Styles the button that opens a composite picker or calendar.
 *
 * `uiButton` provides native behavior and error states. This factory applies Input dimensions
 * and colors in every state, including `aria-expanded`, when an outline Button normally uses a
 * muted background. Sharing the implementation keeps Combobox and Date Picker consistent.
 *
 * @param options Field size and local classes, which take precedence.
 * @returns Input surface classes for use with `uiButton`.
 */
export function inputButtonVariants(
    options: Pick<UiInputVariantsOptions, 'size' | 'className'> = {},
): string {
    return cn(
        inputSizeVariants(options.size),
        'h-[var(--ui-input-control-height)] w-full gap-2 rounded-[var(--input-border-radius,var(--field-container-radius,var(--radius-lg)))] px-[var(--ui-input-padding-x)] font-normal',
        'border-input bg-input-background hover:bg-input-background aria-expanded:bg-input-background',
        'dark:border-input dark:bg-input-background dark:hover:bg-input-background',
        'text-base text-foreground md:text-[length:var(--ui-input-font-size,0.875rem)]',
        '[&_ui-icon>svg[data-provider=fontawesome]]:size-[var(--ui-input-icon-size)]!',
        options.className,
    );
}

/**
 * Size of the progress bar.
 *
 * Controls the track height or width and the font size of the label and value.
 */
export type UiProgressSize =
    | 'xs'
    | 'sm'
    | 'md'
    | 'lg'
    | 'xl';

/**
 * Color tone of the progress bar.
 *
 * `primary`, `accent`, `muted`, and `destructive` use semantic tokens. `success`, `warning`,
 * and `info` use Tailwind colors.
 */
export type UiProgressTone =
    | 'primary'
    | 'accent'
    | 'muted'
    | 'destructive'
    | 'success'
    | 'warning'
    | 'info';

/**
 * Visual style of the progress bar.
 */
export type UiProgressVariant =
    | 'default'
    | 'soft'
    | 'outline';

/**
 * Orientation of the progress bar.
 */
export type UiProgressOrientation =
    | 'horizontal'
    | 'vertical';

/**
 * Corner radius shared by the track and indicator.
 */
export type UiProgressRadius =
    | 'none'
    | 'sm'
    | 'md'
    | 'lg'
    | 'full';

/**
 * Placement of the label and value.
 *
 * `none` hides the label and value. `top` and `bottom` place them above or below the bar.
 * `inside` puts the value inside a horizontal bar.
 */
export type UiProgressLabelPosition =
    | 'none'
    | 'top'
    | 'bottom'
    | 'inside';

/**
 * Current progress state.
 */
export type UiProgressState =
    | 'indeterminate'
    | 'loading'
    | 'complete';

/**
 * Context passed to a custom value formatter.
 */
export type UiProgressValueFormatterContext = {
    value: number | null;
    max: number;
    percent: number;
    bufferPercent: number | null;
    state: UiProgressState;
};

/**
 * Custom callback for formatting the value.
 */
export type UiProgressValueFormatter = (
    context: UiProgressValueFormatterContext,
) => string;

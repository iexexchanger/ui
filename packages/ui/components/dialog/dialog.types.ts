/**
 * Auto keeps wide dialogs centered and adapts compact forms to the available screen.
 */
export type UiDialogPresentation = 'auto' | 'centered' | 'bottom' | 'fullscreen';

/**
 * Panel position within the viewport. `center` centers the modal and `top` aligns it near the top
 * while preserving safe insets.
 */
export type UiDialogPlacement = 'center' | 'top';

/**
 * Dialog scroll mode. The default `viewport` scrolls the entire dialog. In `content` mode only
 * `ui-dialog-scrollable` scrolls inside the panel.
 */
export type UiDialogScrollMode = 'viewport' | 'content';

/**
 * Size presets set the panel's maximum width. Smaller screens still constrain the panel to the
 * available viewport width.
 */
export type UiDialogSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full';

/**
 * Options for a dialog close request.
 */
export interface UiDialogCloseOptions {
    /**
     * Whether to restore focus to the trigger after closing.
     */
    readonly restoreFocus?: boolean;
}

/**
 * Maximum panel width for each size preset.
 */
export const UI_DIALOG_SIZE_MAX_WIDTH = {
    sm: '24rem',
    md: '32rem',
    lg: '42rem',
    xl: '56rem',
    '2xl': '64rem',
    full: '100vw',
} as const satisfies Record<UiDialogSize, string>;

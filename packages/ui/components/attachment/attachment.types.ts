/**
 * The application owns file state and initiates uploads or processing.
 */
export type UiAttachmentState = 'idle' | 'uploading' | 'processing' | 'error' | 'done';

/**
 * Card size determines spacing, media dimensions, and action sizing.
 */
export type UiAttachmentSize = 'default' | 'sm' | 'xs';

/**
 * Places the media beside or above the description.
 */
export type UiAttachmentOrientation = 'horizontal' | 'vertical';

/**
 * Identifies the requested action. `default` leaves handling to the native click.
 */
export type UiAttachmentAction = 'default' | 'remove' | 'retry';

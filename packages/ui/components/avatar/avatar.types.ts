/**
 * Preset avatar sizes in iEX UI.
 */
export type UiAvatarSize = 'default' | 'sm' | 'lg';

/**
 * Mutually exclusive image states. `idle` means no image is present.
 */
export type UiAvatarImageLoadingStatus = 'idle' | 'loading' | 'loaded' | 'error';

/**
 * Referrer policies browsers accept when loading an image.
 */
export type UiAvatarReferrerPolicy =
    | ''
    | 'no-referrer'
    | 'no-referrer-when-downgrade'
    | 'origin'
    | 'origin-when-cross-origin'
    | 'same-origin'
    | 'strict-origin'
    | 'strict-origin-when-cross-origin'
    | 'unsafe-url';

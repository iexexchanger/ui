import { InjectionToken } from '@angular/core';
import type { Signal } from '@angular/core';

import type { UiAvatarImageLoadingStatus } from './avatar.types';

/**
 * Minimal contract between the container and image that avoids circular class imports.
 */
export interface UiAvatarImageState {
    readonly imageLoadingStatus: Signal<UiAvatarImageLoadingStatus>;
}

/**
 * An initials-only avatar can omit the image loader from its bundle.
 */
export const UI_AVATAR_IMAGE_STATE = new InjectionToken<UiAvatarImageState>('UI_AVATAR_IMAGE_STATE');

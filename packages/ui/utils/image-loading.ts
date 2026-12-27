import { InjectionToken, type Signal } from '@angular/core';

/**
 * Optional image loading default. An image reads it once at creation so later network changes
 * never discard a completed request. Standalone Avatar installations keep their eager default.
 */
export const UI_IMAGE_LOADING = new InjectionToken<Signal<'lazy' | 'eager'>>('UI_IMAGE_LOADING');

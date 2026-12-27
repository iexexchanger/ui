import { InjectionToken, type Signal } from '@angular/core';

/**
 * Optional application motion policy. Overlay can consume this decision without installing
 * the behavior package. A true value still respects the document's reduced motion setting.
 */
export const UI_ANIMATIONS = new InjectionToken<Signal<boolean>>('UI_ANIMATIONS');

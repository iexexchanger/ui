import { InjectionToken } from '@angular/core';
import type { Signal } from '@angular/core';

/**
 * Physical insets exclude keyboard height. Measurements are CSS pixels and may be absent
 * until the underlying view is presented. Do not combine a reported keyboard with the same
 * inset from a platform plugin.
 */
export interface UiHostState {
    readonly theme?: 'light' | 'dark';
    readonly visible?: boolean;
    readonly height?: number;
    readonly keyboard?: number;
    readonly insets?: Partial<Record<'top' | 'bottom' | 'left' | 'right', number>>;
}

/**
 * Optional browser-independent contract. The injector owns the instance, its listeners and
 * its navigation stack. Never send user content without an explicit application action.
 */
export interface UiHost {
    readonly state: Signal<UiHostState>;
    readonly listenBack: (handler: () => boolean) => () => void;
    readonly feedback: () => void;
    readonly share: (data: ShareData) => Promise<boolean>;
}

/**
 * No platform is required by core components. A native shell supplies this token explicitly.
 */
export const UI_HOST = new InjectionToken<UiHost>('UI_HOST');

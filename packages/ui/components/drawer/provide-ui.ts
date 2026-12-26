import { inject } from '@angular/core';
import type { Provider, Signal } from '@angular/core';
import { UI_HOST } from '../../core/behavior/host';
import type { UiHost } from '../../core/behavior/host';
import { UI_LAYOUT } from '../../core/behavior/layout';
import type { UiLayoutOptions } from '../../core/behavior/layout';
import { provideUiPreferences } from '../../core/behavior/preferences';
import type { UiPreferences } from '../../core/behavior/preferences';
import { UI_ADAPTIVE_CONTROLS } from '../../core/overlay/adaptive';
import type { UiAdaptiveOptions } from '../../core/overlay/adaptive';
import { provideUiAdaptiveControls } from './adaptive-controls';

/**
 * Configure the adaptive renderer, layout decisions and scoped preferences once.
 * The picker breakpoint is independent from the mobile and desktop shell thresholds.
 */
export interface UiOptions {
    /** Browser-safe factory evaluated per injector. Never instantiate adapters at module scope. */
    readonly host?: () => UiHost;
    readonly adaptive?: UiAdaptiveOptions | false;
    readonly layout?: UiLayoutOptions;
    readonly preferences?: UiPreferences | Signal<UiPreferences>;
}

/**
 * Provides application or route defaults. Pass adaptive false on a route to opt out of
 * inherited picker adaptation. A bare uiPreferences directive applies preferences to its subtree.
 */
export function provideUi(options: UiOptions = {}): Provider[] {
    return [
        ...(options.host ? [{ provide: UI_HOST, useFactory: options.host }] : []),
        options.adaptive === false
            ? { provide: UI_ADAPTIVE_CONTROLS, useValue: null }
            : provideUiAdaptiveControls(options.adaptive),
        {
            provide: UI_LAYOUT,
            useFactory: (): UiLayoutOptions => ({
                tabs: 'auto',
                ...inject(UI_LAYOUT, { optional: true, skipSelf: true }),
                ...options.layout,
            }),
        },
        provideUiPreferences(options.preferences ?? {}),
    ];
}

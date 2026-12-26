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
    /**
     * Create a native host adapter once per injector. Keep browser access inside the factory.
     * @defaultValue Inherited host, if available
     */
    readonly host?: () => UiHost;
    /**
     * Pass provideUiAdaptiveControls options or use false to disable inherited picker adaptation.
     * @defaultValue Enabled
     */
    readonly adaptive?: UiAdaptiveOptions | false;
    /**
     * Override individual provideUiLayout settings for this scope.
     * @defaultValue Inherited layout with automatic tabs at the root
     */
    readonly layout?: UiLayoutOptions;
    /**
     * Pass a value or signal to provideUiPreferences. Apply it with uiPreferences.
     * @defaultValue Inherited preferences
     */
    readonly preferences?: UiPreferences | Signal<UiPreferences>;
}

/**
 * Provides application or route defaults. Pass adaptive false on a route to opt out of
 * inherited picker adaptation. A bare uiPreferences directive applies preferences to its subtree.
 * @example provideUi({ layout: { tabs: 'auto' } })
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

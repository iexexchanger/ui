import { provideUiPerformance } from '../../core/behavior/performance';
import type { UiPerformanceOptions } from '../../core/behavior/performance';
import { provideUiProfile, type UiProfileOptions } from '../../core/behavior/profile';
import { provideUiResources, type UiResourceDefaults } from '../../core/behavior/resource';
import { provideUiErrors, type UiErrorOptions } from '../../core/behavior/errors';
import {
    provideUiShortcuts,
    type UiShortcutMap,
    type UiShortcutOptions,
} from '../../core/behavior/shortcuts';
import { provideUiPersistence, type UiPersistenceOptions } from '../../core/behavior/persistence';
import { provideUiForms, type UiFormOptions } from '../../core/behavior/changes';
import { provideUiLocale, type UiLocaleOptions } from '../../utils/locale';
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
     * Configure optional motion, image preloading and table virtualization in this scope.
     * @defaultValue Inherited performance policy
     */
    readonly performance?: UiPerformanceOptions;
    /**
     * Scope personal UI preferences to an application and account.
     * @defaultValue No persistent settings
     */
    readonly profile?: UiProfileOptions;
    /**
     * Configure idempotent reads. Sharing and caching are opt-in.
     * @defaultValue Inherit read defaults
     */
    readonly resources?: UiResourceDefaults;
    /**
     * Supply trusted messages and a notification destination for failures.
     * @defaultValue Localized inline errors
     */
    readonly errors?: UiErrorOptions;
    /**
     * Choose browser storage for explicitly approved draft fields.
     * @defaultValue Storage disabled
     */
    readonly persistence?: UiPersistenceOptions;
    /**
     * Optional development integration from provideUiDevtools, registered at bootstrap.
     * @defaultValue Disabled
     */
    readonly devtools?: Provider[];
    /**
     * Bind actions to keyboard combinations in uiShortcuts scopes.
     * @defaultValue Inherit the parent keymap
     */
    readonly shortcuts?: UiShortcutMap | UiShortcutOptions | Signal<UiShortcutOptions>;
    /**
     * Choose how forms handle incomplete edits and the first invalid field.
     * @defaultValue Inherited form policy
     */
    readonly forms?: UiFormOptions;
    /**
     * Supply regional defaults or switch languages with a signal.
     * @defaultValue Inherited language and formatting
     */
    readonly locale?: UiLocaleOptions | Signal<UiLocaleOptions>;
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
 * inherited picker adaptation. A bare uiPreferences directive applies preferences and the motion
 * policy to its subtree. Omit performance to retain the inherited rendering defaults.
 * @example provideUi({ layout: { tabs: 'auto' } })
 */
export function provideUi(options: UiOptions = {}): Provider[] {
    return [
        ...(options.performance ? provideUiPerformance(options.performance) : []),
        ...(options.profile ? [provideUiProfile(options.profile)] : []),
        ...(options.resources ? [provideUiResources(options.resources)] : []),
        ...(options.errors ? [provideUiErrors(options.errors)] : []),
        ...(options.persistence ? [provideUiPersistence(options.persistence)] : []),
        ...(options.devtools ?? []),
        ...(options.shortcuts ? [provideUiShortcuts(options.shortcuts)] : []),
        ...(options.forms ? [provideUiForms(options.forms)] : []),
        ...(options.locale ? [provideUiLocale(options.locale)] : []),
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

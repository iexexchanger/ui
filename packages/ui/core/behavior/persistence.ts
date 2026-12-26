import { InjectionToken, inject, type Provider } from '@angular/core';

/**
 * Choose a browser store and schema version. Forms must still opt in with an explicit
 * key, field allowlist and expiration time before reading or writing any draft.
 */
export interface UiPersistenceOptions {
    /**
     * Storage for approved drafts. Use false to disable an inherited setting.
     * @defaultValue false
     */
    readonly storage?: 'local' | 'session' | false;
    /**
     * Integer schema version used to discard incompatible drafts.
     * @defaultValue 1
     */
    readonly version?: number;
}

/**
 * Reading this policy does not access browser storage.
 */
export const UI_PERSISTENCE = new InjectionToken<UiPersistenceOptions>('UI_PERSISTENCE', {
    providedIn: 'root',
    factory: () => ({}),
});

/**
 * Set storage defaults without persisting any data automatically.
 * @example provideUiPersistence({ storage: 'session', version: 1 })
 */
export function provideUiPersistence(options: UiPersistenceOptions): Provider {
    return {
        provide: UI_PERSISTENCE,
        useFactory: (): UiPersistenceOptions => ({
            ...inject(UI_PERSISTENCE, { optional: true, skipSelf: true }),
            ...options,
        }),
    };
}

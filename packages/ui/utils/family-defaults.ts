import { inject, type InjectionToken, type Provider } from '@angular/core';

declare const ngDevMode: boolean | undefined;

let origins: WeakMap<object, ReadonlyMap<string, string>> | undefined;

/**
 * Combines a family provider with its nearest ancestor once per injector. Object spread keeps
 * explicit false, zero and empty strings. The trace stores scope names only for live development
 * injectors, so neither requests nor sibling features retain each other's settings.
 * @param token Family-specific contract. Other families need no registration.
 * @param values Partial defaults for the current injector.
 * @param origin Optional developer-facing name for this scope.
 */
export function provideFamilyDefaults<T extends object>(
    token: InjectionToken<T>,
    values: T,
    origin = 'local provider',
): Provider {
    const local = { ...values };
    return {
        provide: token,
        /**
         * Defer parent resolution until Angular creates the injector. This allows one provider
         * declaration to serve independent applications and server requests.
         */
        useFactory(): T {
            const parent = inject(token, { optional: true, skipSelf: true });
            const merged = Object.freeze({ ...parent, ...local });
            if (typeof ngDevMode === 'undefined' || ngDevMode) {
                origins ??= new WeakMap();
                const sources = new Map(parent ? origins.get(parent) : undefined);
                for (const key of Object.keys(local)) {
                    sources.set(key, origin);
                }
                origins.set(merged, sources);
            }
            return merged;
        },
    };
}

/**
 * Describes the winning value of a single setting during development.
 * @typeParam Value Resolved value after applying an explicit component binding.
 */
export interface UiDefaultInspection<Value> {
    readonly value: Value;
    readonly origin: string;
    readonly reason: 'built-in' | 'provider' | 'input';
}

/**
 * Inspects one setting from the current injection context. Production builds drop the trace
 * branch. Pass a binding only when the host explicitly owns that input.
 * @param token Public token of the family being inspected.
 * @param key Property to inspect.
 * @param fallback Built-in value when there is no provider for the property.
 * @param binding Explicit input value, if present.
 * @returns A developer-only value and origin, or null in optimized builds.
 */
export function inspectUiDefault<T extends object, K extends keyof T & string>(
    token: InjectionToken<T>,
    key: K,
    fallback: NonNullable<T[K]>,
    binding?: NonNullable<T[K]>,
): UiDefaultInspection<NonNullable<T[K]>> | null {
    if (typeof ngDevMode === 'undefined' || ngDevMode) {
        const options = inject(token, { optional: true });
        const inherited = options?.[key];
        if (binding !== undefined) {
            return { value: binding, origin: 'explicit input', reason: 'input' };
        }
        if (options && inherited != null) {
            return {
                value: inherited,
                origin: origins?.get(options)?.get(key) ?? 'provider',
                reason: 'provider',
            };
        }
        return { value: fallback, origin: 'library', reason: 'built-in' };
    }
    return null;
}

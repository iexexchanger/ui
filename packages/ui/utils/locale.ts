import { InjectionToken, computed, inject, isSignal, signal, untracked } from '@angular/core';
import type { Provider, Signal, SimpleChanges } from '@angular/core';

/**
 * Regional preferences for one Angular injector. Message keys match the existing Angular
 * translation IDs. Missing entries fall back to the base language and then the fallback locale.
 */
export interface UiLocaleOptions {
    /**
     * BCP 47 language tag used for labels, calendar text and numeric formatting.
     * @defaultValue Component locale
     */
    readonly locale?: string;
    /**
     * Secondary language for untranslated labels.
     * @defaultValue en
     */
    readonly fallback?: string;
    /**
     * IANA time zone used when a calendar or date picker does not specify one.
     * @defaultValue Component time zone
     */
    readonly timezone?: string;
    /**
     * Default ISO code for currency formatting. Plain numbers remain plain.
     * @defaultValue No default currency
     */
    readonly currency?: string;
    /**
     * First weekday, from Sunday (0) through Saturday (6).
     * @defaultValue Calendar default
     */
    readonly firstDayOfWeek?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
    /**
     * Plain text dictionaries by language tag. Parameters use named braces such as {count}.
     * @defaultValue English and Russian library labels
     */
    readonly messages?: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

/**
 * The empty scope preserves Angular translations and each component's original defaults.
 */
export const UI_LOCALE = new InjectionToken<Signal<UiLocaleOptions>>('UI_LOCALE', {
    providedIn: 'root',
    factory: () => computed(() => ({})),
});

/**
 * Persisted language preferences may be invalid after a migration. Canonicalize once
 * per settings change and let the next valid language handle an unusable tag.
 */
function languageTag(value: string | undefined): string | undefined {
    if (typeof value !== 'string' || !value) return undefined;
    try {
        return Intl.getCanonicalLocales(value)[0];
    } catch {
        return undefined;
    }
}

/**
 * Keep the chosen IANA spelling when supported by the runtime. Invalid time zones
 * would otherwise prevent every date control in this scope from rendering.
 */
function supportedZone(value: string | undefined): string | undefined {
    if (typeof value !== 'string' || !value) return undefined;
    try {
        new Intl.DateTimeFormat('en', { timeZone: value });
        return value;
    } catch {
        return undefined;
    }
}

/**
 * Merge dictionary entries individually so a route can replace one label in a language.
 * No user language is stored outside the owning injector.
 * @example provideUiLocale({ locale: 'ru-RU', timezone: 'Europe/Moscow', firstDayOfWeek: 1 })
 */
export function provideUiLocale(options: UiLocaleOptions | Signal<UiLocaleOptions>): Provider {
    return {
        provide: UI_LOCALE,
        /**
         * Capture the parent once and follow both signals until this scope is destroyed.
         */
        useFactory(): Signal<UiLocaleOptions> {
            const parent = inject(UI_LOCALE, { optional: true, skipSelf: true });
            return computed(() => {
                const base = parent?.();
                const local = isSignal(options) ? options() : options;
                const messages = { ...base?.messages };
                for (const [language, entries] of Object.entries(local.messages ?? {})) {
                    const tag = languageTag(language);
                    if (tag) messages[tag] = { ...messages[tag], ...entries };
                }
                const fallback = languageTag(local.fallback) ?? base?.fallback;
                const locale =
                    local.locale === undefined
                        ? base?.locale
                        : (languageTag(local.locale) ?? fallback ?? base?.locale ?? 'en');
                const currency =
                    typeof local.currency === 'string' && /^[A-Za-z]{3}$/u.test(local.currency)
                        ? local.currency.toUpperCase()
                        : base?.currency;
                const timezone = supportedZone(local.timezone) ?? base?.timezone;
                const firstDayOfWeek = local.firstDayOfWeek ?? base?.firstDayOfWeek;
                return {
                    messages,
                    ...(locale ? { locale } : {}),
                    ...(fallback ? { fallback } : {}),
                    ...(currency ? { currency } : {}),
                    ...(timezone ? { timezone } : {}),
                    ...(firstDayOfWeek !== undefined ? { firstDayOfWeek } : {}),
                };
            });
        },
    };
}

/**
 * Translate a library message without modifying Angular's process-wide translation table.
 * The source is the Angular translation or the English default for new controls.
 */
export type UiText = (
    id: string,
    source: string,
    english: string,
    russian?: string,
    params?: Readonly<Record<string, string | number>>,
) => string;

/**
 * Bind a text resolver during construction. Signal reads happen in the consuming template
 * or computed expression, including when an already-open panel switches languages.
 */
export function injectUiText(): UiText {
    const read = inject(UI_LOCALE);
    return (id, source, english, russian = source, params = {}) => {
        const scope = read();
        if (!scope.locale) return source;
        for (const tag of [scope.locale, scope.fallback ?? 'en']) {
            const base = tag.split('-')[0];
            const custom = scope.messages?.[tag]?.[id] ?? scope.messages?.[base]?.[id];
            const template =
                custom ?? (base === 'en' ? english : base === 'ru' ? russian : undefined);
            if (typeof template === 'string') {
                return template.replace(/\{(\w+)\}/gu, (match: string, key: string) =>
                    Object.hasOwn(params, key) ? String(params[key]) : match,
                );
            }
        }
        return source;
    };
}

/**
 * Read the unbound input once during construction. Application text, including an empty
 * string, wins over the translated default whenever the two differ.
 */
export function uiLabel(
    input: Signal<string>,
    id: string,
    english: string,
    russian?: string,
): Signal<string> {
    const text = injectUiText();
    const original = untracked(input);
    return computed(() => (input() === original ? text(id, original, english, russian) : input()));
}

/**
 * Track authored inputs separately from their values. A local UTC binding or a calendar's
 * original en-US locale must win even if it happens to equal the unbound default.
 */
export class UiRegionBindings {
    private readonly scope = inject(UI_LOCALE);
    private readonly provided = signal<ReadonlySet<string>>(new Set());

    /**
     * Record an input only on its first Angular write, avoiding work on ordinary edits.
     */
    update(changes: SimpleChanges): void {
        const names = ['locale', 'timeZone', 'firstDayOfWeek'].filter(
            (name) => Object.hasOwn(changes, name) && !untracked(this.provided).has(name),
        );
        if (names.length) this.provided.update((previous) => new Set([...previous, ...names]));
    }

    /**
     * Fall back to the component's value if the injector supplies no regional preference.
     */
    resolve<T>(
        name: string,
        input: Signal<T>,
        read: (scope: UiLocaleOptions) => T | undefined,
    ): Signal<T> {
        return computed(() => {
            const value = input();
            if (this.provided().has(name) && value != null) return value;
            return read(this.scope()) ?? value;
        });
    }
}

/**
 * Convert numeric weekday preferences to the calendar's public weekday names.
 */
export function uiWeekday(
    scope: UiLocaleOptions,
): 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | undefined {
    const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
    return scope.firstDayOfWeek === undefined ? undefined : days[scope.firstDayOfWeek];
}

/**
 * Keep standalone message helpers usable outside an injection context.
 */
export const sourceText: UiText = (_id, source) => source;

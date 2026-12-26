import {
    InjectionToken,
    computed,
    inject,
    signal,
    type Provider,
    type Signal,
} from '@angular/core';
import { injectUiText } from '../../utils/locale';

export type UiErrorTarget = 'field' | 'form' | 'list' | 'network' | 'notification' | 'application';

/**
 * Only presentation data crosses the boundary into a component or notification.
 */
export interface UiIssue {
    readonly target: UiErrorTarget;
    readonly message: string;
    readonly path?: string;
}

/**
 * Convert transport errors to trusted messages. The application is responsible for
 * translating known error codes and must never forward a raw server response.
 */
export interface UiErrorOptions {
    /**
     * Map trusted error codes to a safe message. Return null to suppress it.
     * @defaultValue Localized fallback by destination
     */
    readonly map?: (
        error: unknown,
        target: UiErrorTarget,
        path?: string,
    ) => UiIssue | null | undefined;
    /**
     * Send one message to an application notification service. If it throws, the
     * same safe message remains available in the local issue signal.
     * @defaultValue Inline issue
     */
    readonly notify?: (issue: UiIssue) => void;
}

/**
 * A policy per injector, without a global store of application failures.
 */
const UI_ERRORS = new InjectionToken<UiErrorOptions>('UI_ERRORS', {
    providedIn: 'root',
    factory: () => ({}),
});

/**
 * Scope a mapper and notification sink to an application, route or component.
 * @example provideUiErrors({ notify: issue => toast.error(issue.message) })
 */
export function provideUiErrors(options: UiErrorOptions): Provider {
    return {
        provide: UI_ERRORS,
        useFactory: (): UiErrorOptions => ({
            ...inject(UI_ERRORS, { skipSelf: true, optional: true }),
            ...options,
        }),
    };
}

/**
 * A local error boundary for one list, page or form. Field messages accumulate until
 * cleared. Other failures occupy exactly one destination.
 */
export interface UiErrors {
    readonly issue: Signal<UiIssue | null>;
    readonly fields: Signal<Readonly<Record<string, string>>>;
    /**
     * Route a single failure. Abort errors and explicitly suppressed failures stay silent.
     */
    report(reason: unknown, target: UiErrorTarget, path?: string): void;
    /**
     * Start a new attempt without repeating old messages or resetting the draft.
     */
    clear(): void;
}

/**
 * Resolve an error locally. Store only the presentation result so changing the language
 * can update fallback messages without retaining request payloads.
 */
export function injectUiErrors(): UiErrors {
    const options = inject(UI_ERRORS);
    const text = injectUiText();
    const state = signal<UiIssue | null>(null);
    const fields = signal<Readonly<Record<string, UiIssue>>>({});
    let lastNotification: string | undefined;

    /**
     * Missing translations fall back to a short message for the chosen destination.
     */
    function localize(issue: UiIssue): UiIssue {
        if (issue.message) return issue;
        switch (issue.target) {
            case 'field':
                return {
                    ...issue,
                    message: text(
                        'ui.error.field',
                        'Check this value.',
                        'Check this value.',
                        'Проверьте значение.',
                    ),
                };
            case 'form':
                return {
                    ...issue,
                    message: text(
                        'ui.error.form',
                        'Unable to save changes.',
                        'Unable to save changes.',
                        'Не удалось сохранить изменения.',
                    ),
                };
            case 'list':
                return {
                    ...issue,
                    message: text(
                        'ui.error.list',
                        'Unable to load data.',
                        'Unable to load data.',
                        'Не удалось загрузить данные.',
                    ),
                };
            case 'network':
                return {
                    ...issue,
                    message: text(
                        'ui.error.network',
                        'Check your connection.',
                        'Check your connection.',
                        'Проверьте подключение к сети.',
                    ),
                };
            case 'notification':
                return {
                    ...issue,
                    message: text(
                        'ui.error.notification',
                        'The operation failed.',
                        'The operation failed.',
                        'Операция не выполнена.',
                    ),
                };
            case 'application':
                return {
                    ...issue,
                    message: text(
                        'ui.error.application',
                        'Unable to open this page.',
                        'Unable to open this page.',
                        'Не удалось открыть страницу.',
                    ),
                };
        }
    }
    const issue = computed(() => {
        const active = state();
        return active ? localize(active) : null;
    });
    return {
        issue,
        fields: computed(() =>
            Object.fromEntries(
                Object.entries(fields()).map(([key, value]) => [key, localize(value).message]),
            ),
        ),
        /**
         * Only application-mapped text may replace the library fallback.
         */
        report(reason, target, path): void {
            if (
                reason &&
                typeof reason === 'object' &&
                'name' in reason &&
                reason.name === 'AbortError'
            )
                return;
            let mapped: UiIssue | null | undefined;
            try {
                mapped = options.map?.(reason, target, path);
            } catch {
                mapped = undefined;
            }
            if (mapped === null) return;
            const destination = mapped?.target ?? target;
            const field = mapped?.path ?? path;
            const next: UiIssue = {
                target: destination,
                message: mapped?.message ?? '',
                ...(field ? { path: field } : {}),
            };

            if (next.target === 'field' && next.path) {
                const key = next.path;
                fields.update((values) => ({ ...values, [key]: next }));
            } else if (next.target === 'notification' && options.notify) {
                const safe = localize(next);
                if (lastNotification === safe.message) return;
                lastNotification = safe.message;
                try {
                    options.notify(safe);
                } catch {
                    state.set(next);
                }
            } else {
                state.set(next);
            }
        },
        /**
         * Forget the previous attempt, including notification deduplication.
         */
        clear(): void {
            state.set(null);
            fields.set({});
            lastNotification = undefined;
        },
    };
}

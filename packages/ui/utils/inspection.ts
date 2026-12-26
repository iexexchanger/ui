import { ElementRef, InjectionToken, inject, type Signal } from '@angular/core';
import { inspectUiDefault } from './family-defaults';

declare const ngDevMode: boolean | undefined;

/**
 * Only allowlisted presentation settings are registered. Weak keys do not retain detached
 * components, their injectors or a previous server request.
 */
export type UiInspection = WeakMap<Element, () => readonly string[]>;
export const UI_INSPECTION = new InjectionToken<UiInspection>('UI_INSPECTION');

/**
 * Resolve the optional development integration without a runtime dependency on its UI.
 */
export function uiInspection(): UiInspection | null {
    if (typeof ngDevMode !== 'undefined' && !ngDevMode) return null;
    return inject(UI_INSPECTION, { optional: true });
}

/**
 * Store a lazy description of a non-sensitive setting. Read the input only when the
 * developer inspects the element, after Angular has applied its bindings.
 */
export function inspectSetting<T extends object, K extends keyof T & string>(
    token: InjectionToken<T>,
    name: K,
    fallback: NonNullable<T[K]>,
    value: Signal<NonNullable<T[K]>>,
): void {
    const registry = uiInspection();
    if (!registry) return;
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const inherited = inspectUiDefault(token, name, fallback);
    const previous = registry.get(element);
    registry.set(element, () => {
        const current = value();
        const source = inherited?.value === current ? inherited.origin : 'explicit input';
        return [...(previous?.() ?? []), name + ' · ' + String(current) + ' · ' + source];
    });
}

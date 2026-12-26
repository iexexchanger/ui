import { ElementRef, InjectionToken, afterRenderEffect, inject, signal } from '@angular/core';
import type { Provider, Signal } from '@angular/core';

/**
 * Local display and input choices. Dimensions use CSS pixels. An explicit component input
 * takes precedence. Automatic table cards require column metadata unless requested globally.
 */
export interface UiLayoutOptions {
    readonly mobile?: number;
    readonly desktop?: number;
    readonly table?: 'auto' | 'cards' | 'table';
    readonly navigation?: 'auto' | 'side' | 'rail' | 'bottom';
    readonly tabs?: 'auto' | 'select' | 'scroll';
    readonly swipeActions?: boolean;
    readonly touchTargets?: 'auto' | 'comfortable' | 'inherit';
    readonly haptics?: 'auto' | 'off';
    readonly contrast?: 'system' | 'more';
}

/**
 * Layout-only consumers can read this token without installing any overlay component.
 */
export const UI_LAYOUT = new InjectionToken<UiLayoutOptions>('UI_LAYOUT', {
    providedIn: 'root',
    factory: () => ({}),
});

/**
 * Inherit local choices from the parent injector without changing sibling applications.
 */
export function provideUiLayout(options: UiLayoutOptions): Provider {
    return {
        provide: UI_LAYOUT,
        useFactory: (): UiLayoutOptions => ({
            ...inject(UI_LAYOUT, { skipSelf: true, optional: true }),
            ...options,
        }),
    };
}

/**
 * Observe a component's own boundary after hydration. A null width retains the semantic
 * default during SSR and while a hidden tab cannot be measured.
 */
export function uiContentWidth(enabled: () => boolean = () => true): Signal<number | null> {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const width = signal<number | null>(null);
    afterRenderEffect((cleanup) => {
        if (!enabled()) {
            width.set(null);
            return;
        }
        const view = element.ownerDocument.defaultView;
        if (!view) return;
        /**
         * Use the same box for the initial read and subsequent notifications.
         */
        const measure = (): void => width.set(element.clientWidth || null);
        measure();
        if (view.ResizeObserver) {
            const observer = new view.ResizeObserver(measure);
            observer.observe(element);
            cleanup(() => observer.disconnect());
        } else {
            view.addEventListener('resize', measure);
            cleanup(() => view.removeEventListener('resize', measure));
        }
    });
    return width.asReadonly();
}

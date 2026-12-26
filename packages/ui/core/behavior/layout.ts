import { ElementRef, InjectionToken, afterRenderEffect, inject, signal } from '@angular/core';
import type { Provider, Signal } from '@angular/core';

/**
 * Local display and input choices. Dimensions use CSS pixels. An explicit component input
 * takes precedence. Automatic table cards require column metadata unless requested globally.
 */
export interface UiLayoutOptions {
    /**
     * Width in CSS pixels below which the shell uses compact navigation.
     * @defaultValue 640
     */
    readonly mobile?: number;
    /**
     * Width in CSS pixels at which automatic navigation expands to a sidebar.
     * @defaultValue 1024
     */
    readonly desktop?: number;
    /**
     * Choose a table or cards. Automatic cards require column metadata or a summary template.
     * @defaultValue auto
     */
    readonly table?: 'auto' | 'cards' | 'table';
    /**
     * Choose the App Shell navigation pattern independently of picker width.
     * @defaultValue auto
     */
    readonly navigation?: 'auto' | 'side' | 'rail' | 'bottom';
    /**
     * Switch narrow tab lists to a selector or keep a scrollable strip.
     * @defaultValue scroll without provideUi, auto with provideUi
     */
    readonly tabs?: 'auto' | 'select' | 'scroll';
    /**
     * Allow supported rows to reveal actions by swiping.
     * @defaultValue true
     */
    readonly swipeActions?: boolean;
    /**
     * Request comfortable targets through the preference scope.
     * @defaultValue auto
     */
    readonly touchTargets?: 'auto' | 'comfortable' | 'inherit';
    /**
     * Allow feedback through a connected host that supports it.
     * @defaultValue auto
     */
    readonly haptics?: 'auto' | 'off';
    /**
     * Request extra contrast within the preference scope.
     * @defaultValue system
     */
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
 * @example provideUiLayout({ table: 'table', swipeActions: false })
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

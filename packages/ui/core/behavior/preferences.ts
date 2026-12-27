import { UI_LOCALE } from '../../utils/locale';
import { UI_ANIMATIONS } from '../overlay/animation';
import { UI_LAYOUT } from './layout';
import {
    Directive,
    HostAttributeToken,
    InjectionToken,
    computed,
    inject,
    input,
    isSignal,
    type Provider,
    type Signal,
} from '@angular/core';

/**
 * Live preferences for one application or subtree. Omitted attributes inherit the DOM context.
 * The language preference affects DOM semantics. Use provideUiLocale to switch library messages.
 */
export interface UiPreferences {
    /**
     * Set spacing for controls that follow the local density.
     * @defaultValue Inherited
     */
    readonly density?: 'default' | 'compact' | 'comfortable';
    /**
     * Set the lang attribute independently of regional formatting.
     * @defaultValue Inherited
     */
    readonly language?: string;
    /**
     * Set the reading direction for descendants and their panels.
     * @defaultValue Inherited
     */
    readonly direction?: 'ltr' | 'rtl';
    /**
     * Reduce motion locally or follow the system preference.
     * @defaultValue Inherited
     */
    readonly motion?: 'system' | 'reduced';
    /**
     * Select a task context for the subtree, including its active overlays.
     * @defaultValue Inherited
     */
    readonly task?: 'operator' | 'account' | 'touch';
}

/**
 * Read the resolved preferences without taking ownership of the host application's writable state.
 */
export const UI_PREFERENCES = new InjectionToken<Signal<UiPreferences>>('UI_PREFERENCES', {
    providedIn: 'root',
    factory: (): Signal<UiPreferences> => computed(() => ({})),
});

/**
 * Computes a preference scope from its nearest provider and the local signal. No browser storage
 * or mutable global state participates in the initial server render.
 */
function inheritPreferences(read: () => UiPreferences | ''): Signal<UiPreferences> {
    const parent = inject(UI_PREFERENCES, { optional: true, skipSelf: true });
    return computed(() => {
        const local = read();
        return { ...parent?.(), ...(local || {}) };
    });
}

/**
 * Sets preferences for an application or a route. A signal input supports switching preferences
 * without replacing the injector. Use uiPreferences on a container to reflect the result in CSS.
 * @example provideUiPreferences({ density: 'compact', motion: 'reduced' })
 */
export function provideUiPreferences(preferences: UiPreferences | Signal<UiPreferences>): Provider {
    return {
        provide: UI_PREFERENCES,
        useFactory: (): Signal<UiPreferences> =>
            inheritPreferences(() => (isSignal(preferences) ? preferences() : preferences)),
    };
}

/**
 * Reflects a preference scope through native attributes. Descendants and active overlay panels
 * follow the same scope. Leave the attribute bare to consume an application or route provider.
 * A reduced performance policy also disables motion for theme transitions.
 */
@Directive({
    selector: '[uiPreferences]',
    providers: [
        {
            provide: UI_PREFERENCES,
            useFactory: (): Signal<UiPreferences> => inject(UiPreferencesDirective).preferences,
        },
    ],
    host: {
        '[attr.data-ui-contrast]': 'layout.contrast ?? null',
        '[attr.data-ui-density]': 'preferences().density ?? authored.density',
        '[attr.data-ui-task]': 'preferences().task ?? authored.task ?? touchTask',
        '[attr.data-ui-motion]': 'motion()',
        '[attr.dir]': 'preferences().direction ?? authored.direction ?? direction()',
        '[attr.lang]': 'preferences().language ?? authored.language ?? language()',
    },
})
export class UiPreferencesDirective {
    private readonly region = inject(UI_LOCALE);
    private readonly animations = inject(UI_ANIMATIONS, { optional: true });
    protected readonly motion = computed(() => {
        if (this.animations?.() === false) return 'reduced';
        return this.preferences().motion ?? this.authored.motion;
    });
    protected readonly language = computed(() => this.region().locale ?? null);
    protected readonly direction = computed(() => {
        const language = this.language();
        if (!language) return null;
        const script = new Intl.Locale(language).maximize().script ?? '';
        return /^(Arab|Hebr|Thaa|Nkoo|Adlm|Syrc|Rohg)$/u.test(script) ? 'rtl' : 'ltr';
    });
    protected readonly layout = inject(UI_LAYOUT);
    protected readonly touchTask = this.layout.touchTargets === 'comfortable' ? 'touch' : null;
    /**
     * Read static template attributes through Angular so SSR and hydration agree. Clearing
     * the last override restores authored values such as dir="auto" or an empty lang.
     */
    protected readonly authored = {
        density: inject(new HostAttributeToken('data-ui-density'), { optional: true }),
        task: inject(new HostAttributeToken('data-ui-task'), { optional: true }),
        motion: inject(new HostAttributeToken('data-ui-motion'), { optional: true }),
        direction: inject(new HostAttributeToken('dir'), { optional: true }),
        language: inject(new HostAttributeToken('lang'), { optional: true }),
    };

    /**
     * Overrides only supplied preferences. Passing an empty object restores inherited values.
     */
    readonly uiPreferences = input<UiPreferences | ''>('');
    readonly preferences = inheritPreferences(this.uiPreferences);
}

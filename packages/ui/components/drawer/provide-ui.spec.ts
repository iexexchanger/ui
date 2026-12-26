import { createEnvironmentInjector, EnvironmentInjector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UI_LAYOUT } from '@ui/core/behavior';
import type { UiHost } from '@ui/core/behavior';
import { UI_ADAPTIVE_CONTROLS } from '@ui/core/overlay/adaptive';
import { provideUi } from '@ui/components/drawer';

/**
 * Supply separate navigation owners without a real native shell.
 */
function host(): UiHost {
    return {
        state: signal({}),
        listenBack: () => () => undefined,
        feedback: () => undefined,
        share: async () => false,
    };
}

describe('Nested UI providers', () => {
    it('preserves layout overrides when a feature changes only its density', () => {
        TestBed.configureTestingModule({
            providers: provideUi({ layout: { tabs: 'scroll', mobile: 580 } }),
        });
        const child = createEnvironmentInjector(
            provideUi({ preferences: { density: 'compact' } }),
            TestBed.inject(EnvironmentInjector),
        );
        try {
            expect(child.get(UI_LAYOUT)).toMatchObject({ tabs: 'scroll', mobile: 580 });
        } finally {
            child.destroy();
        }
    });
    it('routes Back to the local host without replacing the parent policy', () => {
        const outer = host();
        const inner = host();
        TestBed.configureTestingModule({
            providers: provideUi({ host: () => outer, adaptive: { closeLabel: 'Dismiss' } }),
        });
        const child = createEnvironmentInjector(
            provideUi({ host: () => inner }),
            TestBed.inject(EnvironmentInjector),
        );
        try {
            const options = child.get(UI_ADAPTIVE_CONTROLS).options;
            expect(options.closeLabel).toBe('Dismiss');
            expect(options.listenBack).toBe(inner.listenBack);
            expect(TestBed.inject(UI_ADAPTIVE_CONTROLS).options.listenBack).toBe(outer.listenBack);
        } finally {
            child.destroy();
        }
    });
});

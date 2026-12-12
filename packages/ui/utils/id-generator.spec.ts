import { APP_ID, Injector } from '@angular/core';
import { UiIdGenerator } from '@ui/utils';

describe('UiIdGenerator application and SSR request scope', () => {
    it('isolates counters across independent application injectors', () => {
        const first = Injector.create({ providers: [UiIdGenerator, { provide: APP_ID, useValue: 'ng' }] });
        const second = Injector.create({ providers: [UiIdGenerator, { provide: APP_ID, useValue: 'ng' }] });
        try {
            expect(first.get(UiIdGenerator).getId('control-')).toBe('control-0');
            expect(first.get(UiIdGenerator).getId('control-')).toBe('control-1');
            expect(second.get(UiIdGenerator).getId('control-')).toBe('control-0');
        } finally {
            first.destroy();
            second.destroy();
        }
    });

    it('keeps applications with different APP_ID values and separate prefixes independent', () => {
        const injector = Injector.create({ providers: [UiIdGenerator, { provide: APP_ID, useValue: 'account' }] });
        try {
            const ids = injector.get(UiIdGenerator);
            expect(ids.getId('field-')).toBe('field-account0');
            expect(ids.getId('dialog-')).toBe('dialog-account0');
        } finally {
            injector.destroy();
        }
    });
});

import { createEnvironmentInjector, EnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { createTypeahead } from '@ui-sdk/core';
import { provideUiSdk } from '@ui/integrations/ui-sdk';
import { provideUiSdkTypeahead } from '@ui/integrations/ui-sdk/typeahead';
import { createUiTypeahead, UI_TYPEAHEAD_FACTORY } from '@ui/utils';

describe('UI SDK typeahead providers', () => {
    it('replaces the built-in factory when the dedicated provider is registered', () => {
        TestBed.configureTestingModule({ providers: [provideUiSdkTypeahead()] });

        expect(TestBed.inject(UI_TYPEAHEAD_FACTORY)).toBe(createTypeahead);
    });

    it('keeps the built-in factory outside the route using the shared provider', () => {
        const root = TestBed.inject(EnvironmentInjector);
        const route = createEnvironmentInjector([provideUiSdk()], root);
        try {
            expect(route.get(UI_TYPEAHEAD_FACTORY)).toBe(createTypeahead);
            expect(root.get(UI_TYPEAHEAD_FACTORY)).toBe(createUiTypeahead);
        } finally {
            route.destroy();
        }
    });
});

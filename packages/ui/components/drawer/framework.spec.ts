import { ChangeDetectionStrategy, Component, DestroyRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiNumberFieldComponent } from '@ui/components/number-field';
import {
    UI_LOCALE,
    UiChanges,
    UiPreferencesDirective,
    type UiLocaleOptions,
} from '@ui/core/behavior';
import { injectUiDraft } from '@ui/components/form';
import { UiPaginationComponent } from '@ui/components/pagination';
import { provideUi, UiActionSheetComponent, UiDrawerComponent } from '@ui/components/drawer';
import { UiDialogComponent } from '@ui/components/dialog';

/**
 * Observe language and direction on the same element that supplies portal preferences.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiPreferencesDirective, UiPaginationComponent],
    template: '<div uiPreferences><ui-pagination /></div>',
})
class LanguageHost {}

describe('Application policy', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('updates accessible names in an existing view and keeps local overrides', async () => {
        const locale = signal({ locale: 'en' });
        const options = { layout: {}, locale };
        TestBed.configureTestingModule({ providers: provideUi(options) });
        const fixture = TestBed.createComponent(UiPaginationComponent);
        const root: HTMLElement = fixture.nativeElement;
        await fixture.whenStable();
        expect(root.querySelector('nav')?.ariaLabel).toBe('Pagination');
        locale.set({ locale: 'ru' });
        await fixture.whenStable();
        expect(root.querySelector('nav')?.ariaLabel).toBe('Постраничная навигация');
        fixture.componentRef.setInput('ariaLabel', 'Results');
        locale.set({ locale: 'en' });
        await fixture.whenStable();
        expect(root.querySelector('nav')?.ariaLabel).toBe('Results');
    });

    it('keeps a dirty dialog open until the application approves a close', async () => {
        const confirm = vi.fn(() => Promise.resolve('cancel' as const));
        const options = { layout: {}, forms: { protectUnsavedChanges: true, confirm } };
        TestBed.configureTestingModule({ providers: provideUi(options) });
        const fixture = TestBed.createComponent(UiDialogComponent);
        fixture.componentRef.setInput('defaultOpen', true);
        fixture.componentRef.setInput('unsavedChanges', true);
        await fixture.whenStable();
        fixture.componentInstance.closeDialog();
        fixture.componentInstance.closeDialog();
        expect(fixture.componentInstance.isOpen()).toBe(true);
        await fixture.whenStable();
        expect(confirm).toHaveBeenCalledTimes(1);
    });

    it('defers swipe dismissal of a dirty drawer', async () => {
        const options = { layout: {}, forms: { confirm: () => 'discard' as const } };
        TestBed.configureTestingModule({ providers: provideUi(options) });
        const fixture = TestBed.createComponent(UiDrawerComponent);
        fixture.componentRef.setInput('defaultOpen', true);
        fixture.componentRef.setInput('unsavedChanges', true);
        await fixture.whenStable();
        expect(fixture.componentInstance.requestOpenChange(false, 'swipe')).toBe(false);
        await vi.waitFor(() => expect(fixture.componentInstance.isOpen()).toBe(false));
    });

    it('follows language and script while preserving an explicit regional override', async () => {
        const locale = signal<UiLocaleOptions>({ locale: 'ar', fallback: 'en', currency: 'USD' });
        TestBed.configureTestingModule({ providers: provideUi({ locale }) });
        const fixture = TestBed.createComponent(LanguageHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelector('div')?.dir).toBe('rtl');
        expect(root.querySelector('nav')?.ariaLabel).toBe('Pagination');
        locale.set({
            locale: 'de-DE',
            currency: 'USD',
            messages: { de: { 'ui.pagination.label': 'Seiten' } },
        });
        await fixture.whenStable();
        expect(root.querySelector('div')?.dir).toBe('ltr');
        expect(root.querySelector('nav')?.ariaLabel).toBe('Seiten');
        const field = TestBed.createComponent(UiNumberFieldComponent);
        field.componentRef.setInput('formatOptions', { style: 'currency' });
        field.componentRef.setInput('value', 1234.5);
        await field.whenStable();
        const element: HTMLElement = field.nativeElement;
        expect(element.querySelector('input')?.value).toContain('1.234,50');
        field.componentRef.setInput('locale', 'en-US');
        await field.whenStable();
        expect(element.querySelector('input')?.value).toBe('$1,234.50');
    });

    it('reports a failed save without closing or leaking a later approval', async () => {
        const onError = vi.fn();
        TestBed.configureTestingModule({
            providers: provideUi({ forms: { confirm: () => 'save', onError } }),
        });
        const fixture = TestBed.createComponent(UiDialogComponent);
        fixture.componentRef.setInput('defaultOpen', true);
        fixture.componentRef.setInput('unsavedChanges', true);
        fixture.componentRef.setInput('saveChanges', async () => false);
        await fixture.whenStable();
        fixture.componentInstance.closeDialog();
        await vi.waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
        expect(fixture.componentInstance.isOpen()).toBe(true);
        fixture.componentRef.setInput('saveChanges', async () => true);
        await fixture.whenStable();
        fixture.componentInstance.closeDialog();
        await vi.waitFor(() => expect(fixture.componentInstance.isOpen()).toBe(false));
    });

    it('shares one decision with close requests issued inside a custom confirmation', async () => {
        let nested: Promise<boolean> | undefined;
        const confirm = vi.fn(() => {
            if (confirm.mock.calls.length === 1) nested = TestBed.inject(UiChanges).canLeave();
            return 'cancel' as const;
        });
        TestBed.configureTestingModule({
            providers: [UiChanges, ...provideUi({ forms: { confirm } })],
        });
        const changes = TestBed.inject(UiChanges);
        changes.register({ dirty: () => true, save: () => undefined }, TestBed.inject(DestroyRef));
        const request = changes.canLeave();
        expect(await request).toBe(false);
        expect(confirm).toHaveBeenCalledOnce();
        expect(nested).toBe(request);
    });

    it('never saves a later draft edited while a previous save was in flight', async () => {
        TestBed.configureTestingModule({
            providers: [UiChanges, ...provideUi({ forms: { confirm: () => 'save' } })],
        });
        const changes = TestBed.inject(UiChanges);
        const owner = TestBed.inject(DestroyRef);
        const revision = signal(1);
        const second = vi.fn(() => true);
        /**
         * Simulate another editor receiving input before the first request resolves.
         */
        const first = async (): Promise<boolean> => {
            await Promise.resolve();
            revision.set(2);
            return true;
        };
        changes.register({ dirty: () => true, save: () => first }, owner);
        changes.register({ dirty: () => true, save: () => second, revision }, owner);
        expect(await changes.canLeave()).toBe(false);
        expect(second).not.toHaveBeenCalled();
        expect(await changes.canLeave()).toBe(true);
        expect(second).toHaveBeenCalledTimes(1);
    });

    it('uses a valid fallback when persisted regional settings are malformed', async () => {
        const locale = signal<UiLocaleOptions>({
            locale: 'invalid_locale!',
            fallback: 'ru',
            messages: { bad_tag: { 'ui.pagination.label': 'Ignored' } },
        });
        TestBed.configureTestingModule({ providers: provideUi({ locale }) });
        const fixture = TestBed.createComponent(LanguageHost);
        const root: HTMLElement = fixture.nativeElement;
        await fixture.whenStable();
        expect(root.querySelector('nav')?.ariaLabel).toBe('Постраничная навигация');
        expect(root.querySelector('div')?.lang).toBe('ru');
        locale.set({ locale: 'en-us' });
        await fixture.whenStable();
        expect(root.querySelector('div')?.lang).toBe('en-US');
    });

    it('drops invalid regional defaults before passing them to Intl formatters', () => {
        TestBed.configureTestingModule({
            providers: provideUi({
                locale: { locale: 'de-AT', currency: '€', timezone: 'Missing/Zone' },
            }),
        });
        const region = TestBed.inject(UI_LOCALE)();
        expect(region.currency).toBeUndefined();
        expect(region.timezone).toBeUndefined();
        expect(region.locale).toBe('de-AT');
    });

    it('freezes draft permissions before storage becomes available', () => {
        TestBed.configureTestingModule({
            providers: provideUi({ persistence: { storage: 'session' } }),
        });
        const fields = ['note'];
        const create = TestBed.runInInjectionContext(() =>
            injectUiDraft('ui:sample', fields, 1000),
        );
        fields.push('password');
        const draft = create();
        try {
            draft?.save({ note: 'Public', password: 'private' });
            expect(sessionStorage.getItem('ui:sample')).not.toContain('private');
        } finally {
            draft?.discard();
        }
    });

    it('refuses unexpected nested values before overwriting a previous text draft', () => {
        TestBed.configureTestingModule({
            providers: provideUi({ persistence: { storage: 'session' } }),
        });
        const draft = TestBed.runInInjectionContext(() =>
            injectUiDraft('ui:sample', ['note'], 1000),
        )();
        const values = { note: 'Safe' };
        try {
            draft?.save(values);
            const previous = sessionStorage.getItem('ui:sample');
            Object.assign(values, { note: { content: 'private' } });
            expect(() => draft?.save(values)).toThrow();
            expect(sessionStorage.getItem('ui:sample')).toBe(previous);
        } finally {
            draft?.discard();
        }
    });

    it('persists only approved fields in the configured store', () => {
        TestBed.configureTestingModule({
            providers: provideUi({ persistence: { storage: 'session', version: 3 } }),
        });
        const draft = TestBed.runInInjectionContext(() =>
            injectUiDraft('ui:sample', ['note'], 10000),
        )();
        const values = { note: 'Draft', password: 'private' };
        try {
            draft?.save(values);
            expect(sessionStorage.getItem('ui:sample')).toContain('Draft');
            expect(sessionStorage.getItem('ui:sample')).not.toContain('private');
            expect(localStorage.getItem('ui:sample')).toBeNull();
        } finally {
            draft?.discard();
        }
    });
});

describe('Compact action labels', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('translates the built-in action sheet trigger without requiring Angular translations', async () => {
        TestBed.configureTestingModule({ providers: provideUi({ locale: { locale: 'ru-RU' } }) });
        const fixture = TestBed.createComponent(UiActionSheetComponent);
        fixture.componentRef.setInput('actions', []);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelector('button')?.textContent?.trim()).toBe('Действия');
        fixture.componentRef.setInput('label', 'Choose action');
        await fixture.whenStable();
        expect(root.querySelector('button')?.textContent?.trim()).toBe('Choose action');
    });
});

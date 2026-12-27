import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import {
    UI_PREFERENCES,
    UiListboxDirective,
    UiListboxOptionDirective,
    UiPreferencesDirective,
    createUiActions,
    createUiAsyncOptions,
    provideUiPreferences,
    type UiOptionPage,
    type UiPreferences,
} from '@ui/core/behavior';

/**
 * Exercise the same single-selection behavior in two independently styled lists without overlays.
 * Projected rows can disappear during filtering while the host keeps its selected key.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiListboxDirective, UiListboxOptionDirective],
    template: `
        @for (style of styles; track style) {
            <div
                uiListbox
                aria-label="Cities"
                [class]="style"
                [value]="initial()"
                [disabled]="unavailable()"
                [loop]="wrap()"
                (valueChange)="values.push($event)"
            >
                @for (city of cities(); track city) {
                    <div [uiListboxOption]="city" [label]="city" [disabled]="city === 'Paris'">
                        {{ city }}
                    </div>
                }
            </div>
        }
    `,
})
class ListboxExample {
    readonly styles = ['plain', 'cards'];
    readonly initial = signal<string | null>(null);
    readonly unavailable = signal(false);
    readonly wrap = signal(false);
    readonly values: (string | null)[] = [];
    readonly cities = signal(['Lima', 'Paris', 'Oslo']);
}

/**
 * Consumers read an inherited signal rather than duplicating application preferences.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'iex-preference-sample',
    template: '{{preferences().language}}',
})
class PreferenceSample {
    readonly preferences = inject(UI_PREFERENCES);
}

/**
 * A dynamic preference subtree and its sibling must survive independent updates.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiPreferencesDirective, PreferenceSample],
    template: `
        <section [uiPreferences]="local()"><iex-preference-sample /></section>
        <aside uiPreferences><iex-preference-sample /></aside>
    `,
})
class ScopeExample {
    readonly local = signal<UiPreferences>({ language: 'ar', task: 'touch' });
}

/**
 * Reflects local overrides alongside the host page's server-renderable markup.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiPreferencesDirective],
    template: `
        <article
            lang="fr"
            dir="rtl"
            data-ui-density="comfortable"
            [uiPreferences]="overrides()"
        ></article>
    `,
})
class AuthoredPreferences {
    readonly overrides = signal<UiPreferences>({});
}

/**
 * Models a controlled query that should never depend on the loader's pagination state.
 */
@Component({ changeDetection: ChangeDetectionStrategy.OnPush, template: '' })
class ReactiveSearch {
    readonly term = signal('os');
    readonly pages: ((page: UiOptionPage<string>) => void)[] = [];
    readonly options = createUiAsyncOptions<string>(
        () => new Promise((resolve) => this.pages.push(resolve)),
    );

    /**
     * Only a change to the external search term may start a fresh request.
     */
    constructor() {
        effect(() => void this.options.search(this.term()));
    }
}

describe('Optional behaviors', () => {
    it('does not restart a signal-driven search when the server supplies a continuation', async () => {
        const fixture = TestBed.createComponent(ReactiveSearch);
        const host = fixture.componentInstance;
        await fixture.whenStable();
        expect(host.pages).toHaveLength(1);
        host.pages[0]({ items: ['Oslo'], next: 'more' });
        await Promise.resolve();
        await fixture.whenStable();
        expect(host.pages).toHaveLength(1);
        expect(host.options.items()).toEqual(['Oslo']);
        const continuation = host.options.more();
        host.pages[1]({ items: ['Osaka'] });
        await continuation;
        await fixture.whenStable();
        expect(host.options.items()).toEqual(['Oslo', 'Osaka']);
        host.term.set('le');
        await fixture.whenStable();
        expect(host.pages).toHaveLength(3);
    });

    it('honors a close triggered synchronously by an abort listener during replacement', async () => {
        const requested: string[] = [];
        const options = TestBed.runInInjectionContext(() =>
            createUiAsyncOptions<string>(async ({ query, signal }) => {
                requested.push(query);
                signal.addEventListener('abort', options.cancel, { once: true });
                try {
                    await Promise.resolve();
                    return { items: [query] };
                } finally {
                    signal.removeEventListener('abort', options.cancel);
                }
            }),
        );
        const initial = options.search('old');
        await options.search('interrupted');
        await initial;
        expect(requested).toEqual(['old']);
        expect(options.status()).toBe('idle');
        expect(options.items()).toEqual([]);
    });

    it('restores authored native attributes after scoped preferences are cleared', async () => {
        const fixture = TestBed.createComponent(AuthoredPreferences);
        const host: HTMLElement = fixture.nativeElement;
        await fixture.whenStable();
        const article = host.querySelector('article');
        expect(article?.lang).toBe('fr');
        expect(article?.dir).toBe('rtl');
        expect(article?.getAttribute('data-ui-density')).toBe('comfortable');
        fixture.componentInstance.overrides.set({
            language: 'de',
            direction: 'ltr',
            density: 'compact',
        });
        await fixture.whenStable();
        expect(article?.lang).toBe('de');
        expect(article?.dir).toBe('ltr');
        expect(article?.getAttribute('data-ui-density')).toBe('compact');
        fixture.componentInstance.overrides.set({});
        await fixture.whenStable();
        expect(article?.lang).toBe('fr');
        expect(article?.dir).toBe('rtl');
        expect(article?.getAttribute('data-ui-density')).toBe('comfortable');
    });

    it('commits the highlighted single-word match with Space and resets typeahead while disabled', async () => {
        const fixture = TestBed.createComponent(ListboxExample);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const list = host.querySelector<HTMLElement>('[role="listbox"]');
        if (!list) throw new Error('Expected an unstyled listbox');
        list.focus();
        await fixture.whenStable();
        list.dispatchEvent(new KeyboardEvent('keydown', { key: 'o', cancelable: true }));
        await fixture.whenStable();
        const space = new KeyboardEvent('keydown', { key: ' ', cancelable: true });
        list.dispatchEvent(space);
        await fixture.whenStable();
        expect(space.defaultPrevented).toBe(true);
        expect(fixture.componentInstance.values).toEqual(['Oslo']);
        list.dispatchEvent(new KeyboardEvent('keydown', { key: 'l' }));
        fixture.componentInstance.unavailable.set(true);
        await fixture.whenStable();
        expect(list.hasAttribute('aria-activedescendant')).toBe(false);
        fixture.componentInstance.unavailable.set(false);
        await fixture.whenStable();
        list.dispatchEvent(new KeyboardEvent('keydown', { key: 'o' }));
        await fixture.whenStable();
        expect(list.querySelector('[data-highlighted]')?.textContent?.trim()).toBe('Oslo');
    });

    it('continues a multiword prefix and keeps modified Space available to the host', async () => {
        const fixture = TestBed.createComponent(ListboxExample);
        fixture.componentInstance.cities.set(['Lima', 'New York', 'New Delhi']);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const list = host.querySelector<HTMLElement>('[role="listbox"]');
        if (!list) throw new Error('Missing city picker');
        list.focus();
        await fixture.whenStable();
        for (const key of 'new d') {
            list.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
        }
        await fixture.whenStable();
        expect(list.querySelector('[data-highlighted]')?.textContent?.trim()).toBe('New Delhi');
        const modified = new KeyboardEvent('keydown', {
            key: ' ',
            shiftKey: true,
            cancelable: true,
        });
        list.dispatchEvent(modified);
        await fixture.whenStable();
        expect(modified.defaultPrevented).toBe(false);
        expect(fixture.componentInstance.values).toEqual([]);
        list.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        await fixture.whenStable();
        expect(fixture.componentInstance.values).toEqual(['New Delhi']);
    });

    it('keeps a filtered key at a boundary and wraps past disabled options', async () => {
        const fixture = TestBed.createComponent(ListboxExample);
        const host: HTMLElement = fixture.nativeElement;
        const model = fixture.componentInstance;
        model.initial.set('Oslo');
        model.cities.set(['Lima', 'Paris']);
        await fixture.whenStable();
        const list = host.querySelector<HTMLElement>('[role="listbox"]');
        if (!list) {
            throw new Error('Expected the first list to be present.');
        }
        list.focus();
        await fixture.whenStable();
        list.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
        await fixture.whenStable();
        expect(list.querySelector('[data-highlighted]')?.textContent?.trim()).toBe('Lima');

        model.cities.set(['Lima', 'Paris', 'Oslo']);
        model.wrap.set(true);
        await fixture.whenStable();
        expect(list.querySelector('[data-highlighted]')?.textContent?.trim()).toBe('Oslo');
        for (const [key, city] of [
            ['ArrowDown', 'Lima'],
            ['ArrowDown', 'Oslo'],
            ['ArrowUp', 'Lima'],
            ['ArrowUp', 'Oslo'],
        ]) {
            list.dispatchEvent(new KeyboardEvent('keydown', { key }));
            await fixture.whenStable();
            expect(list.querySelector('[data-highlighted]')?.textContent?.trim()).toBe(city);
            expect(document.activeElement).toBe(list);
        }
        expect(model.values).toEqual([]);
    });

    it('handles typeahead, arrows, disabled options, IME and parent writes in both skins', async () => {
        expect(UiListboxDirective).toBeTypeOf('function');
        const fixture = TestBed.createComponent(ListboxExample);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const lists = host.querySelectorAll<HTMLElement>('[role="listbox"]');
        expect(lists).toHaveLength(2);
        for (const list of lists) {
            list.focus();
            await fixture.whenStable();
            expect(document.activeElement).toBe(list);
            const options = list.querySelectorAll('[role="option"]');
            expect(list.getAttribute('aria-activedescendant')).toBe(options[0].id);
            const composition = new KeyboardEvent('keydown', {
                key: 'Enter',
                isComposing: true,
                cancelable: true,
            });
            list.dispatchEvent(composition);
            expect(composition.defaultPrevented).toBe(false);
            list.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }),
            );
            await fixture.whenStable();
            expect(list.getAttribute('aria-activedescendant')).toBe(options[2].id);
            list.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
            await fixture.whenStable();
            expect(options[2].getAttribute('aria-selected')).toBe('true');
            list.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', cancelable: true }));
            await fixture.whenStable();
            expect(list.getAttribute('aria-activedescendant')).toBe(options[0].id);
        }
        fixture.componentInstance.initial.set('Lima');
        fixture.componentInstance.cities.set(['Oslo', 'Lima']);
        await fixture.whenStable();
        expect(fixture.componentInstance.values).toEqual(['Oslo', 'Oslo']);
        expect(host.querySelectorAll('[aria-selected="true"]')).toHaveLength(2);
        expect(host.querySelector('[aria-selected="true"]')?.textContent?.trim()).toBe('Lima');
        expect(
            new Set(Array.from(host.querySelectorAll('[role="option"]'), (item) => item.id)).size,
        ).toBe(4);
    });

    it('isolates read-only preference signals between siblings and updates the current scope in place', async () => {
        expect(provideUiPreferences).toBeTypeOf('function');
        const global = signal<UiPreferences>({ language: 'en', motion: 'system' });
        TestBed.configureTestingModule({ providers: [provideUiPreferences(global)] });
        const fixture = TestBed.createComponent(ScopeExample);
        const root: HTMLElement = fixture.nativeElement;
        await fixture.whenStable();
        const section = root.querySelector('section');
        const aside = root.querySelector('aside');
        expect(section?.textContent).toBe('ar');
        expect(section?.getAttribute('data-ui-task')).toBe('touch');
        expect(aside?.textContent).toBe('en');
        fixture.componentInstance.local.set({ density: 'compact' });
        global.set({ language: 'fr', motion: 'reduced' });
        await fixture.whenStable();
        expect(section?.textContent).toBe('fr');
        expect(section?.hasAttribute('data-ui-task')).toBe(false);
        expect(section?.getAttribute('data-ui-density')).toBe('compact');
        expect(section?.getAttribute('data-ui-motion')).toBe('reduced');
        expect(aside?.getAttribute('data-ui-density')).toBeNull();
        expect(aside).toBe(root.querySelector('aside'));
    });

    it('aborts stale pages, retries only the failed cursor and discards late replies on close', async () => {
        expect(createUiAsyncOptions).toBeTypeOf('function');
        const pending: {
            resolve: (page: UiOptionPage<string>) => void;
            reject: (error: Error) => void;
        }[] = [];
        const aborts: AbortSignal[] = [];
        const requests: (string | null)[] = [];
        const options = TestBed.runInInjectionContext(() =>
            createUiAsyncOptions<string>(({ cursor, signal }) => {
                aborts.push(signal);
                requests.push(cursor);
                return new Promise<UiOptionPage<string>>((resolve, reject) =>
                    pending.push({ resolve, reject }),
                );
            }),
        );
        const slow = options.search('a');
        const fast = options.search('b');
        expect(aborts[0].aborted).toBe(true);
        pending[1].resolve({ items: ['b'], next: '0' });
        await fast;
        pending[0].resolve({ items: ['a'] });
        await slow;
        expect(options.items()).toEqual(['b']);
        const failed = options.more();
        pending[2].reject(new Error('Offline'));
        await failed;
        expect(options.status()).toBe('error');
        const retry = options.retry();
        pending[3].resolve({ items: ['b2'] });
        await retry;
        expect(requests).toEqual([null, null, '0', '0']);
        expect(options.items()).toEqual(['b', 'b2']);
        const last = options.search('c');
        options.cancel();
        pending[4].resolve({ items: ['c'] });
        await last;
        expect(options.status()).toBe('idle');
        expect(options.items()).toEqual([]);
    });

    it('accepts an empty cursor, stops cursor cycles and aborts on owner destruction', async () => {
        const requests: AbortSignal[] = [];
        const options = TestBed.runInInjectionContext(() =>
            createUiAsyncOptions<string>(async ({ signal }) => {
                requests.push(signal);
                return { items: [], next: '' };
            }),
        );
        await options.search('');
        expect(options.status()).toBe('empty');
        expect(options.hasMore()).toBe(true);
        const nextPage = options.more;
        await nextPage();
        expect(options.status()).toBe('error');
        expect(options.hasMore()).toBe(false);
        const final = options.search('last');
        TestBed.resetTestingModule();
        expect(requests[2].aborted).toBe(true);
        await final;
        expect(options.status()).toBe('idle');
    });

    it('shares availability and dispatch across menus, toolbar and command options', () => {
        expect(createUiActions).toBeTypeOf('function');
        const execute = vi.fn();
        const disabled = signal(false);
        const actions = createUiActions<'export'>(
            () => [{ id: 'export', label: 'Download', disabled: disabled(), shortcut: 'Alt+E' }],
            execute,
        );
        expect(actions.invoke('export')).toBe(true);
        disabled.set(true);
        expect(actions.items()[0].disabled).toBe(true);
        expect(actions.options()[0].disabled).toBe(true);
        expect(actions.invoke(actions.options()[0].value)).toBe(false);
        expect(actions.invoke('unknown')).toBe(false);
        expect(execute).toHaveBeenCalledTimes(1);
    });
});

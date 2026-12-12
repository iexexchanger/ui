import { Component, PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
    UiComboboxComponent, UiComboboxContentComponent, UiComboboxInputComponent,
    UiComboboxItemComponent, UiComboboxListComponent,
} from '@ui/components/combobox';
import {
    createUiSdkAsyncOptions, type UiSdkAsyncOption, type UiSdkAsyncOptionsContext, type UiSdkAsyncOptionsPage,
} from './async-options';

/**
 * Leaves each request pending until the test explicitly resolves it.
 */
interface CatalogRequest {
    readonly query: string;
    readonly context: UiSdkAsyncOptionsContext;
    readonly resolve: (page: UiSdkAsyncOptionsPage<UiSdkAsyncOption>) => void;
    readonly reject: (error: Error) => void;
}

/**
 * Angular owns the form fields. The test controls the order in which responses arrive.
 */
@Component({ template: '{{ remote.status() }}' })
class CatalogHost {
    readonly open = signal<boolean | null>(false);
    readonly query = signal('');
    readonly requests: CatalogRequest[] = [];
    readonly remote = createUiSdkAsyncOptions<UiSdkAsyncOption>({
        open: this.open,
        query: this.query,
        debounce: 0,
        load: (query, context) => new Promise((resolve, reject) => {
            this.requests.push({ query, context, resolve, reject });
        }),
    });
}

/**
 * Connects the loader to a real Combobox value accessor, search field, and projected options.
 * Tests interact with the rendered controls.
 */
@Component({
    imports: [
        ReactiveFormsModule, UiComboboxComponent, UiComboboxInputComponent, UiComboboxContentComponent,
        UiComboboxListComponent, UiComboboxItemComponent,
    ],
    template: `
        <ui-combobox [(open)]="open" [(inputValue)]="query" [filter]="false" [items]="remote.items()"
            [canSelect]="remote.canSelect" [formControl]="control" autoHighlight>
            <ui-combobox-input aria-label="Справочник" />
            <ui-combobox-content>
                <ui-combobox-list>
                    @for (item of remote.items(); track item.value) {
                        <ui-combobox-item [value]="item.value" [label]="item.label">{{ item.label }}</ui-combobox-item>
                    }
                </ui-combobox-list>
            </ui-combobox-content>
        </ui-combobox>
    `,
})
class CatalogFormHost extends CatalogHost {
    readonly control = new FormControl<string | null>(null);
}

const first = { value: 'first', label: 'Первый' };
const second = { value: 'second', label: 'Второй' };

describe('Remote UI SDK options for Angular', () => {
    it('starts the first request only for an open panel and accepts only enabled response items', async () => {
        const fixture = TestBed.createComponent(CatalogHost);
        const host = fixture.componentInstance;
        await fixture.whenStable();
        expect(host.requests).toHaveLength(0);

        host.open.set(true);
        await fixture.whenStable();
        expect(host.remote.status()).toBe('loading');
        expect(host.requests).toHaveLength(1);
        const request = host.requests[0];
        expect(request.context.page).toBe(0);
        request.resolve({ items: [first, { ...second, disabled: true }] });
        await vi.waitFor(() => expect(host.remote.status()).toBe('idle'));
        await fixture.whenStable();
        expect(host.remote.items().map(item => item.value)).toEqual(['first', 'second']);
        expect(host.remote.canSelect('first', '')).toBe(true);
        expect(host.remote.canSelect('second', '')).toBe(false);
        expect(host.remote.canSelect('missing', '')).toBe(false);

        host.query.set('новый');
        // The previous option can still receive a click before Angular renders again.
        expect(host.remote.canSelect('first', 'новый')).toBe(false);
        expect(host.remote.items()).toEqual([]);
        expect(host.remote.status()).toBe('loading');
    });

    it('retries the failed second page and preserves its number for subsequent pagination', async () => {
        const fixture = TestBed.createComponent(CatalogHost);
        const host = fixture.componentInstance;
        host.open.set(true);
        await fixture.whenStable();
        host.requests[0].resolve({ items: [first], hasMore: true });
        await vi.waitFor(() => expect(host.remote.hasMore()).toBe(true));

        host.remote.loadMore();
        host.remote.loadMore();
        await fixture.whenStable();
        expect(host.requests.map(request => request.context.page)).toEqual([0, 1]);
        const error = new Error('Страница недоступна');
        host.requests[1].reject(error);
        await vi.waitFor(() => expect(host.remote.status()).toBe('error'));
        expect(host.remote.error()).toBe(error);
        expect(host.remote.items()).toEqual([first]);
        expect(host.remote.canSelect('first', '')).toBe(true);

        host.remote.retry();
        host.remote.retry();
        await fixture.whenStable();
        expect(host.requests.map(request => request.context.page)).toEqual([0, 1, 1]);
        host.requests[2].resolve({ items: [second], hasMore: true });
        await vi.waitFor(() => expect(host.remote.items()).toEqual([first, second]));
        host.remote.loadMore();
        expect(host.requests[3].context.page).toBe(2);
        host.requests[3].resolve({ items: [], hasMore: false });
        await vi.waitFor(() => expect(host.remote.hasMore()).toBe(false));
        host.remote.loadMore();
        expect(host.requests).toHaveLength(4);
    });

    it('aborts the previous load, ignores late responses, and retries a failed new query from the start', async () => {
        const fixture = TestBed.createComponent(CatalogHost);
        const host = fixture.componentInstance;
        host.open.set(true);
        await fixture.whenStable();
        const obsolete = host.requests[0];
        host.query.set('second');
        await fixture.whenStable();
        await vi.waitFor(() => expect(host.requests).toHaveLength(2));
        expect(obsolete.context.signal.aborted).toBe(true);
        host.requests[1].reject(new Error('Недоступно'));
        await vi.waitFor(() => expect(host.remote.status()).toBe('error'));
        obsolete.resolve({ items: [first], hasMore: true });
        host.remote.retry();
        await fixture.whenStable();
        expect(host.requests[2].query).toBe('second');
        expect(host.requests[2].context.page).toBe(0);
        host.requests[2].resolve({ items: [second] });
        await vi.waitFor(() => expect(host.remote.items()).toEqual([second]));
        expect(host.remote.canSelect('first', '')).toBe(false);
    });

    it('aborts on close, restarts the same query at page one on reopen, and cleans up on destroy', async () => {
        const fixture = TestBed.createComponent(CatalogHost);
        const host = fixture.componentInstance;
        host.open.set(true);
        await fixture.whenStable();
        const obsolete = host.requests[0];
        host.open.set(false);
        await fixture.whenStable();
        expect(obsolete.context.signal.aborted).toBe(true);
        expect(host.remote.status()).toBe('idle');

        host.open.set(true);
        await fixture.whenStable();
        expect(host.requests[1].context.page).toBe(0);
        host.requests[1].resolve({ items: [second], hasMore: true });
        await vi.waitFor(() => expect(host.remote.items()).toEqual([second]));
        obsolete.resolve({ items: [first] });
        host.remote.loadMore();
        fixture.destroy();
        expect(host.requests[2].context.signal.aborted).toBe(true);
        expect(host.remote.items()).toEqual([]);
    });

    it('keeps an open SSR panel in its initial state without calling the loader', async () => {
        TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
        const fixture = TestBed.createComponent(CatalogHost);
        const host = fixture.componentInstance;
        host.open.set(true);
        await fixture.whenStable();
        expect(host.remote.status()).toBe('idle');
        expect(host.requests).toHaveLength(0);
        expect(host.remote.items()).toEqual([]);
    });

    it('rejects a stale row before rerendering and preserves keyboard selection through Angular Forms', async () => {
        const fixture = TestBed.createComponent(CatalogFormHost);
        const host = fixture.componentInstance;
        await fixture.whenStable();
        const input = document.querySelector('input[role="combobox"]');
        if (!(input instanceof HTMLInputElement)) throw new Error('Combobox input not found.');

        input.focus();
        await fixture.whenStable();
        host.requests[0].resolve({ items: [first] });
        await vi.waitFor(() => expect(document.querySelector('[role="option"]')?.textContent).toContain(first.label));
        await fixture.whenStable();
        const obsolete = document.querySelector('[role="option"]');
        if (!(obsolete instanceof HTMLButtonElement)) throw new Error('Selection button not found.');

        input.value = 'поиск';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        obsolete.click();
        expect(host.control.value).toBeNull();
        expect(host.control.pristine).toBe(true);
        await fixture.whenStable();
        await vi.waitFor(() => expect(host.requests).toHaveLength(2));
        host.requests[1].resolve({ items: [second] });
        await vi.waitFor(() => expect(document.querySelector('[role="option"]')?.textContent).toContain(second.label));
        await fixture.whenStable();
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(host.open()).toBe(false);
        expect(host.control.value).toBe('second');
        expect(host.control.dirty).toBe(true);
        expect(input.value).toBe(second.label);
    });
});

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { describe, expect, it } from 'vitest';

import { createUiActions, createUiAsyncOptions, type UiOptionPage } from '@ui/core/behavior';
import {
    UiComboboxComponent,
    UiComboboxContentComponent,
    UiComboboxInputComponent,
    UiComboboxListComponent,
} from '@ui/components/combobox';
import {
    UiCommandComponent,
    UiCommandInputComponent,
    UiCommandListComponent,
} from '@ui/components/command';
import { UiSelectComponent, type UiSelectOption } from '@ui/components/select';

/**
 * Use the same remote data for three controls while the combobox owns the search session.
 * Leave each promise pending until the test explicitly releases a response.
 */
@Component({
    imports: [
        UiComboboxComponent,
        UiComboboxContentComponent,
        UiComboboxInputComponent,
        UiComboboxListComponent,
        UiCommandComponent,
        UiCommandInputComponent,
        UiCommandListComponent,
        UiSelectComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ui-combobox
            #finder
            virtualScroll
            [items]="cities.items()"
            [filter]="false"
            (inputValueChange)="finder.isOpen() && cities.search($event)"
            (openChange)="$event ? cities.search('') : cities.cancel()"
        >
            <ui-combobox-input aria-label="City" />
            <ui-combobox-content><ui-combobox-list /></ui-combobox-content>
        </ui-combobox>
        <ui-select virtualScroll [items]="cities.items()" />
        <ui-command
            virtualScroll
            [items]="cities.items()"
            [shouldFilter]="false"
            (searchChange)="cities.search($event)"
        >
            <ui-command-input aria-label="Find a city" />
            <ui-command-list />
        </ui-command>
    `,
})
class RemoteOptionsHost {
    readonly pending = new Map<string, (page: UiOptionPage<UiSelectOption>) => void>();
    readonly cities = createUiAsyncOptions<UiSelectOption>(
        ({ query }) => new Promise((resolve) => this.pending.set(query, resolve)),
    );
}

describe('Shared remote option results', () => {
    it.each(['ui-command-input', 'ui-combobox-input'])(
        'sends only committed IME queries from %s and leaves the composition keys untouched',
        async (selector) => {
            const fixture = TestBed.createComponent(RemoteOptionsHost);
            await fixture.whenStable();
            const host = fixture.componentInstance;
            const root: HTMLElement = fixture.nativeElement;
            const input = root.querySelector<HTMLInputElement>(selector + ' input');
            if (!input) throw new Error('Missing native search field');
            input.focus();
            await fixture.whenStable();
            input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
            input.value = 'と';
            input.dispatchEvent(new InputEvent('input', { isComposing: true, bubbles: true }));
            await fixture.whenStable();
            expect(host.pending.has('と')).toBe(false);
            expect(input.value).toBe('と');
            const direction = new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true });
            input.dispatchEvent(direction);
            expect(direction.defaultPrevented).toBe(false);
            input.value = '東京';
            input.dispatchEvent(
                new CompositionEvent('compositionend', { data: '東京', bubbles: true }),
            );
            await fixture.whenStable();
            expect(host.cities.query()).toBe('東京');
            const pending = host.pending.get('東京');
            expect(pending).toBeDefined();
            input.dispatchEvent(new InputEvent('input', { bubbles: true }));
            await fixture.whenStable();
            expect(host.pending.get('東京')).toBe(pending);
        },
    );

    it.each(['insertFromComposition', 'insertCompositionText', ''])(
        'discards %j after the combobox closes during composition',
        async (inputType) => {
            const fixture = TestBed.createComponent(RemoteOptionsHost);
            await fixture.whenStable();
            const root: HTMLElement = fixture.nativeElement;
            const input = root.querySelector<HTMLInputElement>('ui-combobox-input input');
            if (!input) throw new Error('Missing native search field');
            input.focus();
            await fixture.whenStable();
            input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
            input.value = 'と';
            const combo = fixture.debugElement
                .query(By.directive(UiComboboxComponent))
                .injector.get(UiComboboxComponent);
            combo.closeCombobox();
            await fixture.whenStable();
            input.value = '東京';
            input.dispatchEvent(
                new CompositionEvent('compositionend', { data: '東京', bubbles: true }),
            );
            input.dispatchEvent(new InputEvent('input', { inputType, bubbles: true }));
            await fixture.whenStable();
            expect(fixture.componentInstance.cities.status()).toBe('idle');
            expect(input.getAttribute('aria-expanded')).toBe('false');
            expect(input.value).toBe('');
            input.value = 'fresh';
            input.dispatchEvent(new InputEvent('input', { bubbles: true }));
            await fixture.whenStable();
            expect(fixture.componentInstance.cities.query()).toBe('fresh');
            expect(input.getAttribute('aria-expanded')).toBe('true');
        },
    );

    it('ignores stale responses and keeps the session closed when the query clears on Escape', async () => {
        const fixture = TestBed.createComponent(RemoteOptionsHost);
        await fixture.whenStable();
        const host = fixture.componentInstance;
        const root: HTMLElement = fixture.nativeElement;
        const input = root.querySelector<HTMLInputElement>('input[role="combobox"]');
        if (!input) throw new Error('Missing combobox search input.');
        input.focus();
        input.value = 'mix';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        const items = [{ value: 'mex', label: 'Mixcoac' }];
        expect([...host.pending.keys()]).toEqual(['', 'mix']);
        host.pending.get('mix')?.({ items });
        host.pending.get('')?.({ items: [] });
        await Promise.resolve();
        await fixture.whenStable();

        const select = fixture.debugElement
            .query(By.directive(UiSelectComponent))
            .injector.get(UiSelectComponent);
        const command = fixture.debugElement
            .query(By.directive(UiCommandComponent))
            .injector.get(UiCommandComponent);
        expect(select.itemLabels()).toEqual(items);
        expect(command.items()).toEqual(items);
        input.value = 'next';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await fixture.whenStable();
        expect(host.pending.has('next')).toBe(true);
        host.pending.get('next')?.({ items });
        await Promise.resolve();
        await fixture.whenStable();
        expect(host.cities.status()).toBe('idle');
        expect(host.cities.items()).toEqual([]);
        expect(input.getAttribute('aria-expanded')).toBe('false');
    });
});

/**
 * The palette consumes the same action definitions as a menu. Availability can change
 * between starting a search and committing its active option.
 */
@Component({
    imports: [UiCommandComponent, UiCommandInputComponent, UiCommandListComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ui-command virtualScroll [items]="actions.options()" (selected)="actions.invoke($event)">
            <ui-command-input aria-label="Search actions" />
            <ui-command-list />
        </ui-command>
    `,
})
class CommandActionsHost {
    readonly available = signal(true);
    readonly calls: string[] = [];
    readonly actions = createUiActions<'save' | 'export'>(
        () => [
            { id: 'save', label: 'Save' },
            { id: 'export', label: 'Download', shortcut: 'Alt+E', disabled: !this.available() },
        ],
        (id) => this.calls.push(id),
    );
}

it('searches by the shared shortcut and checks availability again before executing the command', async () => {
    const fixture = TestBed.createComponent(CommandActionsHost);
    const host = fixture.componentInstance;
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const input = root.querySelector('input');
    if (!input) throw new Error('Missing palette input');
    input.focus();
    input.value = 'Alt+E';
    input.dispatchEvent(new InputEvent('input', { bubbles: true }));
    await fixture.whenStable();
    expect(root.querySelectorAll('[role="option"]')).toHaveLength(1);
    expect(root.querySelector('[role="option"]')?.textContent).toContain('Download');
    host.available.set(false);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await fixture.whenStable();
    expect(host.calls).toEqual([]);
    expect(root.querySelector('[role="option"]')?.getAttribute('aria-disabled')).toBe('true');
    expect(input.hasAttribute('aria-activedescendant')).toBe(false);
    host.available.set(true);
    await fixture.whenStable();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await fixture.whenStable();
    expect(host.calls).toEqual(['export']);
});

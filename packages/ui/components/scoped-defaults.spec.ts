import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { inspectUiDefault } from '@ui/core/behavior';
import { describe, expect, it, onTestFinished } from 'vitest';
import {
    UI_BUTTON_DEFAULTS,
    UiButtonComponent,
    provideUiButtonDefaults,
} from '@ui/components/button';
import {
    UiInputDirective,
    UiTextInputComponent,
    provideUiInputDefaults,
} from '@ui/components/input';
import { UI_TABLE_DEFAULTS, UiTableDirective, provideUiTableDefaults } from '@ui/components/table';
import { UiDataTableComponent, provideUiDataTableDefaults } from '@ui/components/data-table';
import { UiSelectComponent, UiSelectTriggerComponent } from '@ui/components/select';

/**
 * A normal consumer can target the actual focusable trigger and its artwork independently.
 */
@Component({
    imports: [UiSelectComponent, UiSelectTriggerComponent],
    template: '<ui-select><ui-select-trigger aria-label="Choose a city" /></ui-select>',
})
class SelectScope {}

describe('Public control styling and defaults', () => {
    it('exposes a stable part for the native trigger and its decorative indicator', async () => {
        const fixture = TestBed.createComponent(SelectScope);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const trigger = root.querySelector('button[data-slot="select-trigger"]');
        expect(trigger).not.toBeNull();
        expect(
            trigger?.querySelector('[data-slot="select-trigger-indicator"][aria-hidden="true"]'),
        ).not.toBeNull();
    });

    it('provides independent, typed entry points for each family', () => {
        expect(provideUiInputDefaults).toBeTypeOf('function');
        expect(provideUiButtonDefaults).toBeTypeOf('function');
        expect(provideUiTableDefaults).toBeTypeOf('function');
        expect(provideUiDataTableDefaults).toBeTypeOf('function');
    });
});

/**
 * Local density affects only this subtree, while the action color remains an application choice.
 */
@Component({
    selector: 'iex-test-feature',
    providers: [
        provideUiTableDefaults({ density: 'compact', stickyHeader: true }, 'operations'),
        provideUiButtonDefaults({ size: 'sm' }, 'operations'),
        provideUiInputDefaults({ uiSize: 'sm' }),
    ],
    imports: [UiTableDirective, UiButtonComponent, UiInputDirective, UiTextInputComponent],
    template: `
        <table uiTable [stickyHeader]="false"></table>
        <button uiButton>Inherited</button>
        <button uiButton size="lg" variant="ghost">Explicit</button>
        <input uiInput />
        <ui-text-input />
    `,
})
class OperatorPane {
    readonly density = inspectUiDefault(UI_TABLE_DEFAULTS, 'density', 'default');
    readonly variant = inspectUiDefault(UI_BUTTON_DEFAULTS, 'variant', 'default');
    readonly input = inspectUiDefault(UI_TABLE_DEFAULTS, 'stickyHeader', false, false);
}

/**
 * Renders an adjacent table and button outside the feature scope.
 */
@Component({
    imports: [OperatorPane, UiTableDirective, UiButtonComponent],
    template: `
        <iex-test-feature />
        <table uiTable id="sibling"></table>
        <button uiButton id="outside">Outside</button>
    `,
})
class FeaturePage {}

describe('Family fallback order', () => {
    it('merges feature defaults with application settings and keeps siblings and inputs independent', async () => {
        TestBed.configureTestingModule({
            providers: [
                provideUiButtonDefaults({ variant: 'outline', size: 'xs' }, 'application'),
                provideUiTableDefaults({ density: 'comfortable' }),
            ],
        });
        const fixture = TestBed.createComponent(FeaturePage);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const pane = fixture.debugElement
            .query(By.directive(OperatorPane))
            .injector.get(OperatorPane);
        expect(root.querySelector('#sibling')?.getAttribute('data-density')).toBe('comfortable');
        expect(root.querySelector('#outside')?.getAttribute('data-size')).toBe('xs');
        const feature = root.querySelector('iex-test-feature');
        expect(feature?.querySelector('table')?.getAttribute('data-density')).toBe('compact');
        expect(feature?.querySelector('table')?.hasAttribute('data-sticky-header')).toBe(false);
        expect(
            feature?.querySelector('button[data-variant="outline"][data-size="sm"]'),
        ).not.toBeNull();
        expect(
            feature?.querySelector('button[data-variant="ghost"][data-size="lg"]'),
        ).not.toBeNull();
        expect(feature?.querySelectorAll('input[data-size="sm"]')).toHaveLength(2);
        expect(pane.density).toEqual({
            value: 'compact',
            reason: 'provider',
            origin: 'operations',
        });
        expect(pane.variant).toEqual({
            value: 'outline',
            reason: 'provider',
            origin: 'application',
        });
        expect(pane.input).toMatchObject({ value: false, reason: 'input' });
    });

    it('preserves false, zero and empty defaults without writing a synthetic query change', async () => {
        TestBed.configureTestingModule({
            providers: [
                provideUiTableDefaults({ density: 'compact' }),
                provideUiDataTableDefaults({ searchable: false, pageSize: 0, emptyText: '' }),
            ],
        });
        const fixture = TestBed.createComponent(UiDataTableComponent<string>);
        const root: HTMLElement = fixture.nativeElement;
        const changes: unknown[] = [];
        const subscription = fixture.componentInstance.query.subscribe((query) =>
            changes.push(query),
        );
        onTestFinished(() => subscription.unsubscribe());
        fixture.componentRef.setInput('rowKey', (row: string): string => row);
        fixture.componentRef.setInput('rows', ['First', 'Second']);
        fixture.componentRef.setInput('columns', [
            { id: 'label', header: 'Label', value: (row: string): string => row },
        ]);
        await fixture.whenStable();
        expect(root.querySelector('table')?.getAttribute('data-density')).toBe('compact');
        expect(root.querySelector('input[type="search"]')).toBeNull();
        expect(root.querySelector('nav')).toBeNull();
        expect(fixture.componentInstance.emptyText()).toBe('');
        fixture.componentRef.setInput('searchable', true);
        fixture.componentRef.setInput('query', { pageSize: 1 });
        await fixture.whenStable();
        expect(root.querySelector('input[type="search"]')).not.toBeNull();
        expect(root.querySelector('nav')).not.toBeNull();
        expect(changes).toEqual([]);
    });
});

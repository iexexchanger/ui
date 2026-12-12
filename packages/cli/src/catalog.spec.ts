import { readFileSync } from 'node:fs';
import { asIexUiRegistry } from '@iexexchanger/iex-ui-schema';
import { expect, it } from 'vitest';
import { searchItems } from './registry';

const registry = asIexUiRegistry(JSON.parse(readFileSync('registry/registry.json', 'utf8')));

it.each([
    ['select', 'select'],
    ['Выпадающий список', 'select'],
    ['кнопка', 'button'],
    ['ТАБЛИЦА', 'table'],
    ['файл', 'file-picker'],
    ['autocomplete', 'combobox'],
    ['date range', 'range-calendar'],
    ['date_picker', 'date-picker'],
    ['combobx', 'combobox'],
    ['button[uiButton]', 'button'],
    ['uiButton', 'button'],
    ['[uiButton]', 'button'],
    ['uiButtonGroup', 'button-group'],
])('ranks the best match for %s first', (query, name) => {
    expect(searchItems(registry, query)[0]?.name).toBe(name);
});

it('checks that each family has a distinct description, synonyms, and alternatives', () => {
    for (const item of registry.items.filter((entry) => entry.type === 'registry:ui')) {
        expect(item.description).not.toContain('Angular UI primitive');
        expect(item.meta?.['aliases']).toEqual(expect.arrayContaining([expect.any(String)]));
        const alternatives = item.meta?.['alternatives'];
        expect(Array.isArray(alternatives)).toBe(true);
        if (Array.isArray(alternatives)) {
            for (const name of alternatives) {
                expect(registry.items.some((candidate) => candidate.name === name)).toBe(true);
                expect(name).not.toBe(item.name);
            }
        }
    }
    expect(searchItems(registry, '  ')).toEqual(registry.items);
    expect(searchItems(registry, 'zzzzzzzzzz')).toEqual([]);
});

/**
 * Check every edge, including the calendar compatibility entry point, so a new transitive import
 * cannot reintroduce a cycle.
 */
it('keeps the graph acyclic and both calendars independently installable', async () => {
    const { registryCycles } = await import('./diagnostics');
    expect(registryCycles(registry.items)).toEqual([]);
    const range = registry.items.find((item) => item.name === 'range-calendar');
    expect(range?.registryDependencies).toContain('calendar-primitive');
    const calendar = registry.items.find((item) => item.name === 'calendar');
    expect(calendar?.registryDependencies).toContain('range-calendar');
    const primitive = registry.items.find((item) => item.name === 'calendar-primitive');
    expect(primitive?.files.map((file) => file.target)).toContain('components/calendar/calendar.component.ts');
    expect(primitive?.files.map((file) => file.target)).not.toContain('components/calendar/public-api.ts');
});

it('ships both ways to open Dialog with only Angular and RxJS dependencies', () => {
    const item = registry.items.find((entry) => entry.name === 'dialog');
    expect(item?.dependencies).toEqual(['@angular/cdk', '@angular/common', '@angular/core', 'rxjs']);
    expect(item?.files.map((file) => file.target)).toEqual(expect.arrayContaining([
        'components/dialog/dialog-overlay-container.component.ts',
        'components/dialog/dialog-content.component.ts',
    ]));
});

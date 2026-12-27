import { ChangeDetectionStrategy, Component, type TemplateRef, ViewChild } from '@angular/core';
import { provideUi } from '@ui/components/drawer';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import {
    UiDataTableComponent,
    type UiDataTableColumn,
    type UiDataTableHeaderContext,
    type UiDataTableQuery,
} from '@ui/components/data-table';

/**
 * Exercise nested row data and numeric column keys.
 */
interface Item {
    readonly id: number;
    readonly name: string;
    readonly order: { readonly count: number };
}

const rows: readonly Item[] = [
    { id: 1, name: 'Груша', order: { count: 10 } },
    { id: 2, name: 'Яблоко', order: { count: 2 } },
    { id: 3, name: 'Гранат', order: { count: 2 } },
    { id: 4, name: 'Манго', order: { count: 21 } },
];
const columns: readonly UiDataTableColumn<Item>[] = [
    { id: 'name', header: 'Название', value: (row) => row.name },
    { id: 'count', header: 'Количество', value: (row) => row.order.count, align: 'numeric' },
];

/**
 * Supply a header from the consumer's view. The table provides the current sort direction so the
 * template needs no separate state.
 */
@Component({
    template: `
        <ng-template #header let-field let-direction="direction" let-canHide="canHide">
            <span
                data-test="heading"
                [attr.data-hideable]="canHide"
                [textContent]="field.header + ' · ' + (direction ?? 'нет')"
            ></span>
        </ng-template>
    `,
})
class HeaderExample {
    @ViewChild('header', { static: true })
    header?: TemplateRef<UiDataTableHeaderContext<Item>>;
}

/**
 * Create consistently keyed records to test virtual scrolling, search indexing, and updates on a
 * large page.
 *
 * @returns An independent set of 5,000 rows with zero-based keys.
 */
function createVirtualRows(): readonly Item[] {
    return Array.from({ length: 5000 }, (_, id) => ({
        id,
        name: 'Строка ' + id,
        order: { count: id },
    }));
}

/**
 * Render a table with predictable pagination and return DOM helpers.
 *
 * @param query Initial options shared by local and server modes.
 */
async function createTable(query: UiDataTableQuery = { pageSize: 2 }) {
    const fixture = TestBed.createComponent(UiDataTableComponent<Item>);
    const root: HTMLElement = fixture.nativeElement;
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('columns', columns);
    fixture.componentRef.setInput('rowKey', (row: Item): number => row.id);
    fixture.componentRef.setInput('aria-label', 'Каталог');
    fixture.componentRef.setInput('query', query);
    await fixture.whenStable();

    /**
     * Report the exact missing control instead of relying on a type assertion.
     */
    function find<T extends HTMLElement = HTMLElement>(selector: string): T {
        const element = root.querySelector<T>(selector);
        if (!element) {
            throw new Error('No table element matches ' + selector);
        }
        return element;
    }

    /**
     * Read row keys in page order, excluding virtual spacers.
     */
    function visible(): string[] {
        return Array.from(
            root.querySelectorAll('tbody [data-row-key]'),
            (row) => row.getAttribute('data-row-key') ?? '',
        );
    }

    /**
     * Edit the field through the DOM to exercise zoneless notifications.
     */
    async function enter(selector: string, value: string): Promise<void> {
        const field = find<HTMLInputElement>(selector);
        field.value = value;
        field.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
    }

    /**
     * Wait for the displayed page to update after an action.
     */
    async function click(selector: string): Promise<void> {
        find(selector).click();
        await fixture.whenStable();
    }

    return { fixture, root, find, visible, enter, click };
}

/**
 * Exercise the public opt-in attribute using the same page as a manually configured table.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiDataTableComponent],
    template: `
        <ui-data-table
            virtualPolicy="auto"
            [rows]="rows"
            [columns]="columns"
            [rowKey]="key"
            [query]="{ pageSize: 0 }"
        />
    `,
})
class AutomaticTable {
    readonly rows = createVirtualRows().slice(0, 200);
    readonly columns = columns;

    /**
     * Keep virtual items stable across updates.
     */
    readonly key = (row: Item): number => row.id;
}

describe('Data Table', () => {
    it('windows a large plain page when the profile and table both allow it', async () => {
        TestBed.configureTestingModule({
            providers: provideUi({ performance: { mode: 'performance' } }),
        });
        const fixture = TestBed.createComponent(AutomaticTable);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const mounted = root.querySelectorAll('tbody [data-row-key]').length;
        expect(mounted).toBeGreaterThan(0);
        expect(mounted).toBe(13);
    });

    it('retains full pages for templates, compact cards and small result sets', async () => {
        const header = TestBed.createComponent(HeaderExample);
        await header.whenStable();
        const template = header.componentInstance.header;
        if (!template) throw new Error('Missing custom header.');
        const { fixture, visible } = await createTable({ pageSize: 0 });
        const data = createVirtualRows().slice(0, 100);
        fixture.componentRef.setInput('rows', data);
        await fixture.whenStable();
        expect(visible()).toHaveLength(100);
        fixture.componentRef.setInput('virtualPolicy', 'auto');
        await fixture.whenStable();
        expect(visible()).toHaveLength(13);
        fixture.componentRef.setInput('columns', [{ ...columns[0], headerCell: template }]);
        await fixture.whenStable();
        expect(visible()).toHaveLength(100);
        fixture.componentRef.setInput('columns', [{ ...columns[0], mobileRole: 'title' }]);
        await fixture.whenStable();
        expect(visible()).toHaveLength(100);
        fixture.componentRef.setInput('columns', columns);
        fixture.componentRef.setInput('query', { pageSize: 99 });
        await fixture.whenStable();
        expect(visible()).toHaveLength(99);
    });

    it('honors an explicit virtual window when the profile disables automatic windows', async () => {
        TestBed.configureTestingModule({
            providers: provideUi({ performance: { virtualization: false } }),
        });
        const { fixture, visible } = await createTable({ pageSize: 0 });
        fixture.componentRef.setInput('rows', createVirtualRows().slice(0, 100));
        fixture.componentRef.setInput('virtualPolicy', 'auto');
        await fixture.whenStable();
        expect(visible()).toHaveLength(100);
        fixture.componentRef.setInput('virtual', true);
        await fixture.whenStable();
        expect(visible()).toHaveLength(13);
    });

    it('preserves native semantics, numeric ordering, and the relative order of equal values', async () => {
        const { visible, find, click, fixture } = await createTable();
        expect(find('table').getAttribute('aria-label')).toBe('Каталог');
        expect(visible()).toEqual(['1', '2']);
        expect(find('td[data-column=count]').classList.contains('tabular-nums')).toBe(true);
        await click('th[data-column=count] button');
        expect(find('th[data-column=count]').getAttribute('aria-sort')).toBe('ascending');
        expect(visible()).toEqual(['2', '3']);
        await click('th[data-column=count] button');
        expect(visible()).toEqual(['4', '1']);
        expect(find('th[data-column=count]').getAttribute('aria-sort')).toBe('descending');
        await click('th[data-column=count] button');
        expect(visible()).toEqual(['1', '2']);
        await click('[data-slot=data-table-next]');
        expect(visible()).toEqual(['3', '4']);
        expect(find<HTMLButtonElement>('[data-slot=data-table-next]').disabled).toBe(true);
        fixture.componentRef.setInput('rows', rows.slice(0, 1));
        await fixture.whenStable();
        expect(visible()).toEqual(['1']);
        expect(rows.map((row) => row.id)).toEqual([1, 2, 3, 4]);
    });

    it('navigates to the first and last pages and keeps a valid current page size', async () => {
        const { fixture, visible, find, click } = await createTable({ pageSize: 1 });
        const first = find<HTMLButtonElement>('[data-slot=data-table-first]');
        const last = find<HTMLButtonElement>('[data-slot=data-table-last]');
        expect(first.disabled).toBe(true);
        await click('[data-slot=data-table-last]');
        expect(visible()).toEqual(['4']);
        expect(last.disabled).toBe(true);
        await click('[data-slot=data-table-first]');
        expect(visible()).toEqual(['1']);
        fixture.componentRef.setInput('pageSizeOptions', [3, 2, 0, 2, -10, 0.5, Infinity]);
        await fixture.whenStable();
        const size = find<HTMLSelectElement>('nav select');
        expect(Array.from(size.options, (option) => option.value)).toEqual(['1', '2', '3']);
        await click('[data-slot=data-table-last]');
        size.value = '3';
        size.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(visible()).toEqual(['1', '2', '3']);
        expect(size.value).toBe('3');
        expect(fixture.componentInstance.query()).toEqual({ pageSize: 3, page: 1 });
        fixture.componentRef.setInput('total', 31);
        await fixture.whenStable();
        await click('[data-slot=data-table-last]');
        expect(fixture.componentInstance.query().page).toBe(11);
        fixture.componentRef.setInput('loading', true);
        await fixture.whenStable();
        expect(first.disabled).toBe(true);
        expect(last.disabled).toBe(true);
        expect(size.disabled).toBe(true);
    });

    it('combines global search and column filters before pagination and resets the page', async () => {
        const { visible, enter, fixture, root } = await createTable({ pageSize: 2, page: 2 });
        fixture.componentRef.setInput('columnFilters', true);
        fixture.componentRef.setInput('emptyText', 'Ничего не найдено');
        await fixture.whenStable();
        await enter('[data-slot=data-table-search]', ' ГР ');
        expect(visible()).toEqual(['1', '3']);
        expect(fixture.componentInstance.query().page).toBe(1);
        await enter('[data-filter=count]', '2');
        expect(visible()).toEqual(['3']);
        await enter('[data-filter=count]', '99');
        expect(visible()).toEqual([]);
        expect(root.textContent).toContain('Ничего не найдено');
        await enter('[data-filter=count]', '');
        expect(visible()).toEqual(['1', '3']);
    });

    /**
     * Resyncing the external filter and search field must preserve the page and avoid resending
     * unchanged criteria to the server.
     */
    it('keeps the page when the user reenters the current search criteria', async () => {
        const query: UiDataTableQuery = {
            page: 2,
            pageSize: 2,
            search: 'гр',
            filters: { name: 'г' },
        };
        const { fixture, enter } = await createTable(query);
        fixture.componentRef.setInput('total', 5);
        await fixture.whenStable();
        const table = fixture.componentInstance;
        const changed = vi.fn();
        const subscription = table.query.subscribe(changed);
        onTestFinished(() => subscription.unsubscribe());
        table.changeFilter('name', 'г');
        await fixture.whenStable();
        table.changeFilter('count', '');
        await fixture.whenStable();
        await enter('[data-slot=data-table-search]', 'гр');
        expect(changed).not.toHaveBeenCalled();
        expect(table.query()).toEqual(query);

        table.changeFilter('name', '');
        await fixture.whenStable();
        expect(changed).toHaveBeenCalledExactlyOnceWith({ ...query, filters: {}, page: 1 });
    });

    /**
     * External forms may serialize blank fields as empty strings. Syncing a blank field should
     * preserve the current page.
     */
    it('keeps the page when a form resends an empty filter', async () => {
        const { fixture, visible } = await createTable({
            page: 2,
            pageSize: 2,
            filters: { count: '' },
        });
        const table = fixture.componentInstance;
        const changed = vi.fn();
        const subscription = table.query.subscribe(changed);
        onTestFinished(() => subscription.unsubscribe());
        expect(visible()).toEqual(['3', '4']);

        table.changeFilter('count', '');
        await fixture.whenStable();
        expect(visible()).toEqual(['3', '4']);
        expect(changed).not.toHaveBeenCalled();

        table.changeFilter('count', '2');
        await fixture.whenStable();
        expect(visible()).toEqual(['2', '3']);
        expect(changed).toHaveBeenCalledExactlyOnceWith({
            page: 1,
            pageSize: 2,
            filters: { count: '2' },
        });
    });

    it('sends a single server request and skips local processing of the returned page', async () => {
        const { fixture, visible, click, enter, find } = await createTable({
            pageSize: 2,
            page: 2,
        });
        fixture.componentRef.setInput('rows', rows.slice(2));
        fixture.componentRef.setInput('total', 100);
        await fixture.whenStable();
        const changed = vi.fn();
        const subscription = fixture.componentInstance.query.subscribe(changed);
        onTestFinished(() => subscription.unsubscribe());
        expect(visible()).toEqual(['3', '4']);
        await click('[data-slot=data-table-next]');
        expect(changed).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ page: 3, pageSize: 2 }),
        );
        await enter('[data-slot=data-table-search]', 'нет совпадений');
        expect(changed).toHaveBeenLastCalledWith(
            expect.objectContaining({ page: 1, search: 'нет совпадений' }),
        );
        await click('th[data-column=name] button');
        expect(changed).toHaveBeenCalledTimes(3);
        expect(changed).toHaveBeenLastCalledWith(
            expect.objectContaining({
                sort: { id: 'name', direction: 'asc' },
            }),
        );
        expect(visible()).toEqual(['3', '4']);
        expect(find('table').getAttribute('aria-rowcount')).toBe('101');
        fixture.componentRef.setInput('loading', true);
        await fixture.whenStable();
        expect(find('table').getAttribute('aria-busy')).toBe('true');
    });

    it('selects only enabled rows on the current page and preserves other keys', async () => {
        const { fixture, click, find } = await createTable();
        fixture.componentRef.setInput('selectionMode', 'multiple');
        fixture.componentRef.setInput('rowDisabled', (row: Item): boolean => row.id === 4);
        fixture.componentRef.setInput('selectedKeys', [99]);
        await fixture.whenStable();
        await click('[data-row-key="2"] input');
        expect(find<HTMLInputElement>('th input[type=checkbox]').indeterminate).toBe(true);
        await click('th input[type=checkbox]');
        expect(fixture.componentInstance.selectedKeys()).toEqual([99, 2, 1]);
        await click('[data-slot=data-table-next]');
        await click('th input[type=checkbox]');
        expect(fixture.componentInstance.selectedKeys()).toEqual([99, 2, 1, 3]);
        expect(find<HTMLInputElement>('[data-row-key="4"] input').disabled).toBe(true);
        await click('th input[type=checkbox]');
        expect(fixture.componentInstance.selectedKeys()).toEqual([99, 2, 1]);
        fixture.componentRef.setInput('selectionMode', 'single');
        await fixture.whenStable();
        await click('[data-row-key="3"] input');
        expect(fixture.componentInstance.selectedKeys()).toEqual([3]);
    });

    it('counts selected rows across filtered results locally and only on the returned page in server mode', async () => {
        const { fixture, click, find, enter } = await createTable({ pageSize: 1 });
        fixture.componentRef.setInput('selectionMode', 'multiple');
        fixture.componentRef.setInput('selectedKeys', [1, 2, 3, 99]);
        await fixture.whenStable();
        const summary = find('[data-slot=data-table-selection]');
        expect(summary.textContent?.trim()).toBe('Выбрано строк 3 из 4');
        await enter('[data-slot=data-table-search]', 'гр');
        expect(summary.textContent?.trim()).toBe('Выбрано строк 2 из 2');
        await click('[data-slot=data-table-next]');
        await click('th input[type=checkbox]');
        expect(summary.textContent?.trim()).toBe('Выбрано строк 1 из 2');
        expect(fixture.componentInstance.selectedKeys()).toEqual([1, 2, 99]);
        fixture.componentRef.setInput('rows', rows.slice(1, 2));
        fixture.componentRef.setInput('total', 500);
        await fixture.whenStable();
        expect(summary.textContent?.trim()).toBe('Выбрано на странице 1 из 1');
    });

    it('shows compact pagination with a localized summary and no page size control', async () => {
        const { fixture, click, find, root } = await createTable();
        fixture.componentRef.setInput('selectionMode', 'multiple');
        fixture.componentRef.setInput('labels', {
            selectionSummary: (count: number, total: number): string => count + ' / ' + total,
        });
        await fixture.whenStable();
        const summary = find('[data-slot=data-table-selection]');
        fixture.componentRef.setInput('simplePagination', true);
        await fixture.whenStable();
        expect(root.querySelector('nav select')).toBeNull();
        expect(root.querySelectorAll('nav button')).toHaveLength(2);
        await click('th input[type=checkbox]');
        await click('[data-slot=data-table-next]');
        expect(summary.textContent?.trim()).toBe('2 / 4');
        expect(find<HTMLButtonElement>('[data-slot=data-table-previous]').disabled).toBe(false);
    });

    it('localizes built-in filter labels and keeps headers available for sorting', async () => {
        const { fixture, find, enter } = await createTable();
        fixture.componentRef.setInput('labels', { filter: 'Найти' });
        fixture.componentRef.setInput('columnFilters', true);
        await fixture.whenStable();
        const filter = find<HTMLInputElement>('[data-filter=name]');
        expect(filter.placeholder).toBe('Найти');
        expect(filter.getAttribute('aria-label')).toBe('Найти Название');
        await enter('[data-filter=name]', 'Гранат');
        expect(find('th[data-column=name] button').textContent?.trim()).toBe('Название');
        expect(fixture.componentInstance.query().filters).toEqual({ name: 'Гранат' });
    });

    it('closes settings on Escape, restores focus, and keeps changes', async () => {
        const { find, click, fixture } = await createTable();
        await click('summary');
        const panel = find<HTMLDetailsElement>('details');
        expect(panel.open).toBe(true);
        await click('[data-visibility=count]');
        const control = find<HTMLInputElement>('[data-resize=count]');
        control.focus();
        const escape = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        control.dispatchEvent(escape);
        await fixture.whenStable();
        expect(panel.open).toBe(false);
        expect(escape.defaultPrevented).toBe(true);
        expect(find('summary')).toBe(document.activeElement);
        await click('summary');
        expect(find<HTMLInputElement>('[data-visibility=count]').checked).toBe(false);
    });

    it('leaves room to scroll and keeps columns pinned as the viewport widens', async () => {
        const { fixture, find } = await createTable();
        const viewport = find('ui-table-container');
        const width = vi.spyOn(viewport, 'clientWidth', 'get').mockReturnValue(254);
        onTestFinished(() => width.mockRestore());
        const state = [
            { id: 'name', width: 208, pin: 'start' },
            { id: 'count', width: 80, pin: 'end' },
        ] as const;
        fixture.componentRef.setInput('selectionMode', 'multiple');
        fixture.componentRef.setInput('columnState', state);
        await fixture.whenStable();
        expect(find('th[data-column=name]').style.insetInlineStart).toBe('');
        expect(find('td[data-column=count]').style.insetInlineEnd).toBe('0px');
        expect(viewport.style.scrollPaddingInlineStart).toBe('48px');
        expect(viewport.style.scrollPaddingInlineEnd).toBe('80px');
        expect(fixture.componentInstance.columnState()).toEqual(state);

        fixture.componentRef.setInput('columnState', []);
        await fixture.whenStable();
        width.mockReturnValue(640);
        fixture.componentRef.setInput('columnState', state);
        await fixture.whenStable();
        expect(find('td[data-column=name]').style.insetInlineStart).toBe('48px');
        expect(find('th[data-column=count]').style.insetInlineEnd).toBe('0px');
    });

    it('keeps focus on the moved column and undoes the last reorder from its move button', async () => {
        const { fixture, click, find } = await createTable();
        await click('summary');
        find('[data-move-before=count]').focus();
        await click('[data-move-before=count]');
        const next = find('[data-move-after=count]');
        expect(document.activeElement).toBe(next);
        expect(find('thead th').getAttribute('data-column')).toBe('count');
        const undo = new KeyboardEvent('keydown', {
            key: 'z',
            ctrlKey: true,
            cancelable: true,
            bubbles: true,
        });
        next.dispatchEvent(undo);
        await fixture.whenStable();
        expect(undo.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(find('[data-move-before=count]'));
        expect(find('thead th').getAttribute('data-column')).toBe('name');
    });

    it('reorders, resizes, pins, and hides columns while keeping at least one visible', async () => {
        const { fixture, click, enter, find } = await createTable();
        await click('summary');
        await click('[data-move-before=count]');
        expect(find('thead th').getAttribute('data-column')).toBe('count');
        await enter('[data-resize=count]', '224');
        expect(find('col[data-column=count]').style.width).toBe('224px');
        const pin = find<HTMLSelectElement>('[data-pin=count]');
        pin.value = 'end';
        pin.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(find('thead th').getAttribute('data-column')).toBe('name');
        expect(find('td[data-column=count]').style.insetInlineEnd).toBe('0px');
        await click('[data-visibility=name]');
        expect(find('thead th').getAttribute('data-column')).toBe('count');
        expect(find<HTMLInputElement>('[data-visibility=count]').disabled).toBe(true);
        await click('[data-visibility=name]');
        expect(find('thead th').getAttribute('data-column')).toBe('name');
        expect(columns[1].width).toBeUndefined();
    });

    it('keeps required columns visible when restoring settings or changing visibility', async () => {
        const { fixture, click, find, root } = await createTable();
        fixture.componentRef.setInput('columns', [columns[0], { ...columns[1], hideable: false }]);
        fixture.componentRef.setInput('columnState', [
            { id: 'name', width: 231 },
            { id: 'count', hidden: true, pin: 'end', width: 104 },
        ]);
        await fixture.whenStable();
        expect(root.querySelector('th[data-column=count]')).not.toBeNull();
        await click('summary');
        expect(find<HTMLInputElement>('[data-visibility=count]').disabled).toBe(true);
        await click('[data-visibility=name]');
        expect(root.querySelector('th[data-column=name]')).toBeNull();
        expect(find('th[data-column=count]').textContent).toContain('Количество');
        expect(fixture.componentInstance.columnState()).toContainEqual({
            id: 'count',
            hidden: false,
            width: 104,
            pin: 'end',
        });
    });

    it('shares table state with custom headers and column controls', async () => {
        const host = TestBed.createComponent(HeaderExample);
        await host.whenStable();
        const { fixture, find, visible, root } = await createTable({ page: 2, pageSize: 2 });
        const table = fixture.componentInstance;
        fixture.componentRef.setInput('columns', [
            { ...columns[0], hideable: false, sortable: false },
            { ...columns[1], headerCell: host.componentInstance.header },
        ]);
        fixture.componentRef.setInput('columnState', [{ id: 'count', width: 146, pin: 'end' }]);
        await fixture.whenStable();
        const heading = find('th[data-column=count] [data-test=heading]');
        expect(heading.textContent).toBe('Количество · нет');
        expect(heading.getAttribute('data-hideable')).toBe('true');
        expect(table.columnOptions()).toEqual([
            { id: 'count', header: 'Количество', visible: true, disabled: false },
        ]);
        const changed = vi.fn();
        const subscription = table.query.subscribe(changed);
        onTestFinished(() => subscription.unsubscribe());
        table.setSort('count', 'desc');
        await fixture.whenStable();
        expect(heading.textContent).toBe('Количество · descending');
        expect(visible()).toEqual(['4', '1']);
        expect(changed).toHaveBeenCalledExactlyOnceWith({
            pageSize: 2,
            page: 1,
            sort: { id: 'count', direction: 'desc' },
        });
        table.setSort('name', 'asc');
        table.setSort('count', 'desc');
        await fixture.whenStable();
        expect(changed).toHaveBeenCalledTimes(1);
        table.setColumnVisible('name', false);
        table.setColumnVisible('count', false);
        await fixture.whenStable();
        expect(root.querySelector('th[data-column=count]')).toBeNull();
        expect(find('th[data-column=name]').textContent).toContain('Название');
        expect(table.columnOptions()[0].visible).toBe(false);
        expect(table.columnState()).toContainEqual({
            id: 'count',
            hidden: true,
            pin: 'end',
            width: 146,
        });
        table.setColumnVisible('count', true);
        table.setSort('count', null);
        await fixture.whenStable();
        expect(visible()).toEqual(['1', '2']);
        expect(find('th[data-column=count]').hasAttribute('aria-sort')).toBe(false);
        table.changeFilter('name', 'груша');
        await fixture.whenStable();
        expect(visible()).toEqual(['1']);
        fixture.componentRef.setInput('columns', [
            { ...columns[1], headerCell: host.componentInstance.header },
        ]);
        await fixture.whenStable();
        expect(find('[data-test=heading]').getAttribute('data-hideable')).toBe('false');
        expect(table.columnOptions()[0].disabled).toBe(true);
        table.setColumnVisible('count', false);
        await fixture.whenStable();
        expect(find('th[data-column=count]').textContent).toContain('Количество');
    });

    it('avoids rereading cells on horizontal scroll or vertical movement within a row', async () => {
        const { fixture, find } = await createTable({ pageSize: 0 });
        const read = vi.fn((row: Item): string => row.name);
        fixture.componentRef.setInput('columns', [{ id: 'name', header: 'Название', value: read }]);
        fixture.componentRef.setInput('virtual', true);
        await fixture.whenStable();
        const viewport = find('ui-table-container');
        expect(read).toHaveBeenCalled();
        read.mockClear();
        viewport.scrollLeft = 64;
        viewport.dispatchEvent(new Event('scroll'));
        await fixture.whenStable();
        viewport.scrollTop = 12;
        viewport.dispatchEvent(new Event('scroll'));
        await fixture.whenStable();
        expect(read).not.toHaveBeenCalled();

        fixture.componentRef.setInput('virtual', false);
        await fixture.whenStable();
        read.mockClear();
        viewport.scrollTop = 200;
        viewport.dispatchEvent(new Event('scroll'));
        await fixture.whenStable();
        expect(read).not.toHaveBeenCalled();
    });

    it('reserves height only for the current virtual page as the visible rows change', async () => {
        const { fixture, find } = await createTable({ pageSize: 10 });
        const body = find('tbody');
        expect(body.style.height).toBe('');
        fixture.componentRef.setInput('rows', createVirtualRows());
        fixture.componentRef.setInput('virtual', true);
        await fixture.whenStable();
        expect(body.style.height).toBe('400px');
        fixture.componentRef.setInput('query', { pageSize: 0 });
        await fixture.whenStable();
        expect(body.style.height).toBe('200000px');
        const viewport = find('ui-table-container');
        viewport.scrollTop = 199757;
        viewport.dispatchEvent(new Event('scroll'));
        await fixture.whenStable();
        expect(body.style.height).toBe('200000px');
        fixture.componentRef.setInput('rows', rows);
        await fixture.whenStable();
        expect(body.style.height).toBe('160px');
        fixture.componentRef.setInput('virtual', false);
        await fixture.whenStable();
        expect(body.style.height).toBe('');
    });

    it('bounds the DOM for 5,000 rows, exposes the actual row index, and resets scrolling after search', async () => {
        const { fixture, visible, find, enter } = await createTable({ pageSize: 0 });
        const values = Array.from({ length: 5000 }, (_, index) => ({
            id: index + 1,
            name: 'Строка ' + (index + 1),
            order: { count: index },
        }));
        fixture.componentRef.setInput('rows', values);
        fixture.componentRef.setInput('virtual', true);
        fixture.componentRef.setInput('viewportHeight', 240);
        await fixture.whenStable();
        expect(visible().length).toBeLessThan(20);
        expect(visible()[0]).toBe('1');
        const viewport = find('ui-table-container');
        viewport.scrollTop = 40000;
        viewport.dispatchEvent(new Event('scroll'));
        await fixture.whenStable();
        expect(visible().length).toBeLessThan(20);
        expect(visible()).toContain('1001');
        expect(find('[data-row-key="1001"]').getAttribute('aria-rowindex')).toBe('1002');
        await enter('[data-slot=data-table-search]', 'Строка 5000');
        expect(visible()).toEqual(['5000']);
        expect(viewport.scrollTop).toBe(0);
    });

    /**
     * When data updates on the same page, keep row keys and scroll position but refresh row content
     * and availability.
     */
    it('preserves the virtual window when data updates with unchanged keys', async () => {
        const { fixture, visible, find } = await createTable({ pageSize: 0 });
        const values = createVirtualRows();
        fixture.componentRef.setInput('rows', values);
        fixture.componentRef.setInput('virtual', true);
        fixture.componentRef.setInput('selectionMode', 'multiple');
        await fixture.whenStable();
        const viewport = find('ui-table-container');
        viewport.scrollTop = 40007;
        viewport.dispatchEvent(new Event('scroll'));
        await fixture.whenStable();
        const current = find('[data-row-key="1000"]');
        fixture.componentRef.setInput(
            'rows',
            values.map((row) => ({ ...row, name: 'Новое ' + row.id })),
        );
        await fixture.whenStable();
        expect(viewport.scrollTop).toBe(40007);
        expect(find('[data-row-key="1000"]')).toBe(current);
        expect(current.textContent).toContain('Новое 1000');
        expect(visible().length).toBeLessThan(20);
        fixture.componentRef.setInput('rows', values.slice(0, 1));
        await fixture.whenStable();
        expect(visible()).toEqual(['0']);
        expect(viewport.scrollTop).toBe(0);
    });

    /**
     * Row availability is independent of the search index. A permission change should avoid
     * rereading all records or scrolling back to the top.
     */
    it('updates disabled rows without reindexing or moving the filtered window', async () => {
        const { fixture, find, click, visible } = await createTable({
            pageSize: 0,
            search: 'строка',
        });
        const read = vi.fn((row: Item): string => row.name);
        const values = createVirtualRows();
        fixture.componentRef.setInput('rows', values);
        fixture.componentRef.setInput('columns', [{ id: 'name', header: 'Название', value: read }]);
        fixture.componentRef.setInput('virtual', true);
        fixture.componentRef.setInput('selectionMode', 'multiple');
        await fixture.whenStable();
        const viewport = find('ui-table-container');
        viewport.scrollTop = 40000;
        viewport.dispatchEvent(new Event('scroll'));
        await fixture.whenStable();
        read.mockClear();
        const disabled = vi.fn((row: Item): boolean => row.id !== 1001);
        fixture.componentRef.setInput('rowDisabled', disabled);
        await fixture.whenStable();
        expect(read.mock.calls.length).toBeLessThan(100);
        expect(viewport.scrollTop).toBe(40000);
        expect(visible()).toContain('1000');
        expect(find<HTMLInputElement>('[data-row-key="1000"] input').disabled).toBe(true);
        disabled.mockClear();
        await click('th input[type=checkbox]');
        expect(fixture.componentInstance.selectedKeys()).toEqual([1001]);
        viewport.scrollTop = 40120;
        viewport.dispatchEvent(new Event('scroll'));
        await fixture.whenStable();
        expect(disabled).not.toHaveBeenCalled();
    });

    /**
     * External mode changes emit no user events. Explicitly clearing the only selected row should
     * leave the selection empty.
     */
    it('enforces single selection for existing selections and deselection', async () => {
        const { fixture, root, click, find } = await createTable({ pageSize: 0 });
        fixture.componentRef.setInput('selectionMode', 'multiple');
        fixture.componentRef.setInput('selectedKeys', [2, 1, 3]);
        await fixture.whenStable();
        expect(root.querySelectorAll('[data-selected]')).toHaveLength(3);
        fixture.componentRef.setInput('selectionMode', 'single');
        await fixture.whenStable();
        expect(root.querySelectorAll('[data-selected]')).toHaveLength(1);
        expect(find<HTMLInputElement>('[data-row-key="2"] input').checked).toBe(true);
        expect(fixture.componentInstance.selectedKeys()).toEqual([2, 1, 3]);
        await click('[data-row-key="2"] input');
        expect(fixture.componentInstance.selectedKeys()).toEqual([]);
    });

    /**
     * Changing the column definition disables sorting immediately. The accessible header
     * description should reflect the actual row order.
     */
    it('clears aria-sort when local sorting is disabled for a column', async () => {
        const { fixture, visible, find } = await createTable({
            pageSize: 0,
            sort: { id: 'count', direction: 'asc' },
        });
        expect(visible()).toEqual(['2', '3', '1', '4']);
        fixture.componentRef.setInput('columns', [columns[0], { ...columns[1], sortable: false }]);
        await fixture.whenStable();
        expect(visible()).toEqual(['1', '2', '3', '4']);
        expect(find('th[data-column=count]').hasAttribute('aria-sort')).toBe(false);
    });

    /**
     * Ignore delayed checkbox events from the previous page while the owner loads the next batch.
     */
    it('ignores bulk selection changes while the server loads rows', async () => {
        const { fixture, find } = await createTable();
        fixture.componentRef.setInput('selectionMode', 'multiple');
        fixture.componentRef.setInput('total', 100);
        fixture.componentRef.setInput('selectedKeys', [99]);
        await fixture.whenStable();
        const selectPage = find<HTMLInputElement>('th input[type=checkbox]');
        const changed = vi.fn();
        const subscription = fixture.componentInstance.selectedKeys.subscribe(changed);
        onTestFinished(() => subscription.unsubscribe());
        fixture.componentRef.setInput('loading', true);
        await fixture.whenStable();
        expect(selectPage.disabled).toBe(true);
        selectPage.dispatchEvent(new Event('change', { bubbles: true }));
        await fixture.whenStable();
        expect(changed).not.toHaveBeenCalled();
        expect(fixture.componentInstance.selectedKeys()).toEqual([99]);
    });

    /**
     * A parent may resend the current query in new objects. Equivalent parameters should preserve
     * the page and avoid sorting all rows again.
     */
    it('keeps position and skips sorting for equivalent filters and sort direction', async () => {
        const query: UiDataTableQuery = {
            pageSize: 0,
            filters: { name: 'строка' },
            sort: { id: 'name', direction: 'asc' },
        };
        const { fixture, find, visible } = await createTable(query);
        const compare = vi.fn((left: Item, right: Item) => left.id - right.id);
        const values = createVirtualRows();
        fixture.componentRef.setInput('columns', [{ ...columns[0], compare }]);
        fixture.componentRef.setInput('rows', values);
        fixture.componentRef.setInput('virtual', true);
        await fixture.whenStable();
        const viewport = find('ui-table-container');
        viewport.scrollTop = 40000;
        viewport.dispatchEvent(new Event('scroll'));
        await fixture.whenStable();
        expect(compare).toHaveBeenCalled();
        compare.mockClear();
        fixture.componentRef.setInput('query', structuredClone(query));
        await fixture.whenStable();
        expect(compare).not.toHaveBeenCalled();
        expect(viewport.scrollTop).toBe(40000);
        expect(visible()).toContain('1000');
        fixture.componentRef.setInput('query', { ...query, filters: { name: 'строка 7' } });
        await fixture.whenStable();
        expect(visible()[0]).toBe('7');
        expect(viewport.scrollTop).toBe(0);
    });
});

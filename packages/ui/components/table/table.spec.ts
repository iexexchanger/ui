import { Component, PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiTableDirective,
    UiTableHeaderDirective,
    UiTableBodyDirective,
    UiTableFooterDirective,
    UiTableRowDirective,
    UiTableHeadDirective,
    UiTableCellDirective,
    UiTableCaptionDirective,
    UiTableContainerComponent,
} from '@ui/components/table';
import type { UiTableDensity } from '@ui/components/table';

/**
 * Use a native table to check projection, the caption, and consumer attributes. The host owns the
 * header button. The primitive leaves sorting and event handling to the host.
 */
@Component({
    imports: [
        UiTableDirective,
        UiTableHeaderDirective,
        UiTableBodyDirective,
        UiTableFooterDirective,
        UiTableRowDirective,
        UiTableHeadDirective,
        UiTableCellDirective,
        UiTableCaptionDirective,
        UiTableContainerComponent,
    ],
    template: `
        <h2 id="table-heading">Счета</h2>
        <ui-table-container [aria-label]="label()" [aria-labelledby]="labelledBy()">
            <table
                uiTable
                [density]="density()"
                [stickyHeader]="sticky()"
                dir="rtl"
                aria-describedby="table-hint"
            >
                <caption uiTableCaption id="table-hint">Открытые счета за октябрь</caption>
                <thead uiTableHeader>
                    <tr uiTableRow>
                        <th uiTableHead scope="col" [attr.aria-sort]="sort()">
                            <button type="button" (click)="sort.set('descending')">Номер</button>
                        </th>
                        <th uiTableHead scope="col" align="numeric">Сумма</th>
                    </tr>
                </thead>
                <tbody uiTableBody>
                    @for (row of rows(); track row) {
                        <tr uiTableRow [selected]="selected() && row === 1">
                            <th uiTableHead scope="row">INV-{{ row }}</th>
                            <td uiTableCell align="numeric">1200</td>
                        </tr>
                    }
                </tbody>
                <tfoot uiTableFooter>
                    <tr uiTableRow><td uiTableCell colspan="2">Всего 2400</td></tr>
                </tfoot>
            </table>
        </ui-table-container>
    `,
})
class TableHost {
    readonly label = signal<string | null>('Прокручиваемые счета');
    readonly labelledBy = signal<string | null>(null);
    readonly density = signal<UiTableDensity>('default');
    readonly sticky = signal(false);
    readonly selected = signal(false);
    readonly sort = signal<string | null>(null);
    readonly rows = signal<readonly number[]>([1, 2]);
}

/**
 * Find a typed table node and report any projection failure.
 */
function element<T extends HTMLElement>(root: HTMLElement, selector: string): T {
    const found = root.querySelector<T>(selector);
    if (!found) {
        throw new Error(`No table element matches ${selector}.`);
    }
    return found;
}

const resizeObservers: TableResizeObserver[] = [];
const mutationObservers: TableMutationObserver[] = [];
const frames = new Map<number, FrameRequestCallback>();
let frameId = 0;

/**
 * Supply only the ResizeObserver geometry missing in jsdom.
 */
class TableResizeObserver implements ResizeObserver {
    readonly targets: Element[] = [];
    disconnected = false;
    /**
     * Capture the container callback to deliver measurements explicitly.
     */
    constructor(private readonly callback: ResizeObserverCallback) {
        resizeObservers.push(this);
    }
    /**
     * Register measured elements without simulating a resize.
     */
    observe(target: Element): void {
        this.targets.push(target);
    }
    /**
     * Stop observing a specific element.
     */
    unobserve(target: Element): void {
        this.targets.splice(this.targets.indexOf(target), 1);
    }
    /**
     * Track observer cleanup on destroy.
     */
    disconnect(): void {
        this.disconnected = true;
    }
    /**
     * Deliver a geometry change when the test requests it.
     */
    deliver(): void {
        this.callback([], this);
    }
}

/**
 * Deliver projected content updates explicitly without arbitrary delays.
 */
class TableMutationObserver implements MutationObserver {
    disconnected = false;
    /**
     * Capture the container implementation's callback.
     */
    constructor(private readonly callback: MutationCallback) {
        mutationObservers.push(this);
    }
    /**
     * Avoid background jsdom notifications in the stub.
     */
    observe(): void {}
    /**
     * Return an empty queue because the test delivers changes directly.
     */
    takeRecords(): MutationRecord[] {
        return [];
    }
    /**
     * Record the required observer cleanup.
     */
    disconnect(): void {
        this.disconnected = true;
    }
    /**
     * Deliver a structural or text change in the table.
     */
    deliver(): void {
        this.callback([], this);
    }
}

/**
 * Run all pending measurements for one frame without waiting on timers.
 */
function flushFrames(): void {
    const pending = [...frames.values()];
    frames.clear();
    for (const callback of pending) {
        callback(0);
    }
}

/**
 * Change only layout inputs. Keep the real signals, host bindings, and lifecycle.
 */
function mockWidth(container: HTMLElement, width: () => number): void {
    Object.defineProperty(container, 'clientWidth', { configurable: true, get: () => 300 });
    Object.defineProperty(container, 'scrollWidth', { configurable: true, get: width });
}

describe('Table native semantics and accessible scrolling', () => {
    beforeEach(() => {
        resizeObservers.length = 0;
        mutationObservers.length = 0;
        frames.clear();
        vi.stubGlobal('ResizeObserver', TableResizeObserver);
        vi.stubGlobal('MutationObserver', TableMutationObserver);
        vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback): number => {
            frameId += 1;
            frames.set(frameId, callback);
            return frameId;
        });
        vi.stubGlobal('cancelAnimationFrame', (id: number): void => {
            frames.delete(id);
        });
    });
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.unstubAllGlobals();
    });

    it('preserves native caption, thead, tbody, tfoot, scope, and colspan without extra elements', async () => {
        const fixture = TestBed.createComponent(TableHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const table = element<HTMLTableElement>(root, 'table');
        expect(Array.from(table.children, (child) => child.tagName)).toEqual([
            'CAPTION',
            'THEAD',
            'TBODY',
            'TFOOT',
        ]);
        expect(table.caption?.textContent).toBe('Открытые счета за октябрь');
        expect(table.tHead?.rows[0]?.cells[0]?.scope).toBe('col');
        expect(table.tBodies[0]?.rows[0]?.cells[0]?.scope).toBe('row');
        expect(table.tBodies[0]?.rows.length).toBe(2);
        expect(table.tFoot?.rows[0]?.cells[0]?.colSpan).toBe(2);
        expect(table.getAttribute('dir')).toBe('rtl');
        expect(table.getAttribute('aria-describedby')).toBe('table-hint');
        expect(table.hasAttribute('role')).toBe(false);
        expect(root.querySelector('[role=grid]')).toBeNull();
        fixture.componentInstance.rows.set([2]);
        await fixture.whenStable();
        expect(table.tBodies[0]?.rows.length).toBe(1);
    });

    it('leaves aria-sort and the sort action under consumer control', async () => {
        const fixture = TestBed.createComponent(TableHost);
        await fixture.whenStable();
        const head = element<HTMLTableCellElement>(fixture.nativeElement, 'thead th');
        expect(head.hasAttribute('aria-sort')).toBe(false);
        element<HTMLButtonElement>(head, 'button').click();
        await fixture.whenStable();
        expect(head.getAttribute('aria-sort')).toBe('descending');
        fixture.componentInstance.sort.set(null);
        await fixture.whenStable();
        expect(head.hasAttribute('aria-sort')).toBe(false);
    });

    it('updates density and the selected row without adding ARIA selection or changing native roles', async () => {
        const fixture = TestBed.createComponent(TableHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const table = element<HTMLTableElement>(root, 'table');
        const row = element<HTMLTableRowElement>(root, 'tbody tr');
        expect(table.getAttribute('data-density')).toBe('default');
        expect(row.hasAttribute('data-selected')).toBe(false);
        fixture.componentInstance.density.set('compact');
        fixture.componentInstance.selected.set(true);
        await fixture.whenStable();
        expect(table.getAttribute('data-density')).toBe('compact');
        expect(row.hasAttribute('data-selected')).toBe(true);
        expect(row.hasAttribute('aria-selected')).toBe(false);
        expect(row.hasAttribute('tabindex')).toBe(false);
    });

    it('enables the region role and Tab focus only for a named area with overflow', async () => {
        const fixture = TestBed.createComponent(TableHost);
        await fixture.whenStable();
        const container = element<HTMLElement>(fixture.nativeElement, 'ui-table-container');
        expect(container.tabIndex).toBe(-1);
        let width = 480;
        mockWidth(container, () => width);
        resizeObservers.forEach((observer) => observer.deliver());
        flushFrames();
        await fixture.whenStable();
        expect(container.tabIndex).toBe(0);
        expect(container.getAttribute('role')).toBe('region');
        expect(container.getAttribute('aria-label')).toBe('Прокручиваемые счета');
        width = 300;
        resizeObservers.forEach((observer) => observer.deliver());
        flushFrames();
        await fixture.whenStable();
        expect(container.tabIndex).toBe(-1);
        expect(container.hasAttribute('role')).toBe(false);
    });

    it('avoids unnamed tab stops and reacts to aria-labelledby changes', async () => {
        const fixture = TestBed.createComponent(TableHost);
        fixture.componentInstance.label.set(null);
        await fixture.whenStable();
        const container = element<HTMLElement>(fixture.nativeElement, 'ui-table-container');
        mockWidth(container, () => 480);
        resizeObservers.forEach((observer) => observer.deliver());
        flushFrames();
        await fixture.whenStable();
        expect(container.tabIndex).toBe(-1);
        fixture.componentInstance.labelledBy.set('table-heading');
        await fixture.whenStable();
        expect(container.tabIndex).toBe(0);
        expect(container.getAttribute('aria-labelledby')).toBe('table-heading');
        expect(container.hasAttribute('aria-label')).toBe(false);
        fixture.componentInstance.labelledBy.set(' ');
        await fixture.whenStable();
        expect(container.tabIndex).toBe(-1);
    });

    it('batches text changes into one frame and releases observers and the pending frame', async () => {
        const fixture = TestBed.createComponent(TableHost);
        await fixture.whenStable();
        const container = element<HTMLElement>(fixture.nativeElement, 'ui-table-container');
        mockWidth(container, () => 700);
        mutationObservers.forEach((observer) => {
            observer.deliver();
            observer.deliver();
        });
        expect(frames.size).toBe(1);
        flushFrames();
        await fixture.whenStable();
        expect(container.tabIndex).toBe(0);
        mutationObservers.forEach((observer) => observer.deliver());
        expect(frames.size).toBe(1);
        fixture.destroy();
        expect(resizeObservers.length).toBeGreaterThan(0);
        expect(resizeObservers.every((observer) => observer.disconnected)).toBe(true);
        expect(mutationObservers.every((observer) => observer.disconnected)).toBe(true);
        expect(frames.size).toBe(0);
    });

    it('enables a named region for vertical overflow alone', async () => {
        const fixture = TestBed.createComponent(TableHost);
        await fixture.whenStable();
        const container = element<HTMLElement>(fixture.nativeElement, 'ui-table-container');
        mockWidth(container, () => 300);
        Object.defineProperty(container, 'clientHeight', { configurable: true, get: () => 200 });
        Object.defineProperty(container, 'scrollHeight', { configurable: true, get: () => 600 });
        resizeObservers.forEach((observer) => observer.deliver());
        flushFrames();
        await fixture.whenStable();
        expect(container.tabIndex).toBe(0);
        expect(container.getAttribute('role')).toBe('region');
    });

    it('scrolls only the named region with the keyboard and leaves nested controls alone', async () => {
        const fixture = TestBed.createComponent(TableHost);
        await fixture.whenStable();
        const container = element<HTMLElement>(fixture.nativeElement, 'ui-table-container');
        mockWidth(container, () => 700);
        Object.defineProperty(container, 'clientHeight', { configurable: true, get: () => 200 });
        Object.defineProperty(container, 'scrollHeight', { configurable: true, get: () => 600 });
        const relative: ScrollToOptions[] = [];
        const absolute: ScrollToOptions[] = [];
        Object.defineProperty(container, 'scrollBy', {
            configurable: true,
            value: (options: ScrollToOptions): void => {
                relative.push(options);
            },
        });
        Object.defineProperty(container, 'scrollTo', {
            configurable: true,
            value: (options: ScrollToOptions): void => {
                absolute.push(options);
            },
        });
        resizeObservers.forEach((observer) => observer.deliver());
        flushFrames();
        await fixture.whenStable();
        const right = new KeyboardEvent('keydown', {
            key: 'ArrowRight',
            bubbles: true,
            cancelable: true,
        });
        container.dispatchEvent(right);
        expect(right.defaultPrevented).toBe(true);
        expect(relative[0]?.left).toBeGreaterThan(0);
        const page = new KeyboardEvent('keydown', {
            key: 'PageDown',
            bubbles: true,
            cancelable: true,
        });
        container.dispatchEvent(page);
        expect(relative[1]?.top).toBeGreaterThan(0);
        expect(relative[1]?.top).toBeLessThanOrEqual(200);
        const end = new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true });
        container.dispatchEvent(end);
        expect(absolute[0]?.top).toBe(400);
        const nested = new KeyboardEvent('keydown', {
            key: 'ArrowRight',
            bubbles: true,
            cancelable: true,
        });
        element<HTMLButtonElement>(container, 'button').dispatchEvent(nested);
        expect(nested.defaultPrevented).toBe(false);
        const modified = new KeyboardEvent('keydown', {
            key: 'ArrowRight',
            ctrlKey: true,
            bubbles: true,
            cancelable: true,
        });
        container.dispatchEvent(modified);
        expect(modified.defaultPrevented).toBe(false);
        expect(relative).toHaveLength(2);
    });

    it('preserves text selection and leaves keys on an axis without overflow untouched', async () => {
        const fixture = TestBed.createComponent(TableHost);
        await fixture.whenStable();
        const container = element<HTMLElement>(fixture.nativeElement, 'ui-table-container');
        mockWidth(container, () => 300);
        Object.defineProperty(container, 'scrollBy', { configurable: true, value: (): void => {} });
        Object.defineProperty(container, 'clientHeight', { configurable: true, get: () => 200 });
        Object.defineProperty(container, 'scrollHeight', { configurable: true, get: () => 600 });
        resizeObservers.forEach((observer) => observer.deliver());
        flushFrames();
        await fixture.whenStable();
        const horizontal = new KeyboardEvent('keydown', {
            key: 'ArrowRight',
            bubbles: true,
            cancelable: true,
        });
        container.dispatchEvent(horizontal);
        expect(horizontal.defaultPrevented).toBe(false);
        const range = document.createRange();
        range.selectNodeContents(element<HTMLElement>(container, 'tbody th'));
        const selection = document.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
        try {
            const selectedText = new KeyboardEvent('keydown', {
                key: 'ArrowDown',
                bubbles: true,
                cancelable: true,
            });
            container.dispatchEvent(selectedText);
            expect(selectedText.defaultPrevented).toBe(false);
        } finally {
            selection?.removeAllRanges();
        }
    });

    it('skips DOM measurements and browser observers during SSR', async () => {
        TestBed.configureTestingModule({
            providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
        });
        const fixture = TestBed.createComponent(TableHost);
        await fixture.whenStable();
        expect(resizeObservers).toHaveLength(0);
        expect(mutationObservers).toHaveLength(0);
        expect(element<HTMLElement>(fixture.nativeElement, 'ui-table-container').tabIndex).toBe(-1);
        expect(element<HTMLTableElement>(fixture.nativeElement, 'table').caption?.textContent).toBe(
            'Открытые счета за октябрь',
        );
    });
});

import { TestBed } from '@angular/core/testing';
import { UiBreadcrumbComponent, type UiBreadcrumbSelection } from '@ui/components/breadcrumb';

const path = [
    { label: 'Главная', href: '#home' },
    { label: 'Документы', href: '#docs' },
    { label: 'Уровень' },
    { label: 'Уровень', href: '#sub' },
    { label: 'Обзор', href: '#current' },
];

/**
 * Check the accessibility tree and behavior as the path length and structure change.
 */
describe('Breadcrumb navigation', () => {
    it('links only ancestor levels and updates the current page', async () => {
        const fixture = TestBed.createComponent(UiBreadcrumbComponent);
        const root: HTMLElement = fixture.nativeElement;
        fixture.componentRef.setInput('items', path);
        fixture.componentRef.setInput('ariaLabel', 'Путь');
        await fixture.whenStable();
        expect(root.querySelector('nav')?.getAttribute('aria-label')).toBe('Путь');
        expect(root.querySelectorAll('ol > li')).toHaveLength(5);
        expect(root.querySelectorAll('a[href]')).toHaveLength(3);
        expect(root.querySelector('a')?.getAttribute('href')).toBe('#home');
        expect(root.querySelector('a[aria-current]')).toBeNull();
        expect(root.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe('Обзор');
        expect(root.querySelectorAll('[data-slot="breadcrumb-separator"][aria-hidden="true"]')).toHaveLength(4);

        fixture.componentRef.setInput('items', path.slice(0, 1));
        await fixture.whenStable();
        expect(root.querySelector('a')).toBeNull();
        expect(root.querySelector('[aria-current]')?.textContent?.trim()).toBe('Главная');

        fixture.componentRef.setInput('items', []);
        await fixture.whenStable();
        expect(root.querySelector('nav')).toBeNull();
    });

    it('expands long paths, transfers focus, and reports the original action index', async () => {
        const fixture = TestBed.createComponent(UiBreadcrumbComponent);
        const root: HTMLElement = fixture.nativeElement;
        const selected: UiBreadcrumbSelection[] = [];
        fixture.componentInstance.selected.subscribe((selection) => selected.push(selection));
        fixture.componentRef.setInput('items', path);
        fixture.componentRef.setInput('maxItems', 3);
        fixture.componentRef.setInput('expandLabel', 'Все уровни');
        await fixture.whenStable();
        expect(root.querySelectorAll('li')).toHaveLength(3);
        const expand = root.querySelector<HTMLButtonElement>('button[aria-label="Все уровни"]');
        expect(expand?.type).toBe('button');
        expand?.click();
        await fixture.whenStable();
        expect(root.querySelectorAll('li')).toHaveLength(5);
        expect(root.ownerDocument.activeElement).toBe(root.querySelector('a[href="#docs"]'));
        expect(selected).toHaveLength(0);
        root.querySelector<HTMLButtonElement>('button')?.click();
        await fixture.whenStable();
        expect(selected).toMatchObject([{ index: 2, item: { label: 'Уровень' } }]);
    });

    it('allows canceling navigation while preserving the native link URL', async () => {
        const fixture = TestBed.createComponent(UiBreadcrumbComponent);
        const root: HTMLElement = fixture.nativeElement;
        fixture.componentRef.setInput('items', path);
        fixture.componentInstance.selected.subscribe(({ event }) => event.preventDefault());
        await fixture.whenStable();
        const click = new MouseEvent('click', { bubbles: true, cancelable: true });
        root.querySelector('a')?.dispatchEvent(click);
        await fixture.whenStable();
        expect(click.defaultPrevented).toBe(true);
        expect(root.querySelector('a')?.getAttribute('href')).toBe('#home');
    });
});

/**
 * The application can move focus immediately. A deferred focus transfer to the revealed link must
 * respect that choice.
 */
it('preserves an explicit focus change made before expansion finishes', async () => {
    const fixture = TestBed.createComponent(UiBreadcrumbComponent);
    const root: HTMLElement = fixture.nativeElement;
    fixture.componentRef.setInput('items', path);
    fixture.componentRef.setInput('maxItems', 3);
    await fixture.whenStable();
    const toggle = root.querySelector<HTMLButtonElement>('[data-slot="breadcrumb-ellipsis"]');
    const target = root.querySelector('a');
    toggle?.focus();
    toggle?.click();
    target?.focus();
    await fixture.whenStable();
    expect(root.querySelectorAll('li')).toHaveLength(5);
    expect(root.ownerDocument.activeElement).toBe(target);
});

/**
 * The application collapses intermediate levels when space runs out. The adjacent button can reveal
 * a level that just disappeared.
 */
it('focuses the disclosure button when the focused link becomes hidden', async () => {
    const fixture = TestBed.createComponent(UiBreadcrumbComponent);
    const root: HTMLElement = fixture.nativeElement;
    fixture.componentRef.setInput('items', path);
    await fixture.whenStable();
    root.querySelector<HTMLAnchorElement>('a[href="#docs"]')?.focus();
    fixture.componentRef.setInput('maxItems', 3);
    await fixture.whenStable();
    expect(root.ownerDocument.activeElement).toBe(root.querySelector('[data-slot="breadcrumb-ellipsis"]'));
});

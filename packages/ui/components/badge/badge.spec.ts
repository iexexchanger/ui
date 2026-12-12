import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { provideRouter, RouterLink } from '@angular/router';
import { UiBadgeComponent, badgeVariants } from '@ui/components/badge';
import type { UiBadgeVariant } from '@ui/components/badge';

/**
 * Render badges on a custom element, span, link, and native button. Change signal inputs after
 * creation to catch lost classes or semantics on rerender.
 */
@Component({
    imports: [UiBadgeComponent, RouterLink],
    template: `
        <ui-badge id="badge-custom" [variant]="variant()" [class]="classes()">Статус</ui-badge>
        <span uiBadge id="badge-span" aria-label="Состояние заказа">Готово</span>
        <a
            uiBadge
            id="badge-link"
            href="#details"
            target="_blank"
            rel="noreferrer"
            (click)="activate($event)"
        >
            Подробнее
        </a>
        <a uiBadge id="badge-router" routerLink="/foundations" fragment="badge-examples">Маршрут</a>
        <button uiBadge id="badge-button" type="button" [disabled]="disabled()" (click)="activate($event)">
            Действие
        </button>
    `,
})
class BadgeTestHost {
    readonly variant = signal<UiBadgeVariant>('default');
    readonly classes = signal('');
    readonly disabled = signal(false);
    readonly activations = signal(0);

    /**
     * Record the consumer action and prevent navigation in the test. The component must neither
     * intercept nor replay the event.
     */
    activate(event: MouseEvent): void {
        event.preventDefault();
        this.activations.update((count) => count + 1);
    }
}

/**
 * Require the consumer element so a broken template produces a clear error instead of a null
 * dereference.
 */
function getBadgeElement(fixture: ComponentFixture<BadgeTestHost>, id: string): HTMLElement {
    const root = fixture.nativeElement as HTMLElement;
    const element = root.querySelector<HTMLElement>(`#${id}`);

    if (!element) {
        throw new Error(`Missing badge element with ID ${id}.`);
    }

    return element;
}

describe('Badge composition and native semantics', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
    });

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [provideRouter([])] });
    });

    it('keeps plain badges out of the tab order without adding wrappers', async () => {
        const fixture = TestBed.createComponent(BadgeTestHost);
        await fixture.whenStable();

        for (const id of ['badge-custom', 'badge-span']) {
            const badge = getBadgeElement(fixture, id);
            expect(badge.getAttribute('role')).toBeNull();
            expect(badge.tabIndex).toBe(-1);
            expect(badge.children.length).toBe(0);
            expect(badge.getAttribute('data-slot')).toBe('badge');
        }

        expect(getBadgeElement(fixture, 'badge-span').getAttribute('aria-label')).toBe('Состояние заказа');
    });

    it('preserves link attributes, RouterLink, and the consumer handler', async () => {
        const fixture = TestBed.createComponent(BadgeTestHost);
        await fixture.whenStable();
        const link = getBadgeElement(fixture, 'badge-link');

        expect(link.tagName).toBe('A');
        expect(link.getAttribute('href')).toBe('#details');
        expect(link.getAttribute('target')).toBe('_blank');
        expect(link.getAttribute('rel')).toBe('noreferrer');
        expect(link.getAttribute('role')).toBeNull();
        expect(link.tabIndex).toBe(0);
        expect(getBadgeElement(fixture, 'badge-router').getAttribute('href')).toBe(
            '/foundations#badge-examples',
        );

        const click = new MouseEvent('click', { bubbles: true, cancelable: true });
        link.dispatchEvent(click);
        expect(click.defaultPrevented).toBe(true);
        expect(fixture.componentInstance.activations()).toBe(1);
    });

    it('leaves disabled state and button type to the native element', async () => {
        const fixture = TestBed.createComponent(BadgeTestHost);
        await fixture.whenStable();
        const button = getBadgeElement(fixture, 'badge-button');

        expect(button.getAttribute('type')).toBe('button');
        button.click();
        expect(fixture.componentInstance.activations()).toBe(1);

        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        button.click();
        expect(fixture.componentInstance.activations()).toBe(1);
        expect(button.hasAttribute('disabled')).toBe(true);
    });

    it('updates variants without retaining obsolete classes', async () => {
        const fixture = TestBed.createComponent(BadgeTestHost);
        await fixture.whenStable();
        const badge = getBadgeElement(fixture, 'badge-custom');

        fixture.componentInstance.variant.set('destructive');
        await fixture.whenStable();
        expect(badge.getAttribute('data-variant')).toBe('destructive');
        expect(badge.classList.contains('bg-destructive/10')).toBe(true);
        expect(badge.classList.contains('bg-primary')).toBe(false);

        fixture.componentInstance.variant.set('ghost');
        await fixture.whenStable();
        expect(badge.getAttribute('data-variant')).toBe('ghost');
        expect(badge.classList.contains('bg-destructive/10')).toBe(false);
    });

    it('lets consumers override the background, resize the badge, and hide it', async () => {
        const fixture = TestBed.createComponent(BadgeTestHost);
        fixture.componentInstance.classes.set('hidden h-7 rounded-md bg-blue-50');
        await fixture.whenStable();
        const badge = getBadgeElement(fixture, 'badge-custom');

        for (const className of ['hidden', 'h-7', 'rounded-md', 'bg-blue-50']) {
            expect(badge.classList.contains(className)).toBe(true);
        }
        for (const className of ['inline-flex', 'h-5', 'rounded-4xl', 'bg-primary']) {
            expect(badge.classList.contains(className)).toBe(false);
        }

        fixture.componentInstance.classes.set('');
        await fixture.whenStable();
        expect(badge.classList.contains('hidden')).toBe(false);
        expect(badge.classList.contains('inline-flex')).toBe(true);
    });

    it('supports standalone factory use without mutating its options', () => {
        const options = Object.freeze({ variant: 'outline', className: 'border-blue-500 h-6' } as const);
        const classes = badgeVariants(options).split(' ');

        expect(classes).toContain('border-blue-500');
        expect(classes).not.toContain('border-border');
        expect(classes).toContain('h-6');
        expect(classes).not.toContain('h-5');
        expect(badgeVariants({ className: null })).toBe(badgeVariants());
        expect(options.className).toBe('border-blue-500 h-6');
    });
});

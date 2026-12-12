import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { RouterLink, provideRouter } from '@angular/router';
import {
    UiMarkerComponent,
    UiMarkerContentComponent,
    UiMarkerIconComponent,
    markerVariants,
} from '@ui/components/marker';
import type { UiMarkerVariant } from '@ui/components/marker';

/**
 * Render an entry as a regular element, a link, and a button. Use signal inputs to exercise reuse
 * of the same DOM node.
 */
@Component({
    imports: [UiMarkerComponent, UiMarkerContentComponent, UiMarkerIconComponent, RouterLink],
    template: `
        <ui-marker id="record" [variant]="variant()" [class]="classes()">
            <ui-marker-icon>
                <svg viewBox="0 0 24 24"><path d="M4 12h16" /></svg>
            </ui-marker-icon>
            <ui-marker-content>Изменения сохранены</ui-marker-content>
        </ui-marker>
        <a uiMarker id="link" routerLink="/data-display" fragment="collapsible-examples">
            <span uiMarkerContent>Подробнее</span>
        </a>
        <button uiMarker id="action" type="button" [disabled]="disabled()" (click)="count.set(count() + 1)">
            <span uiMarkerIcon>+</span>
            <span uiMarkerContent>Добавить</span>
        </button>
        <ui-marker role="status" id="status">
            <ui-marker-content class="shimmer">Загрузка</ui-marker-content>
        </ui-marker>
    `,
})
class MarkerTestHost {
    readonly variant = signal<UiMarkerVariant>('default');
    readonly classes = signal('');
    readonly disabled = signal(false);
    readonly count = signal(0);
}

/**
 * Find the expected element or report a template structure error. Return a non-null typed element
 * for subsequent checks.
 */
function element(fixture: ComponentFixture<MarkerTestHost>, selector: string): HTMLElement {
    const found = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(selector);
    if (!found) {
        throw new Error(`No Marker element matches ${selector}.`);
    }
    return found;
}

describe('Marker composition and variants', () => {
    beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));
    afterEach(() => TestBed.resetTestingModule());

    it('keeps separator text in the accessibility tree without an interactive role', async () => {
        const fixture = TestBed.createComponent(MarkerTestHost);
        fixture.componentInstance.variant.set('separator');
        await fixture.whenStable();
        const record = element(fixture, '#record');
        expect(record.getAttribute('role')).toBeNull();
        expect(record.tabIndex).toBe(-1);
        expect(record.getAttribute('data-variant')).toBe('separator');
        expect(record.textContent).toContain('Изменения сохранены');
        expect(element(fixture, 'ui-marker-icon').getAttribute('aria-hidden')).toBe('true');
        expect(element(fixture, 'ui-marker-content').getAttribute('aria-hidden')).toBeNull();
    });

    it('updates the variant while giving consumer classes precedence', async () => {
        const fixture = TestBed.createComponent(MarkerTestHost);
        await fixture.whenStable();
        fixture.componentInstance.variant.set('border');
        fixture.componentInstance.classes.set('hidden text-xs text-blue-500 gap-1');
        await fixture.whenStable();
        const record = element(fixture, '#record');
        expect(record.classList.contains('border-b')).toBe(true);
        expect(record.classList.contains('hidden')).toBe(true);
        expect(record.classList.contains('flex')).toBe(false);
        expect(record.classList.contains('text-sm')).toBe(false);
        expect(record.classList.contains('gap-2')).toBe(false);
        fixture.componentInstance.variant.set('default');
        await fixture.whenStable();
        expect(record.classList.contains('border-b')).toBe(false);
    });

    it('preserves RouterLink behavior and native button semantics without extra wrappers', async () => {
        const fixture = TestBed.createComponent(MarkerTestHost);
        await fixture.whenStable();
        expect(element(fixture, '#link').getAttribute('href')).toBe('/data-display#collapsible-examples');
        const button = element(fixture, '#action');
        expect(button.children.length).toBe(2);
        expect(button.getAttribute('type')).toBe('button');
        button.click();
        expect(fixture.componentInstance.count()).toBe(1);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        button.click();
        expect(fixture.componentInstance.count()).toBe(1);
    });

    it('preserves the status role and custom content styles', async () => {
        const fixture = TestBed.createComponent(MarkerTestHost);
        await fixture.whenStable();
        expect(element(fixture, '#status').getAttribute('role')).toBe('status');
        expect(element(fixture, '#status ui-marker-content').classList.contains('shimmer')).toBe(true);
    });

    it('provides an independent factory that leaves the input object unchanged', () => {
        const options = Object.freeze({ variant: 'separator', className: 'w-auto' } as const);
        const classes = markerVariants(options).split(' ');
        expect(classes).toContain('w-auto');
        expect(classes).not.toContain('w-full');
        expect(markerVariants({ className: null })).toBe(markerVariants());
        expect(options.variant).toBe('separator');
    });
});

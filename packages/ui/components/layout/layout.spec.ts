import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiGridComponent,
    UiPageComponent,
    UiPageHeaderComponent,
    UiPageFooterComponent,
    UiSlotDirective,
} from '@ui/components/layout';

/**
 * Mixes named templates with ordinary projection to verify ordering and view identity.
 */
@Component({
    imports: [UiGridComponent, UiPageComponent, UiSlotDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ui-page [empty]="empty()">
            <ng-template uiSlot="footer">Footer</ng-template>
            <ng-template uiSlot="details">Details</ng-template>
            <ng-template uiSlot="filters">Filters</ng-template>
            <ng-template uiSlot="header">Header</ng-template>
            <ng-template uiSlot="actions">Actions</ng-template>
            <ng-template uiSlot="content" let-slot>
                <input [attr.aria-label]="slot" />
            </ng-template>
            <ui-grid [columns]="columns()" [responsive]="responsive()" gap="sm">Body</ui-grid>
            @if (placeholder()) {
                <ng-template uiSlot="empty">No results</ng-template>
            }
        </ui-page>
    `,
})
class LayoutHost {
    readonly columns = signal(3);
    readonly responsive = signal(true);
    readonly empty = signal(false);
    readonly placeholder = signal(true);
}

/**
 * Keeps a second page in the body to test slot isolation and projected landmarks.
 */
@Component({
    imports: [UiPageComponent, UiPageHeaderComponent, UiPageFooterComponent, UiSlotDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ui-page gap="lg">
            <ui-page-footer>End</ui-page-footer>
            <ui-page>
                <ng-template uiSlot="header">Nested</ng-template>
            </ui-page>
            <ng-template uiSlot="actions">First</ng-template>
            <ng-template uiSlot="actions">Second</ng-template>
            <ui-page-header title="Documents" description="Drafts" />
        </ui-page>
    `,
})
class NestedPageHost {}

describe('Page layout', () => {
    it('isolates nested declarations and places projected page parts in reading order', async () => {
        const fixture = TestBed.createComponent(NestedPageHost);
        const root: HTMLElement = fixture.nativeElement;
        await fixture.whenStable();
        expect(root.textContent?.replace(/\s+/g, '')).toBe('DocumentsDraftsFirstNestedEnd');
        expect(root.querySelector('h1')?.textContent).toBe('Documents');
        expect(root.querySelector('ui-page')?.getAttribute('data-gap')).toBe('lg');
        expect(root.querySelector('ui-page ui-page')?.getAttribute('data-gap')).toBe('md');
    });

    it('orders named sections around ordinary children and keeps a live draft when empty', async () => {
        const fixture = TestBed.createComponent(LayoutHost);
        const root: HTMLElement = fixture.nativeElement;
        await fixture.whenStable();
        expect(root.textContent?.replace(/\s+/g, '')).toBe('HeaderActionsFiltersBodyDetailsFooter');
        const field = root.querySelector('input');
        if (!field) {
            throw new Error('Missing page editor.');
        }
        expect(field.getAttribute('aria-label')).toBe('content');
        field.value = 'Draft';
        fixture.componentInstance.empty.set(true);
        await fixture.whenStable();
        expect(root.textContent).toContain('No results');
        expect(field.closest('[hidden]')).not.toBeNull();
        fixture.componentInstance.placeholder.set(false);
        await fixture.whenStable();
        expect(root.textContent).not.toContain('No results');
        expect(root.querySelector('input')).toBe(field);
        expect(field.closest('[hidden]')).toBeNull();
        expect(field.value).toBe('Draft');
    });

    it('bounds the column count and supports fixed tracks', async () => {
        const fixture = TestBed.createComponent(LayoutHost);
        const root: HTMLElement = fixture.nativeElement;
        await fixture.whenStable();
        const grid = root.querySelector<HTMLElement>('ui-grid');
        expect(grid?.getAttribute('data-gap')).toBe('sm');
        expect(grid?.hasAttribute('data-responsive')).toBe(true);
        for (const [value, tracks] of [
            [3, 3],
            [0, 1],
            [4.9, 4],
            [99, 12],
            [NaN, 1],
        ]) {
            fixture.componentInstance.columns.set(value);
            await fixture.whenStable();
            expect(grid?.style.getPropertyValue('--ui-grid-columns')).toBe(String(tracks));
        }
        fixture.componentInstance.responsive.set(false);
        await fixture.whenStable();
        expect(grid?.hasAttribute('data-responsive')).toBe(false);
    });
});

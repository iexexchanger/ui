import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiAlertComponent,
    UiAlertTitleComponent,
    UiAlertDescriptionComponent,
    UiAlertActionComponent,
} from '@ui/components/alert';

/**
 * Compose an alert with a native action button. Browser tests also cover layout and icon
 * dimensions.
 */
@Component({
    imports: [UiAlertComponent, UiAlertTitleComponent, UiAlertDescriptionComponent, UiAlertActionComponent],
    template: `
        <ui-alert [variant]="danger() ? 'destructive' : 'default'" [role]="role()">
            @if (showIcon()) {
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 4v12" /></svg>
            }
            @if (showTitle()) {
                <ui-alert-title>Проверьте подключение</ui-alert-title>
            }
            @if (showDescription()) {
                <ui-alert-description>
                    <p>Попробуйте ещё раз.</p>
                    <a href="#help">Помощь</a>
                </ui-alert-description>
            }
            <ui-alert-action>
                <button type="button" (click)="count.set(count() + 1)">Повторить</button>
            </ui-alert-action>
        </ui-alert>
    `,
})
class AlertHost {
    readonly showTitle = signal(true);
    readonly showDescription = signal(true);
    readonly showIcon = signal(true);
    readonly danger = signal(false);
    readonly role = signal<'alert' | 'status' | 'region'>('alert');
    readonly count = signal(0);
}

describe('Alert semantics and composition', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('preserves native actions, links, and text slots', async () => {
        const fixture = TestBed.createComponent(AlertHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelector('[role="alert"]')).not.toBeNull();
        expect(root.querySelectorAll('[data-slot^="alert"]')).toHaveLength(4);
        root.querySelector('button')!.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.count()).toBe(1);
        expect(root.querySelector('a')?.getAttribute('href')).toBe('#help');
    });
    /**
     * Verify that semantics and high-contrast destructive styling can change without recreating
     * alert content.
     */
    it('updates the variant and live region without losing content', async () => {
        const fixture = TestBed.createComponent(AlertHost);
        await fixture.whenStable();
        fixture.componentInstance.danger.set(true);
        fixture.componentInstance.role.set('status');
        await fixture.whenStable();
        const alert: HTMLElement = fixture.nativeElement.querySelector('ui-alert');
        expect(alert.getAttribute('role')).toBe('status');
        expect(alert.getAttribute('data-variant')).toBe('destructive');
        expect(alert.classList.contains('text-[color:var(--error-foreground,var(--destructive))]')).toBe(true);
        expect(alert.textContent).toContain('Попробуйте ещё раз.');
    });

    it.each([
        ['только заголовок', true, false],
        ['только описание', false, true],
        ['обе секции', true, true],
    ] as const)('preserves the action as content changes (%s)', async (_name, title, description) => {
        const fixture = TestBed.createComponent(AlertHost);
        await fixture.whenStable();
        const root = fixture.nativeElement as HTMLElement;
        const originalButton = root.querySelector('button');

        fixture.componentInstance.showTitle.set(title);
        fixture.componentInstance.showDescription.set(description);
        fixture.componentInstance.showIcon.set(false);
        await fixture.whenStable();

        expect(root.querySelectorAll('[data-slot="alert-title"]')).toHaveLength(title ? 1 : 0);
        expect(root.querySelectorAll('[data-slot="alert-description"]')).toHaveLength(description ? 1 : 0);
        expect(root.querySelector('button')).toBe(originalButton);
        expect(root.querySelector('svg')).toBeNull();

        fixture.componentInstance.showIcon.set(true);
        await fixture.whenStable();
        expect(root.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
        expect(root.querySelector('button')).toBe(originalButton);
    });
});

import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiButtonGroupComponent,
    UiButtonGroupSeparatorComponent,
    UiButtonGroupTextComponent,
} from '@ui/components/button-group';
import type { UiButtonGroupOrientation } from '@ui/components/button-group';

/**
 * Exercise public bindings and content projection without inspecting component internals.
 */
@Component({
    imports: [
        UiButtonComponent,
        UiButtonGroupComponent,
        UiButtonGroupSeparatorComponent,
        UiButtonGroupTextComponent,
    ],
    template: `
        <div uiButtonGroup aria-label="Действия" [orientation]="orientation()">
            <button uiButton (click)="count.set(count() + 1)">Первый</button>
            <ui-button-group-separator
                [orientation]="separatorOrientation()"
                [decorative]="decorative()"
            />
            @if (showLast()) {
                <button uiButton>Второй</button>
            }
        </div>
        <ui-button-group aria-label="Поле">
            <label uiButtonGroupText for="field">Имя</label>
            <input id="field" />
        </ui-button-group>
    `,
})
class GroupHost {
    readonly orientation = signal<UiButtonGroupOrientation>('horizontal');
    readonly separatorOrientation = signal<UiButtonGroupOrientation>('vertical');
    readonly decorative = signal(false);
    readonly showLast = signal(true);
    readonly count = signal(0);
}

describe('Button Group composition and semantics', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('updates the shared button edges when the group orientation changes', async () => {
        const fixture = TestBed.createComponent(GroupHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const first = root.querySelector('button');
        if (!first) throw new Error('Missing first button in the group.');

        expect(getComputedStyle(first).borderTopRightRadius).toMatch(/^0(px)?$/);
        fixture.componentInstance.orientation.set('vertical');
        await fixture.whenStable();
        expect(getComputedStyle(first).borderBottomLeftRadius).toMatch(/^0(px)?$/);
        expect(getComputedStyle(first).borderTopRightRadius).not.toMatch(/^0(px)?$/);
    });

    it('preserves the group role and native button tab order', async () => {
        const fixture = TestBed.createComponent(GroupHost);
        await fixture.whenStable();
        const root = fixture.nativeElement as HTMLElement;
        const group = root.querySelector('[uiButtonGroup]');
        expect(group?.getAttribute('role')).toBe('group');
        expect(group?.getAttribute('aria-label')).toBe('Действия');
        expect(group?.hasAttribute('tabindex')).toBe(false);
        expect(
            Array.from(root.querySelectorAll('button')).map((button) => button.tabIndex),
        ).toEqual([0, 0]);
    });

    it('changes orientation without recreating buttons or listeners', async () => {
        const fixture = TestBed.createComponent(GroupHost);
        await fixture.whenStable();
        const root = fixture.nativeElement as HTMLElement;
        const first = root.querySelector('button');
        fixture.componentInstance.orientation.set('vertical');
        fixture.componentInstance.showLast.set(false);
        await fixture.whenStable();
        expect(root.querySelector('[uiButtonGroup]')?.getAttribute('data-orientation')).toBe(
            'vertical',
        );
        expect(root.querySelector('button')).toBe(first);
        first?.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.count()).toBe(1);
    });

    it('updates separator orientation and accessibility', async () => {
        const fixture = TestBed.createComponent(GroupHost);
        await fixture.whenStable();
        const divider = (fixture.nativeElement as HTMLElement).querySelector(
            'ui-button-group-separator',
        );
        expect(divider?.getAttribute('role')).toBe('separator');
        expect(divider?.getAttribute('aria-orientation')).toBe('vertical');
        fixture.componentInstance.separatorOrientation.set('horizontal');
        fixture.componentInstance.decorative.set(true);
        await fixture.whenStable();
        expect(divider?.hasAttribute('data-horizontal')).toBe(true);
        expect(divider?.hasAttribute('data-vertical')).toBe(false);
        expect(divider?.getAttribute('aria-hidden')).toBe('true');
        expect(divider?.hasAttribute('aria-orientation')).toBe(false);
    });

    it('preserves the native label association', async () => {
        const fixture = TestBed.createComponent(GroupHost);
        await fixture.whenStable();
        const root = fixture.nativeElement as HTMLElement;
        const label = root.querySelector('label');
        expect(label?.control).toBe(root.querySelector('#field'));
        expect(label?.getAttribute('data-slot')).toBe('button-group-text');
    });
});

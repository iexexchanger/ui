import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { UiToggleGroupComponent, UiToggleGroupItemComponent } from '@ui/components/toggle-group';
import type { UiToggleGroupValue } from '@ui/components/toggle-group';

/**
 * Exercise keyboard behavior on native buttons with dynamic inputs. Start on a selected button
 * after the first one and disable one of its neighbors.
 */
@Component({
    imports: [UiToggleGroupComponent, UiToggleGroupItemComponent],
    template: `
        <ui-toggle-group
            [(value)]="value"
            [orientation]="vertical() ? 'vertical' : 'horizontal'"
            [loop]="loop()"
            [spacing]="spacing()"
            [style.direction]="rtl() ? 'rtl' : 'ltr'"
            aria-label="Режим отображения"
        >
            @for (entry of entries(); track entry.id) {
                <ui-toggle-group-item [value]="entry.value" [disabled]="entry.disabled">
                    {{ entry.id }}
                </ui-toggle-group-item>
            }
        </ui-toggle-group>
        <button id="after-group">После группы</button>
    `,
})
class GroupHost {
    readonly value = signal<UiToggleGroupValue>('b');
    readonly vertical = signal(false);
    readonly rtl = signal(false);
    readonly loop = signal(true);
    readonly spacing = signal(2);
    readonly entries = signal([
        { id: 'A', value: 'a', disabled: false },
        { id: 'B', value: 'b', disabled: false },
        { id: 'C', value: 'c', disabled: true },
        { id: 'D', value: 'd', disabled: false },
    ]);
}

/**
 * Exercise deferred form updates and repeated interaction after reset. Use a separate Signal Forms
 * field to check the same public model behavior.
 */
@Component({
    imports: [UiToggleGroupComponent, UiToggleGroupItemComponent, ReactiveFormsModule, FormField],
    template: `
        <ui-toggle-group [formControl]="control" defaultValue="a">
            <ui-toggle-group-item value="a">A</ui-toggle-group-item>
            <ui-toggle-group-item value="b">B</ui-toggle-group-item>
        </ui-toggle-group>
        <ui-toggle-group [formField]="fields.channels" type="multiple">
            <ui-toggle-group-item value="email">Почта</ui-toggle-group-item>
            <ui-toggle-group-item value="push">Push</ui-toggle-group-item>
        </ui-toggle-group>
        <button id="after-form">После формы</button>
    `,
})
class GroupFormsHost {
    readonly control = new FormControl<UiToggleGroupValue>(null, { updateOn: 'blur' });
    readonly data = signal<{ channels: UiToggleGroupValue }>({ channels: ['email'] });
    readonly fields = form(this.data);
}

/**
 * Toggle the fieldset's native disabled state after creating the group. This state is independent
 * of the child Angular component's disabled input.
 */
@Component({
    imports: [UiToggleGroupComponent, UiToggleGroupItemComponent],
    template: `
        <fieldset [disabled]="disabled()">
            <ui-toggle-group [(value)]="value" aria-label="Режим">
                <ui-toggle-group-item value="a">A</ui-toggle-group-item>
                <ui-toggle-group-item value="b">B</ui-toggle-group-item>
            </ui-toggle-group>
        </fieldset>
    `,
})
class DisabledFieldsetGroupHost {
    readonly disabled = signal(false);
    readonly value = signal<UiToggleGroupValue>('a');
}

/**
 * Find a button by label in the local container. Report a missing button explicitly without hiding
 * it behind a type assertion.
 */
function button(root: HTMLElement, text: string): HTMLButtonElement {
    const result = Array.from(root.querySelectorAll('button')).find(
        (entry) => entry.textContent?.trim() === text,
    );
    if (!result) {
        throw new Error(`Missing button labeled ${text}.`);
    }
    return result;
}

/**
 * Dispatch a cancelable key so the test can check scroll prevention.
 */
function press(target: HTMLElement, key: string): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
}

describe('Toggle Group navigation, dynamic items, and forms', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('preserves the value after a previously canceled press', async () => {
        const fixture = TestBed.createComponent(GroupHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        event.preventDefault();

        button(root, 'A').dispatchEvent(event);
        await fixture.whenStable();

        expect(fixture.componentInstance.value()).toBe('b');
        expect(button(root, 'A').getAttribute('aria-pressed')).toBe('false');
        expect(button(root, 'B').getAttribute('aria-pressed')).toBe('true');
    });

    it('respects native disabled fieldsets even on synthetic clicks', async () => {
        const fixture = TestBed.createComponent(DisabledFieldsetGroupHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        const second = button(root, 'B');
        expect(second.matches(':disabled')).toBe(true);

        second.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        await fixture.whenStable();

        expect(fixture.componentInstance.value()).toBe('a');
        expect(second.getAttribute('aria-pressed')).toBe('false');
        expect(press(second, 'Home').defaultPrevented).toBe(false);
        await fixture.whenStable();

        fixture.componentInstance.disabled.set(false);
        await fixture.whenStable();
        second.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('b');
    });

    it('keeps focus in place for a previously canceled key', async () => {
        const fixture = TestBed.createComponent(GroupHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const selected = button(root, 'B');
        selected.focus();
        const canceled = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
        canceled.preventDefault();
        selected.dispatchEvent(canceled);
        await fixture.whenStable();
        expect(document.activeElement).toBe(selected);
        expect(fixture.componentInstance.value()).toBe('b');
        expect(selected.tabIndex).toBe(0);
    });

    it.each([{ shiftKey: true }, { keyCode: 229 }])(
        'keeps focus on the toggle when %o interrupts keyboard navigation',
        async (options) => {
            const fixture = TestBed.createComponent(GroupHost);
            await fixture.whenStable();
            const root: HTMLElement = fixture.nativeElement;
            const selected = button(root, 'B');
            selected.focus();
            const event = new KeyboardEvent('keydown', {
                key: 'ArrowRight', bubbles: true, cancelable: true, ...options,
            });
            selected.dispatchEvent(event);
            await fixture.whenStable();
            expect(event.defaultPrevented).toBe(false);
            expect(document.activeElement).toBe(selected);
        },
    );

    it('tabs into the selected button and skips disabled buttons without changing selection', async () => {
        const fixture = TestBed.createComponent(GroupHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(button(root, 'A').tabIndex).toBe(-1);
        expect(button(root, 'B').tabIndex).toBe(0);
        button(root, 'B').focus();
        press(button(root, 'B'), 'ArrowRight');
        await fixture.whenStable();
        expect(document.activeElement).toBe(button(root, 'D'));
        expect(button(root, 'D').tabIndex).toBe(0);
        expect(fixture.componentInstance.value()).toBe('b');
    });

    it('respects RTL, vertical orientation, and disabled wraparound', async () => {
        const fixture = TestBed.createComponent(GroupHost);
        fixture.componentInstance.rtl.set(true);
        fixture.componentInstance.loop.set(false);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        button(root, 'B').focus();
        press(button(root, 'B'), 'ArrowRight');
        expect(document.activeElement).toBe(button(root, 'A'));
        press(button(root, 'A'), 'ArrowRight');
        expect(document.activeElement).toBe(button(root, 'A'));
        fixture.componentInstance.vertical.set(true);
        await fixture.whenStable();
        expect(press(button(root, 'A'), 'ArrowRight').defaultPrevented).toBe(false);
        expect(press(button(root, 'A'), 'ArrowDown').defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(button(root, 'B'));
    });

    it('drops stale values when items change, move, or disappear', async () => {
        const fixture = TestBed.createComponent(GroupHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        fixture.componentInstance.entries.update((items) =>
            items.map((item) => (item.id === 'B' ? { ...item, value: 'new' } : item)),
        );
        await fixture.whenStable();
        button(root, 'B').click();
        expect(fixture.componentInstance.value()).toBe('new');
        fixture.componentInstance.entries.update((items) => [...items].reverse());
        await fixture.whenStable();
        button(root, 'B').focus();
        press(button(root, 'B'), 'Home');
        expect(document.activeElement).toBe(button(root, 'D'));
        fixture.componentInstance.entries.update((items) => items.filter((item) => item.id !== 'D'));
        await fixture.whenStable();
        expect(root.querySelectorAll('ui-toggle-group button[tabindex="0"]')).toHaveLength(1);
        button(root, 'B').focus();
        press(button(root, 'B'), 'End');
        expect(document.activeElement).toBe(button(root, 'A'));
    });

    it('prevents joined borders from wrapping and normalizes invalid spacing', async () => {
        const fixture = TestBed.createComponent(GroupHost);
        fixture.componentInstance.spacing.set(0);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelector('ui-toggle-group')?.classList.contains('flex-nowrap')).toBe(true);
        expect(root.querySelectorAll('ui-toggle-group-item[data-connected]')).toHaveLength(4);
        fixture.componentInstance.spacing.set(Number.NaN);
        await fixture.whenStable();
        expect(root.querySelector('ui-toggle-group')?.getAttribute('data-spacing')).toBe('2');
        expect(root.querySelectorAll('ui-toggle-group-item[data-connected]')).toHaveLength(0);
    });

    it('commits on blur when focus leaves the group, including after reset', async () => {
        const fixture = TestBed.createComponent(GroupFormsHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const first = button(root, 'A');
        const second = button(root, 'B');
        first.focus();
        first.click();
        second.focus();
        expect(fixture.componentInstance.control.value).toBeNull();
        second.click();
        button(root, 'После формы').focus();
        expect(fixture.componentInstance.control.value).toBe('b');
        expect(fixture.componentInstance.control.touched).toBe(true);
        fixture.componentInstance.control.reset();
        await fixture.whenStable();
        first.focus();
        first.click();
        button(root, 'После формы').focus();
        expect(fixture.componentInstance.control.value).toBe('a');
        expect(fixture.componentInstance.control.touched).toBe(true);
    });

    it('updates Signal Forms and excludes disabled items from external writes', async () => {
        const fixture = TestBed.createComponent(GroupFormsHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        button(root, 'Push').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.data().channels).toEqual(['email', 'push']);
        fixture.componentInstance.control.disable();
        await fixture.whenStable();
        expect(button(root, 'A').disabled).toBe(true);
        expect(button(root, 'B').tabIndex).toBe(-1);
    });
});

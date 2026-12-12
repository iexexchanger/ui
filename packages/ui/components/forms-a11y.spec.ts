import {Component} from '@angular/core';
import {TestBed} from '@angular/core/testing';

import {UiCalendarComponent} from '@ui/components/calendar';
import {UiCheckboxComponent} from '@ui/components/checkbox';
import {
    UiNavigationMenuComponent,
    UiNavigationMenuItemComponent,
    UiNavigationMenuLinkDirective,
    UiNavigationMenuListComponent,
    UiNavigationMenuTriggerComponent,
} from '@ui/components/navigation-menu';
import {UiRangeCalendarComponent} from '@ui/components/range-calendar';
import {UiTabsComponent} from '@ui/components/tabs';

@Component({
    imports: [
        UiNavigationMenuComponent,
        UiNavigationMenuItemComponent,
        UiNavigationMenuLinkDirective,
        UiNavigationMenuListComponent,
        UiNavigationMenuTriggerComponent,
    ],
    template: `
        <ui-navigation-menu>
            <ui-navigation-menu-list>
                <ui-navigation-menu-item value="products">
                    <ui-navigation-menu-trigger>Products</ui-navigation-menu-trigger>
                    <ul>
                        <li>
                            <a uiNavigationMenuLink href="#nested">Nested link</a>
                        </li>
                    </ul>
                </ui-navigation-menu-item>
                <ui-navigation-menu-item value="docs">
                    <a uiNavigationMenuLink href="#docs">Docs</a>
                </ui-navigation-menu-item>
            </ui-navigation-menu-list>
        </ui-navigation-menu>
    `,
})
class NavigationMenuTestHostComponent {}

describe('Forms and accessibility regressions', () => {
    it('propagates the Tabs CVA disabled state to every trigger', async () => {
        const fixture = TestBed.createComponent(UiTabsComponent);
        await fixture.whenStable();

        const tabs = fixture.componentInstance;
        tabs.writeValue('one');

        tabs.setDisabledState(true);
        tabs.select('two');
        tabs.moveSelection('one', 'next');

        expect(tabs.isDisabled()).toBe(true);
        expect(tabs.selectedValue()).toBe('one');
    });

    it('syncs checkbox indeterminate and CVA disabled states with the native input', async () => {
        const fixture = TestBed.createComponent(UiCheckboxComponent);
        fixture.componentRef.setInput('indeterminate', true);
        await fixture.whenStable();

        const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;

        expect(input.indeterminate).toBe(true);
        expect(input.getAttribute('aria-checked')).toBe('mixed');

        input.click();
        await fixture.whenStable();

        expect(input.checked).toBe(true);
        expect(input.indeterminate).toBe(false);
        expect(input.getAttribute('aria-checked')).toBe('true');

        fixture.componentInstance.setDisabledState(true);
        await fixture.whenStable();

        expect(input.disabled).toBe(true);
    });

    it('renders the single-date calendar as a labeled grid with one roving tab stop', async () => {
        const fixture = TestBed.createComponent(UiCalendarComponent);
        const onTouched = vi.fn();
        fixture.componentInstance.registerOnTouched(onTouched);
        await fixture.whenStable();

        const grid = fixture.nativeElement.querySelector('[role="grid"]') as HTMLElement;
        const dayButtons = Array.from(
            fixture.nativeElement.querySelectorAll('button[role="gridcell"]'),
        ) as HTMLButtonElement[];
        const tabStops = dayButtons.filter((button) => button.tabIndex === 0);

        expect(grid.getAttribute('aria-label')).toBeTruthy();
        expect(tabStops).toHaveLength(1);
        expect(tabStops[0]?.getAttribute('aria-label')).toMatch(/[A-Za-z]/);

        const previousDate = tabStops[0]?.dataset['date'];
        tabStops[0]?.focus();
        await fixture.whenStable();
        expect(onTouched).not.toHaveBeenCalled();

        tabStops[0]?.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'ArrowRight',
            bubbles: true,
        }));
        await fixture.whenStable();

        const nextTabStops = Array.from(
            fixture.nativeElement.querySelectorAll('button[role="gridcell"][tabindex="0"]'),
        ) as HTMLButtonElement[];

        expect(nextTabStops).toHaveLength(1);
        expect(nextTabStops[0]?.dataset['date']).not.toBe(previousDate);
        expect(onTouched).not.toHaveBeenCalled();

        nextTabStops[0]?.focus();
        nextTabStops[0]?.click();
        await fixture.whenStable();
        // Selecting within the grid changes the value without ending the interaction. Call CVA
        // onTouched only when focus leaves so updateOn: 'blur' waits for the user to exit the
        // calendar.
        expect(onTouched).not.toHaveBeenCalled();

        const outsideButton = fixture.nativeElement.ownerDocument.createElement('button');
        fixture.nativeElement.ownerDocument.body.appendChild(outsideButton);
        try {
            outsideButton.focus();
            await fixture.whenStable();
            expect(onTouched).toHaveBeenCalledTimes(1);
        } finally {
            outsideButton.remove();
        }

        fixture.componentInstance.setDisabledState(true);
        await fixture.whenStable();

        expect(fixture.nativeElement.querySelectorAll('button[role="gridcell"][tabindex="0"]'))
            .toHaveLength(0);
    });

    it('labels both range calendar grids fully and keeps a single tab stop', async () => {
        const fixture = TestBed.createComponent(UiRangeCalendarComponent);
        const onTouched = vi.fn();
        fixture.componentInstance.registerOnTouched(onTouched);
        await fixture.whenStable();

        const group = fixture.nativeElement.querySelector('[role="group"]') as HTMLElement;
        const grids = fixture.nativeElement.querySelectorAll('[role="grid"]');
        const dayButtons = Array.from(
            fixture.nativeElement.querySelectorAll('button[role="gridcell"]'),
        ) as HTMLButtonElement[];
        const tabStops = dayButtons.filter((button) => button.tabIndex === 0);

        // The library's source language is Russian. The default name now uses $localize.
        // Translation and explicit overrides are covered in default-label-localization.spec.ts
        // without changing group semantics.
        expect(group.getAttribute('aria-label')).toBe('Диапазон дат');
        expect(grids.length).toBe(2);
        expect(tabStops).toHaveLength(1);
        expect(tabStops[0]?.hasAttribute('data-outside-month')).toBe(false);
        expect(tabStops[0]?.getAttribute('aria-label')).toMatch(/[A-Za-z]/);

        tabStops[0]?.focus();
        await fixture.whenStable();
        expect(onTouched).not.toHaveBeenCalled();

        tabStops[0]?.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'ArrowRight',
            bubbles: true,
        }));
        await fixture.whenStable();

        const nextTabStop = fixture.nativeElement.querySelector(
            'button[role="gridcell"][tabindex="0"]',
        ) as HTMLButtonElement;

        expect(onTouched).not.toHaveBeenCalled();

        nextTabStop.focus();
        nextTabStop.click();
        await fixture.whenStable();
        // Both months of RangeCalendar form a single control. Moving between days and selecting a
        // date must remain separate from CVA blur handling.
        expect(onTouched).not.toHaveBeenCalled();

        const outsideButton = fixture.nativeElement.ownerDocument.createElement('button');
        fixture.nativeElement.ownerDocument.body.appendChild(outsideButton);
        try {
            outsideButton.focus();
            await fixture.whenStable();
            expect(onTouched).toHaveBeenCalledTimes(1);
        } finally {
            outsideButton.remove();
        }
    });

    it('includes direct top-level links in menubar arrow navigation', async () => {
        const fixture = TestBed.createComponent(NavigationMenuTestHostComponent);
        await fixture.whenStable();

        const trigger = fixture.nativeElement.querySelector(
            'ui-navigation-menu-trigger button',
        ) as HTMLButtonElement;
        const link = fixture.nativeElement.querySelector(
            'a[href="#docs"]',
        ) as HTMLAnchorElement;
        const nestedLink = fixture.nativeElement.querySelector(
            'a[href="#nested"]',
        ) as HTMLAnchorElement;

        expect(trigger.tabIndex).toBe(0);
        expect(link.tabIndex).toBe(-1);

        trigger.focus();
        trigger.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'ArrowRight',
            bubbles: true,
        }));
        await fixture.whenStable();

        expect(link.getAttribute('role')).toBe('menuitem');
        expect(link.ownerDocument.activeElement).toBe(link);
        expect(trigger.tabIndex).toBe(-1);
        expect(link.tabIndex).toBe(0);

        link.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'ArrowLeft',
            bubbles: true,
        }));
        await fixture.whenStable();

        expect(link.ownerDocument.activeElement).toBe(trigger);
        expect(link.ownerDocument.activeElement).not.toBe(nestedLink);
    });
});

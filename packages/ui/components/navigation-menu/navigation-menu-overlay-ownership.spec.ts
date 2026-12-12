import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
    UiNavigationMenuComponent,
    UiNavigationMenuContentComponent,
    UiNavigationMenuItemComponent,
    UiNavigationMenuListComponent,
    UiNavigationMenuTriggerComponent,
} from '@ui/components/navigation-menu';
import {
    UiDropdownMenuComponent,
    UiDropdownMenuContentComponent,
    UiDropdownMenuItemComponent,
    UiDropdownMenuTriggerDirective,
} from '@ui/components/dropdown-menu';
import {
    UiPopoverComponent,
    UiPopoverContentComponent,
    UiPopoverTriggerDirective,
} from '@ui/components/popover';
import { UiDialogService } from '@ui/components/dialog';

/**
 * Place two anchored children inside the navigation menu and a focus target outside. The menu still
 * owns both child portals even though their DOM nodes live elsewhere.
 */
@Component({
    imports: [
        UiNavigationMenuComponent,
        UiNavigationMenuContentComponent,
        UiNavigationMenuItemComponent,
        UiNavigationMenuListComponent,
        UiNavigationMenuTriggerComponent,
        UiDropdownMenuComponent,
        UiDropdownMenuContentComponent,
        UiDropdownMenuItemComponent,
        UiDropdownMenuTriggerDirective,
        UiPopoverComponent,
        UiPopoverContentComponent,
        UiPopoverTriggerDirective,
    ],
    template: `
        <ui-navigation-menu defaultValue="products">
            <ui-navigation-menu-list>
                <ui-navigation-menu-item value="products">
                    <ui-navigation-menu-trigger>Продукты</ui-navigation-menu-trigger>
                    <ui-navigation-menu-content>
                        <ui-dropdown-menu>
                            <button id="navigation-child-menu" uiDropdownMenuTrigger>
                                Действия
                            </button>
                            <ui-dropdown-menu-content>
                                <ui-dropdown-menu-item>Дочернее действие</ui-dropdown-menu-item>
                            </ui-dropdown-menu-content>
                        </ui-dropdown-menu>
                        <ui-popover>
                            <button id="navigation-child-popover" uiPopoverTrigger>
                                Подробности
                            </button>
                            <ui-popover-content>
                                <input id="navigation-child-editor" />
                            </ui-popover-content>
                        </ui-popover>
                    </ui-navigation-menu-content>
                </ui-navigation-menu-item>
            </ui-navigation-menu-list>
        </ui-navigation-menu>
        <button id="navigation-external">Внешнее действие</button>
    `,
})
class NavigationOverlayOwnershipHost {}

/**
 * Open an independent modal with its own focus scope outside the menu.
 */
@Component({ template: '<button id="navigation-independent-dialog">Независимое окно</button>' })
class NavigationIndependentDialog {}

/**
 * Find a required native button or field in a document containing portals.
 *
 * @param selector Selector for the expected UI element.
 * @returns The matching HTML element for focus and pointer events.
 * @throws If the fixture did not create the required element.
 */
function ownershipElement(selector: string): HTMLElement {
    const element = document.querySelector<HTMLElement>(selector);
    if (!element) {
        throw new Error(`No navigation element matches ${selector}.`);
    }
    return element;
}

describe('NavigationMenu ownership of child portals', () => {
    it.each(['menu', 'popover'] as const)(
        'keeps the menu open through focus, pointerdown, and mouse leave on %s',
        async (kind) => {
            const fixture = TestBed.createComponent(NavigationOverlayOwnershipHost);
            await fixture.whenStable();
            const root = fixture.debugElement.query(By.directive(UiNavigationMenuComponent));
            const navigation = root.injector.get(UiNavigationMenuComponent);
            const trigger = ownershipElement(`#navigation-child-${kind}`);
            trigger.focus();
            trigger.click();
            await fixture.whenStable();
            const child = ownershipElement(
                kind === 'menu'
                    ? '[data-ui-dropdown-menu-overlay] [role="menuitem"]'
                    : '#navigation-child-editor',
            );
            child.focus();
            child.dispatchEvent(
                new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }),
            );
            root.nativeElement.dispatchEvent(
                new PointerEvent('pointerleave', { pointerType: 'mouse' }),
            );
            await fixture.whenStable();

            expect(navigation.value()).toBe('products');
            expect(document.activeElement).toBe(child);

            ownershipElement('#navigation-external').focus();
            await fixture.whenStable();
            expect(navigation.value()).toBeNull();
        },
    );

    it('closes the menu when an independent dialog above it receives focus', async () => {
        const fixture = TestBed.createComponent(NavigationOverlayOwnershipHost);
        await fixture.whenStable();
        const navigation = fixture.debugElement
            .query(By.directive(UiNavigationMenuComponent))
            .injector.get(UiNavigationMenuComponent);
        ownershipElement('#navigation-child-menu').focus();
        const dialog = TestBed.inject(UiDialogService).open(NavigationIndependentDialog, {
            autoFocus: false,
        });
        await fixture.whenStable();

        ownershipElement('#navigation-independent-dialog').focus();
        await fixture.whenStable();

        expect(navigation.value()).toBeNull();
        dialog.dispose();
    });

    it('still dismisses the menu on a genuine outside press', async () => {
        const fixture = TestBed.createComponent(NavigationOverlayOwnershipHost);
        await fixture.whenStable();
        const navigation = fixture.debugElement
            .query(By.directive(UiNavigationMenuComponent))
            .injector.get(UiNavigationMenuComponent);

        ownershipElement('#navigation-external').dispatchEvent(
            new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }),
        );
        await fixture.whenStable();

        expect(navigation.value()).toBeNull();
    });
});

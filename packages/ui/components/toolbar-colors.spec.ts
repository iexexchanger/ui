import {Component} from '@angular/core';
import {TestBed} from '@angular/core/testing';

import {
    UiNavigationMenuComponent,
    UiNavigationMenuItemComponent,
    UiNavigationMenuLinkDirective,
    UiNavigationMenuListComponent,
    UiNavigationMenuTriggerComponent,
} from '@ui/components/navigation-menu';
import {UiToolbarShellComponent} from '@ui/components/toolbar';

@Component({
    imports: [
        UiNavigationMenuComponent,
        UiNavigationMenuItemComponent,
        UiNavigationMenuLinkDirective,
        UiNavigationMenuListComponent,
        UiNavigationMenuTriggerComponent,
        UiToolbarShellComponent,
    ],
    template: `
        <ui-toolbar-shell>
            <ui-navigation-menu>
                <ui-navigation-menu-list>
                    <ui-navigation-menu-item value="products">
                        <ui-navigation-menu-trigger>Products</ui-navigation-menu-trigger>
                    </ui-navigation-menu-item>
                    <ui-navigation-menu-item value="docs">
                        <a uiNavigationMenuLink href="#docs">Docs</a>
                    </ui-navigation-menu-item>
                </ui-navigation-menu-list>
            </ui-navigation-menu>
        </ui-toolbar-shell>
    `,
})
class ToolbarColorsTestHostComponent {}

describe('UiToolbarShellComponent color context', () => {
    it('passes the toolbar palette to nested navigation controls', async () => {
        const fixture = TestBed.createComponent(ToolbarColorsTestHostComponent);
        await fixture.whenStable();

        const shell = fixture.nativeElement.querySelector('ui-toolbar-shell') as HTMLElement;
        const trigger = fixture.nativeElement.querySelector(
            'ui-navigation-menu-trigger button',
        ) as HTMLButtonElement;
        const link = fixture.nativeElement.querySelector('a[href="#docs"]') as HTMLAnchorElement;

        expect(getComputedStyle(shell).getPropertyValue('--ui-navigation-menu-foreground').trim())
            .toBe('var(--toolbar-foreground, var(--foreground))');
        expect(trigger.className).toContain(
            'text-[var(--ui-navigation-menu-resolved-foreground)]',
        );
        expect(link.className).toContain(
            'hover:bg-[var(--ui-navigation-menu-resolved-accent)]',
        );
    });
});

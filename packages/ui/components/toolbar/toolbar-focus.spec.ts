import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiToolbarMainComponent,
    UiToolbarShellComponent,
    UiToolbarTopbarComponent,
} from '@ui/components/toolbar';

/**
 * Model a header that moves contacts into the main row when collapsed. A persistent button allows
 * separate checks for an already rendered focus target.
 */
@Component({
    imports: [UiToolbarMainComponent, UiToolbarShellComponent, UiToolbarTopbarComponent],
    template: `
        <ui-toolbar-shell>
            <ui-toolbar-topbar [desktopOnly]="false" [collapsed]="collapsed()">
                <button>Контакты</button>
            </ui-toolbar-topbar>
            <ui-toolbar-main>
                <button disabled>Недоступно</button>
                @if (permanent() || collapsed()) {
                    <button>Связаться</button>
                }
            </ui-toolbar-main>
        </ui-toolbar-shell>
        <button>Вне шапки</button>
    `,
})
class ToolbarFocusHost {
    readonly collapsed = signal(false);
    readonly permanent = signal(false);
}

describe('Toolbar focus transfer between rows', () => {
    beforeEach(() => {
        // Supply the layout missing in jsdom and keep the actual disabled, inert, and tabIndex
        // checks.
        const rect = new DOMRect(0, 0, 80, 24);
        const rects = Object.assign([rect], {
            item: (index: number) => (index === 0 ? rect : null),
        });
        vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue(rects);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it.each([
        { permanent: false, name: 'newly visible' },
        { permanent: true, name: 'persistent' },
    ])('moves focus to the $name button in the main row', async ({ permanent }) => {
        const fixture = TestBed.createComponent(ToolbarFocusHost);
        fixture.componentInstance.permanent.set(permanent);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const top = host.querySelector<HTMLButtonElement>('ui-toolbar-topbar button');
        top?.focus();
        await fixture.whenStable();
        expect(document.activeElement).toBe(top);

        fixture.componentInstance.collapsed.set(true);
        await fixture.whenStable();
        const target = host.querySelector('ui-toolbar-main button:enabled');
        expect(target?.textContent).toBe('Связаться');
        expect(document.activeElement).toBe(target);
    });

    it('leaves focus on a button outside the header', async () => {
        const fixture = TestBed.createComponent(ToolbarFocusHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const outside = host.querySelector<HTMLButtonElement>('ui-toolbar-shell + button');
        outside?.focus();
        await fixture.whenStable();
        fixture.componentInstance.collapsed.set(true);
        await fixture.whenStable();
        expect(document.activeElement).toBe(outside);
    });
});

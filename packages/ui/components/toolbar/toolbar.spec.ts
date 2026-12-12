import {Component, signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {UiToolbarTopbarComponent} from '@ui/components/toolbar';

/** Exercise interactive top bar content as its state changes externally. */
@Component({
    imports: [UiToolbarTopbarComponent],
    template: `<ui-toolbar-topbar [collapsed]="collapsed()" [desktopOnly]="false">
        <a href="#contacts">Контакты</a>
    </ui-toolbar-topbar>`,
})
class TopbarHost {
    readonly collapsed = signal(false);
}

describe('Header top bar', () => {
    it('removes hidden content from focus and the accessibility tree and restores it on expansion', async () => {
        const fixture = TestBed.createComponent(TopbarHost);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const topbar = host.querySelector<HTMLElement>('ui-toolbar-topbar');
        const originalLink = host.querySelector('a');
        expect(topbar?.hasAttribute('inert')).toBe(false);
        fixture.componentInstance.collapsed.set(true);
        await fixture.whenStable();
        expect(topbar?.hasAttribute('inert')).toBe(true);
        expect(topbar?.getAttribute('aria-hidden')).toBe('true');
        fixture.componentInstance.collapsed.set(false);
        await fixture.whenStable();
        expect(topbar?.hasAttribute('inert')).toBe(false);
        expect(topbar?.getAttribute('aria-hidden')).toBeNull();
        expect(host.querySelector('a')).toBe(originalLink);
    });
});

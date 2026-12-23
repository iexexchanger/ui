import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiBidiTextDirective,
    UiFocusRegionDirective,
    UiLiveAnnouncementsComponent,
} from '@ui/core/viewport';

/**
 * Models a narrow RTL scroll container with fixed margins reserved for pinned controls.
 */
@Component({
    imports: [UiBidiTextDirective, UiFocusRegionDirective],
    template: `
        <section dir="rtl" uiFocusRegion [focusInsets]="{ top: 38, bottom: bottom() }">
            <button><bdi uiBidiText="ltr">−12.50 AED</bdi></button>
        </section>
    `,
})
class StickyHost {
    readonly bottom = signal(30);
}

describe('Accessible workspaces', () => {
    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('isolates a signed value and exposes the focused control above the footer', async () => {
        vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
        const fixture = TestBed.createComponent(StickyHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const region = host.querySelector('section');
        const button = host.querySelector('button');
        if (!region || !button) throw new Error('Focus boundaries are missing.');
        expect(host.querySelector('bdi')?.getAttribute('dir')).toBe('ltr');
        expect(host.querySelector('bdi')?.textContent).toBe('−12.50 AED');
        vi.spyOn(region, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 300, 200));
        vi.spyOn(region, 'clientWidth', 'get').mockReturnValue(300);
        vi.spyOn(region, 'clientHeight', 'get').mockReturnValue(200);
        vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(30, 165, 100, 30));
        button.focus();
        vi.advanceTimersToNextFrame();
        await fixture.whenStable();
        expect(region.scrollTop).toBe(25);
        fixture.destroy();
    });

    it('coalesces five routine summaries and never republishes initial SSR state', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const fixture = TestBed.createComponent(UiLiveAnnouncementsComponent);
        const host: HTMLElement = fixture.nativeElement;
        fixture.componentRef.setInput('message', 'Initial state');
        fixture.componentRef.setInput('delay', 120);
        await fixture.whenStable();
        vi.advanceTimersByTime(125);
        expect(host.textContent?.trim()).toBe('');
        for (let count = 1; count <= 5; count++) {
            fixture.componentRef.setInput('message', count + ' results');
            await fixture.whenStable();
        }
        vi.advanceTimersByTime(119);
        await fixture.whenStable();
        expect(host.textContent?.trim()).toBe('');
        vi.advanceTimersByTime(1);
        await fixture.whenStable();
        expect(host.querySelector('[role="status"]')?.textContent?.trim()).toBe('5 results');
        fixture.componentRef.setInput('message', 'Stale update');
        await fixture.whenStable();
        fixture.componentRef.setInput('message', 'Retry needed');
        fixture.componentRef.setInput('priority', 'assertive');
        await fixture.whenStable();
        expect(host.querySelector('[role="alert"]')?.textContent?.trim()).toBe('Retry needed');
        vi.advanceTimersByTime(120);
        await fixture.whenStable();
        expect(host.querySelector('[role="status"]')?.textContent?.trim()).toBe('');
    });

    it('keeps focus visible when the sticky footer grows without resizing its scroll port', async () => {
        vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
        const fixture = TestBed.createComponent(StickyHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const region = host.querySelector('section');
        const button = host.querySelector('button');
        if (!region || !button) throw new Error('Focus boundaries are missing.');
        vi.spyOn(region, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 300, 200));
        vi.spyOn(region, 'clientHeight', 'get').mockReturnValue(200);
        vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(30, 135, 100, 30));
        button.focus();
        vi.advanceTimersToNextFrame();
        await fixture.whenStable();
        expect(region.scrollTop).toBe(0);
        fixture.componentInstance.bottom.set(60);
        await fixture.whenStable();
        vi.advanceTimersToNextFrame();
        await fixture.whenStable();
        expect(region.scrollTop).toBe(25);
        fixture.componentInstance.bottom.set(80);
        await fixture.whenStable();
        fixture.destroy();
        vi.advanceTimersToNextFrame();
        expect(region.scrollTop).toBe(25);
    });
});

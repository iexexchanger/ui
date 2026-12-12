import { CdkScrollable } from '@angular/cdk/scrolling';
import { Overlay } from '@angular/cdk/overlay';
import { Component, ViewChild } from '@angular/core';
import type { AfterViewInit, ElementRef, TemplateRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiAnchoredOverlay } from '@ui/core/overlay/anchored-overlay';
import { observeDomListeners } from '../../../../tools/testing/dom-resources';

/**
 * Mount the anchor inside both ordinary and CDK scroll containers. Use the portal and an unrelated
 * container to check which scroll events matter.
 */
@Component({
    imports: [CdkScrollable],
    template: `
        <div #ancestor style="overflow: auto; height: 100px">
            <div #registered cdkScrollable><button #anchor>Якорь</button></div>
        </div>
        <div #unrelated></div>
        <ng-template #content><div class="ui-anchored-overlay"><input /></div></ng-template>
    `,
})
class AnchoredScrollHost implements AfterViewInit {
    @ViewChild('ancestor', { static: true }) ancestor: ElementRef<HTMLElement> | undefined;
    @ViewChild('registered', { static: true }) registered: ElementRef<HTMLElement> | undefined;
    @ViewChild('anchor', { static: true }) anchor: ElementRef<HTMLElement> | undefined;
    @ViewChild('unrelated', { static: true }) unrelated: ElementRef<HTMLElement> | undefined;
    @ViewChild('content', { static: true }) content: TemplateRef<unknown> | undefined;
    readonly floating = new UiAnchoredOverlay();

    /**
     * Create a real portal once the template and anchor exist.
     */
    ngAfterViewInit(): void {
        this.synchronize(true);
    }

    /**
     * Changes one portal's visibility without recreating the host.
     * @param open Whether to show the panel at this step.
     */
    synchronize(open: boolean): void {
        this.floating.synchronize({
            open,
            anchor: requiredQuery(this.anchor).nativeElement,
            template: requiredQuery(this.content),
            side: 'bottom',
            align: 'start',
            sideOffset: 4,
            alignOffset: 0,
            collisionPadding: 8,
            onOutside: () => undefined,
            onKeydown: () => undefined,
            onDetach: () => undefined,
        });
    }
}

/**
 * Checks a decorator query supported by the JIT test host.
 * @param value Query result after view creation.
 * @returns Available template or ElementRef.
 * @throws If the required view is still missing.
 */
function requiredQuery<T>(value: T | undefined): T {
    if (value === undefined) {
        throw new Error('A required part of the test host was not created.');
    }
    return value;
}

/**
 * Allows one measurement pass through the shared animation frame scheduler without a fixed delay.
 * @returns Completion of the test window's next animation frame.
 */
function nextFrame(): Promise<void> {
    return new Promise((resolve) => window.requestAnimationFrame(() => resolve()));
}

afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.useRealTimers();
});

describe('UiAnchoredOverlay in standard scroll containers', () => {
    it('updates layout on a non-bubbling ancestor scroll without cdkScrollable', async () => {
        const fixture = TestBed.createComponent(AnchoredScrollHost);
        await fixture.whenStable();
        const host = fixture.componentInstance;
        const panel = host.floating.getPanel();
        const pane = panel?.closest<HTMLElement>('.cdk-overlay-pane');
        vi.spyOn(requiredQuery(host.anchor).nativeElement, 'getBoundingClientRect')
            .mockReturnValue(new DOMRect(100, 80, 120, 30));

        requiredQuery(host.ancestor).nativeElement.dispatchEvent(new Event('scroll'));
        await nextFrame();
        await fixture.whenStable();

        expect(pane?.style.getPropertyValue('--anchor-width')).toBe('120px');
        expect(host.floating.getPanel()).toBe(panel);
    });

    it('coalesces CDK container and document scroll events into one reposition per frame', async () => {
        const createOverlay = vi.spyOn(TestBed.inject(Overlay), 'create');
        const fixture = TestBed.createComponent(AnchoredScrollHost);
        await fixture.whenStable();
        const result = createOverlay.mock.results[0];
        if (result?.type !== 'return') {
            throw new Error('The test portal did not create an OverlayRef.');
        }
        const updatePosition = vi.spyOn(result.value, 'updatePosition');
        vi.useFakeTimers();

        requiredQuery(fixture.componentInstance.registered).nativeElement.dispatchEvent(new Event('scroll'));
        document.dispatchEvent(new Event('scroll'));
        await vi.advanceTimersByTimeAsync(40);
        await fixture.whenStable();

        expect(updatePosition).toHaveBeenCalledTimes(1);
    });

    it('skips anchor measurement when the panel or an unrelated container scrolls', async () => {
        const fixture = TestBed.createComponent(AnchoredScrollHost);
        await fixture.whenStable();
        const host = fixture.componentInstance;
        const measurements = vi.spyOn(requiredQuery(host.anchor).nativeElement, 'getBoundingClientRect');

        requiredQuery(host.unrelated).nativeElement.dispatchEvent(new Event('scroll'));
        host.floating.getPanel()?.dispatchEvent(new Event('scroll'));
        await nextFrame();
        await fixture.whenStable();

        expect(measurements).not.toHaveBeenCalled();
    });

    it('removes the capture listener and cancels the frame on close and destroy', async () => {
        const listeners = observeDomListeners(document, ['scroll']);
        try {
            const fixture = TestBed.createComponent(AnchoredScrollHost);
            await fixture.whenStable();
            const host = fixture.componentInstance;
            expect(listeners.remaining()).toEqual(['scroll:capture']);
            const measurements = vi.spyOn(requiredQuery(host.anchor).nativeElement, 'getBoundingClientRect');

            requiredQuery(host.ancestor).nativeElement.dispatchEvent(new Event('scroll'));
            host.synchronize(false);
            await nextFrame();
            await fixture.whenStable();
            expect(measurements).not.toHaveBeenCalled();
            expect(listeners.remaining()).toEqual([]);

            host.synchronize(true);
            await fixture.whenStable();
            expect(listeners.remaining()).toEqual(['scroll:capture']);
            fixture.destroy();
            expect(listeners.remaining()).toEqual([]);
        } finally {
            listeners.restore();
        }
    });
});

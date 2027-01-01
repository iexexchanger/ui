import { ViewportScroller } from '@angular/common';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';

import { ExampleGridDirective } from './example-grid.directive';

/**
 * A controlled pair of slots models an eager target after a deferred neighbor.
 * Changing the signal completes the neighboring load without a timer or a real request.
 */
@Component({
    imports: [ExampleGridDirective],
    template: `
        <div iexExampleGrid>
            <section class="example-slot">
                @if (loading()) {
                    <div data-example-pending="carousel"></div>
                }
            </section>
            <section class="example-slot">
                <h2 id="scroll-area-examples">Scroll Area</h2>
            </section>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class LinkedGrid {
    readonly loading = signal(true);
}

/**
 * The first layout leaves the heading at 90 px. A late font changes the scroll position
 * before the previous card expands. Only the remaining viewport displacement needs correction.
 */
async function loadNeighbor(interaction?: Event): Promise<ReturnType<typeof vi.fn>> {
    const fragment = 'scroll-area-examples';
    const scroller = { scrollToAnchor: vi.fn() };
    TestBed.configureTestingModule({
        providers: [
            { provide: ViewportScroller, useValue: scroller },
            {
                provide: ActivatedRoute,
                useValue: { snapshot: { fragment }, fragment: of(fragment) },
            },
        ],
    });
    const fixture = TestBed.createComponent(LinkedGrid);
    let top = 90;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ): DOMRect {
        return new DOMRect(0, this.id === fragment ? top : 0, 200, 40);
    });
    const scrollBy = vi.fn();
    vi.stubGlobal('scrollBy', scrollBy);
    vi.stubGlobal('scrollY', 3700);
    await fixture.whenStable();
    expect(scroller.scrollToAnchor).toHaveBeenCalledTimes(1);

    if (interaction) window.dispatchEvent(interaction);
    vi.stubGlobal('scrollY', 4738);
    top = 2826;
    fixture.componentInstance.loading.set(false);
    await fixture.whenStable();
    return scrollBy;
}

describe('direct links into deferred examples', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('corrects the remaining shift after the browser partially anchors the page', async () => {
        const scroll = await loadNeighbor();
        expect(scroll).toHaveBeenCalledExactlyOnceWith({ top: 2736, behavior: 'instant' });
    });

    for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
        it(`leaves the new position alone after ${event}`, async () => {
            const scroll = await loadNeighbor(new Event(event));
            expect(scroll).not.toHaveBeenCalled();
        });
    }
});

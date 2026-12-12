import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiHorizontalScrollComponent } from '@ui/components/horizontal-scroll';

/** Supply geometry for jsdom using the negative scrollLeft model of modern RTL layouts. */
vi.mock('@angular/cdk/platform', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@angular/cdk/platform')>()),
    getRtlScrollAxisType: () => 1,
}));

@Component({
    imports: [UiHorizontalScrollComponent],
    template: `
        <ui-horizontal-scroll [itemSelector]="selector()">
            <div data-ui-horizontal-scroll-item tabindex="0">
                Первый
                <input aria-label="Поиск" />
            </div>
            <div data-ui-horizontal-scroll-item tabindex="0">
                Второй
                <div role="slider" tabindex="0"></div>
            </div>
            <div data-ui-horizontal-scroll-item tabindex="0">Третий</div>
        </ui-horizontal-scroll>
    `,
})
class ScrollHost {
    readonly selector = signal('[data-ui-horizontal-scroll-item]');
}

/** Return a standard DOMRect without mocking components or events. */
function rect(left: number, width: number): DOMRect {
    return {
        left,
        right: left + width,
        top: 0,
        bottom: 40,
        width,
        height: 40,
        x: left,
        y: 0,
        toJSON: () => ({}),
    };
}

describe('Horizontal scrolling in RTL and nested keyboard interaction', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
    });

    /** Mock only layout so scroll events update actual Angular state. */
    async function setup(rtl: boolean) {
        const fixture = TestBed.createComponent(ScrollHost);
        await fixture.whenStable();
        const root = fixture.nativeElement as HTMLElement;
        const scroller = root.querySelector<HTMLElement>('.ui-horizontal-scroll__scroller');
        if (!scroller) throw new Error('Missing scroll container.');
        scroller.style.direction = rtl ? 'rtl' : 'ltr';
        Object.defineProperties(scroller, {
            scrollWidth: { configurable: true, value: 800 },
            clientWidth: { configurable: true, value: 200 },
            offsetWidth: { configurable: true, value: 200 },
        });
        vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue(rect(100, 200));
        const items = [...root.querySelectorAll<HTMLElement>('[data-ui-horizontal-scroll-item]')];
        items.forEach((item, index) => {
            Object.defineProperty(item, 'offsetWidth', { configurable: true, value: 120 });
            // jsdom has no layout. Use the same client rectangle list that browsers leave empty for
            // hidden elements when checking focusability.
            vi.spyOn(item, 'getClientRects').mockImplementation(
                () => (item.hidden ? [] : [rect(0, 120)]) as unknown as DOMRectList,
            );
            vi.spyOn(item, 'getBoundingClientRect').mockImplementation(() => {
                const normalized = rtl ? scroller.scrollLeft + 600 : scroller.scrollLeft;
                return rect(100 + (rtl ? 2 - index : index) * 300 - normalized, 120);
            });
        });
        const scroll = vi
            .spyOn(scroller, 'scrollTo')
            .mockImplementation((options: ScrollToOptions | number) => {
                if (typeof options === 'object')
                    scroller.scrollLeft = options.left ?? scroller.scrollLeft;
                scroller.dispatchEvent(new Event('scroll'));
            });
        scroller.dispatchEvent(new Event('scroll'));
        await fixture.whenStable();
        return { fixture, root, scroller, items, scroll };
    }

    it('shows the physical left arrow at the right edge in RTL and maps its target to negative scrollLeft', async () => {
        const { fixture, root, scroller, scroll } = await setup(true);
        const left = root.querySelector<HTMLButtonElement>('.ui-horizontal-scroll__arrow--left');
        expect(left).not.toBeNull();
        expect(root.querySelector('.ui-horizontal-scroll__arrow--right')).toBeNull();
        left?.click();
        expect(scroll.mock.calls[0]?.[0]).toMatchObject({ left: -312 });
        expect(scroller.scrollLeft).toBe(-312);
        await fixture.whenStable();
        expect(root.querySelector('.ui-horizontal-scroll__arrow--right')).not.toBeNull();
    });

    it.each(['страница', 'клавиатура'])('measures each card once per transition for %s', async (action) => {
        const { fixture, root, scroller, items } = await setup(false);
        const first = items[0];
        const next = root.querySelector<HTMLButtonElement>('.ui-horizontal-scroll__arrow--right');
        if (!first || !next) throw new Error('Missing navigation controls.');
        first.focus();
        await fixture.whenStable();
        for (const item of items) vi.mocked(item.getBoundingClientRect).mockClear();
        if (action === 'страница') {
            next.click();
        } else {
            first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
        }
        await fixture.whenStable();
        expect(scroller.scrollLeft).toBeGreaterThan(0);
        for (const item of items) expect(item.getBoundingClientRect).toHaveBeenCalledTimes(1);
    });

    it.each([
        { rtl: false, middleLeft: 300 },
        { rtl: true, middleLeft: 300 },
        { rtl: false, middleLeft: 55 },
    ])('keeps the focused card fully visible between newly shown arrows (RTL $rtl, X $middleLeft)', async ({ rtl, middleLeft }) => {
        const { fixture, root, scroller, items } = await setup(rtl);
        const [first, middle] = items;
        if (!first || !middle) throw new Error('Missing cards for navigation.');
        vi.mocked(middle.getBoundingClientRect).mockImplementation(() => {
            const normalizedLeft = rtl ? scroller.scrollLeft + 600 : scroller.scrollLeft;
            return rect(100 + middleLeft - normalizedLeft, 120);
        });
        first.focus();
        await fixture.whenStable();
        first.dispatchEvent(new KeyboardEvent('keydown', {
            key: rtl ? 'ArrowLeft' : 'ArrowRight', bubbles: true, cancelable: true,
        }));
        await fixture.whenStable();

        expect(document.activeElement).toBe(middle);
        expect(root.querySelectorAll('.ui-horizontal-scroll__arrow')).toHaveLength(2);
        const card = middle.getBoundingClientRect();
        const frame = scroller.getBoundingClientRect();
        // The template's size-7 class reserves 28 px on each side of the container.
        expect(card.left).toBeGreaterThanOrEqual(frame.left + 28);
        expect(card.right).toBeLessThanOrEqual(frame.right - 28);
    });

    it('clamps elastic overscroll at the edge and reveals a hidden RTL item on focus', async () => {
        const { fixture, root, scroller, items, scroll } = await setup(true);
        scroller.scrollLeft = -700;
        scroller.dispatchEvent(new Event('scroll'));
        await fixture.whenStable();
        expect(root.querySelector('.ui-horizontal-scroll__arrow--left')).toBeNull();
        expect(root.querySelector('.ui-horizontal-scroll__arrow--right')).not.toBeNull();
        scroller.scrollLeft = 0;
        scroller.dispatchEvent(new Event('scroll'));
        items[2]?.focus();
        expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ left: -600 }));
    });

    it('respects native and ARIA control keys, canceled events, modifiers, and IME input', async () => {
        const { root, scroller, scroll } = await setup(false);
        for (const control of root.querySelectorAll<HTMLElement>('input, [role="slider"]')) {
            const event = new KeyboardEvent('keydown', {
                key: 'Home',
                bubbles: true,
                cancelable: true,
            });
            control.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(false);
        }
        for (const options of [{ ctrlKey: true }, { shiftKey: true }, { isComposing: true }]) {
            const event = new KeyboardEvent('keydown', {
                key: 'End',
                bubbles: true,
                cancelable: true,
                ...options,
            });
            scroller.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(false);
        }
        const cancelled = new KeyboardEvent('keydown', {
            key: 'End',
            bubbles: true,
            cancelable: true,
        });
        cancelled.preventDefault();
        scroller.dispatchEvent(cancelled);
        expect(scroll).not.toHaveBeenCalled();
    });

    it('moves physically left on ArrowLeft in RTL and uses DOM order for Home', async () => {
        const { items } = await setup(true);
        const first = items[0];
        const second = items[1];
        first?.focus();
        first?.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }),
        );
        expect(document.activeElement).toBe(second);
        second?.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }),
        );
        expect(document.activeElement).toBe(first);
    });

    it('skips hidden and inert items during keyboard navigation to avoid losing focus', async () => {
        const { items } = await setup(false);
        items[1]!.hidden = true;
        items[0]!.focus();
        items[0]!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
        );
        expect(document.activeElement).toBe(items[2]);
        items[1]!.hidden = false;
        items[1]!.setAttribute('inert', '');
        items[2]!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }),
        );
        expect(document.activeElement).toBe(items[0]);
    });

    it('keeps the focused item in the safe area while revealing a wide neighbor', async () => {
        const { scroller, items, scroll } = await setup(false);
        // The current item is fully visible, but the previous item cannot fit beside it.
        vi.mocked(items[0]!.getBoundingClientRect).mockImplementation(() =>
            rect(100 - scroller.scrollLeft, 80),
        );
        vi.mocked(items[1]!.getBoundingClientRect).mockImplementation(() =>
            rect(200 - scroller.scrollLeft, 120),
        );
        scroller.scrollLeft = 100;
        scroller.dispatchEvent(new Event('scroll'));
        items[1]!.focus();
        expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ left: 60 }));
        expect(scroller.scrollLeft + 40).toBeLessThanOrEqual(100);
        expect(scroller.scrollLeft + scroller.clientWidth - 40).toBeGreaterThanOrEqual(220);
    });

    it('handles an invalid public itemSelector without throwing on native focus or click', async () => {
        const { fixture, items, scroll } = await setup(false);
        fixture.componentInstance.selector.set('[');
        await fixture.whenStable();
        items[0]!.focus();
        items[0]!.click();
        await fixture.whenStable();
        expect(scroll).not.toHaveBeenCalled();
    });
});

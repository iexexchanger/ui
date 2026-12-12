import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
    UiCarouselComponent,
    UiCarouselContentComponent,
    UiCarouselItemComponent,
} from '@ui/components/carousel';
import type { UiCarouselOptions, UiCarouselOrientation } from '@ui/components/carousel';

/**
 * Expose only the engine option used by keyboard navigation. Direction already reflects Embla
 * global options and breakpoints.
 */
interface TestCarouselEngine {
    readonly options: {
        readonly direction: 'ltr' | 'rtl';
    };
}

/**
 * jsdom lacks the layout Embla needs. Stub only the engine and keep Angular Content, conditional
 * DOM, keyboard events, and the motion media query.
 */
const engine = vi.hoisted(() => ({
    create: vi.fn(),
    instances: [] as Array<{
        destroy: ReturnType<typeof vi.fn>;
        off: ReturnType<typeof vi.fn>;
        on: ReturnType<typeof vi.fn>;
        reInit: ReturnType<typeof vi.fn>;
        scrollNext: ReturnType<typeof vi.fn>;
        scrollPrev: ReturnType<typeof vi.fn>;
        scrollTo: ReturnType<typeof vi.fn>;
        internalEngine: ReturnType<typeof vi.fn<() => TestCarouselEngine>>;
    }>,
}));
vi.mock('embla-carousel', () => ({ default: engine.create }));

/**
 * Use a custom width and gap. Track classes must stay off the wrapper to avoid doubling the
 * negative margins.
 */
@Component({
    imports: [UiCarouselComponent, UiCarouselContentComponent, UiCarouselItemComponent],
    template: `
        <ui-carousel slidesPerView="2" gap="12">
            <ui-carousel-content class="-ms-3" viewportClass="overflow-visible">
                <ui-carousel-item class="basis-1/2 ps-3">Первый</ui-carousel-item>
            </ui-carousel-content>
        </ui-carousel>
    `,
})
class CustomTrackHost {}

/**
 * Replace the viewport without destroying its parent carousel.
 */
@Component({
    imports: [UiCarouselComponent, UiCarouselContentComponent, UiCarouselItemComponent],
    template: `
        <ui-carousel [orientation]="orientation()" [opts]="options()">
            @if (visible()) {
                <ui-carousel-content>
                    <ui-carousel-item>
                        <input aria-label="Редактирование" />
                        <textarea aria-label="Описание"></textarea>
                        <select aria-label="Выбор">
                            <option>Первый</option>
                        </select>
                        <div contenteditable="true">Текст</div>
                        <div role="slider" tabindex="0" aria-label="Значение"></div>
                    </ui-carousel-item>
                </ui-carousel-content>
            }
        </ui-carousel>
    `,
})
class CarouselHost {
    readonly visible = signal(true);
    readonly orientation = signal<UiCarouselOrientation>('horizontal');
    readonly options = signal<UiCarouselOptions>({ axis: 'x', duration: 35 });
}

describe('Carousel behavior', () => {
    beforeEach(() => {
        engine.instances.length = 0;
        engine.create.mockReset();
        engine.create.mockImplementation(() => {
            const api = {
                destroy: vi.fn(),
                off: vi.fn(),
                on: vi.fn(),
                reInit: vi.fn(),
                scrollNext: vi.fn(),
                scrollPrev: vi.fn(),
                scrollTo: vi.fn(),
                internalEngine: vi.fn<() => TestCarouselEngine>(() => ({
                    options: { direction: 'ltr' },
                })),
                canScrollPrev: () => false,
                canScrollNext: () => true,
                selectedScrollSnap: () => 0,
                scrollSnapList: () => [0, 1],
            };
            engine.instances.push(api);
            return api;
        });
    });
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('inherits page direction, tracks dir changes, and honors explicit opts', async () => {
        const fixture = TestBed.createComponent(CarouselHost);
        const host: HTMLElement = fixture.nativeElement;
        host.dir = 'rtl';
        await fixture.whenStable();

        expect(engine.create.mock.calls[0]?.[1]).toMatchObject({
            direction: 'rtl',
            align: 'start',
        });
        const api = engine.instances[0];
        if (!api) throw new Error('Embla API is unavailable.');
        const reInit = vi.spyOn(api, 'reInit');
        host.dir = 'ltr';
        await Promise.resolve();
        await fixture.whenStable();
        expect(reInit).toHaveBeenLastCalledWith(
            expect.objectContaining({ direction: 'ltr' }),
            expect.any(Array),
        );

        fixture.componentInstance.options.set({ direction: 'rtl', align: 'center' });
        await fixture.whenStable();
        const viewport = host.querySelector('ui-carousel-content > div');
        expect(viewport?.getAttribute('dir')).toBe('rtl');
        expect(reInit).toHaveBeenLastCalledWith(
            expect.objectContaining({ direction: 'rtl', align: 'center' }),
            expect.any(Array),
        );

        fixture.componentInstance.visible.set(false);
        await fixture.whenStable();
        reInit.mockClear();
        host.dir = 'rtl';
        await Promise.resolve();
        await fixture.whenStable();
        expect(reInit).not.toHaveBeenCalled();
    });

    it('establishes a local viewport origin and bounds vertical track height', async () => {
        const fixture = TestBed.createComponent(CarouselHost);
        fixture.componentInstance.orientation.set('vertical');
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const viewport = host.querySelector('ui-carousel-content > div');
        expect(viewport?.classList.contains('relative')).toBe(true);
        expect(viewport?.classList.contains('h-[270px]')).toBe(true);
        expect(viewport?.firstElementChild?.classList.contains('h-full')).toBe(true);
        fixture.componentInstance.orientation.set('horizontal');
        await fixture.whenStable();
        expect(viewport?.classList.contains('h-[270px]')).toBe(false);
        expect(viewport?.firstElementChild?.classList.contains('h-full')).toBe(false);
    });

    it('applies custom spacing once and preserves the existing banner layout', async () => {
        const fixture = TestBed.createComponent(CustomTrackHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const viewport = host.querySelector('ui-carousel-content > div');
        expect(viewport?.classList.contains('overflow-visible')).toBe(true);
        expect(viewport?.firstElementChild?.classList.contains('-ms-3')).toBe(true);
        expect(host.querySelectorAll('.-ms-3')).toHaveLength(1);
        expect(host.querySelector('ui-carousel-item')?.classList.contains('basis-1/2')).toBe(true);
    });

    it('mirrors horizontal arrow keys according to the resolved Embla direction', async () => {
        const fixture = TestBed.createComponent(CarouselHost);
        // Breakpoints and globalOptions can override opts. Keyboard navigation must use the
        // effective engine settings.
        fixture.componentInstance.options.set({ direction: 'ltr' });
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const carousel = root.querySelector<HTMLElement>('ui-carousel');
        const api = engine.instances[0];
        if (!carousel || !api) throw new Error('Missing carousel or Embla API.');
        api.internalEngine.mockReturnValue({ options: { direction: 'rtl' } });
        carousel.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(api.scrollNext).toHaveBeenCalledOnce();
        expect(api.scrollPrev).not.toHaveBeenCalled();
        carousel.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(api.scrollPrev).toHaveBeenCalledOnce();

        api.internalEngine.mockReturnValue({ options: { direction: 'ltr' } });
        carousel.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(api.scrollPrev).toHaveBeenCalledTimes(2);

        fixture.componentInstance.orientation.set('vertical');
        await fixture.whenStable();
        api.internalEngine.mockReturnValue({ options: { direction: 'rtl' } });
        carousel.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(api.scrollNext).toHaveBeenCalledTimes(2);
    });

    it('respects nested controls, canceled events, modifiers, and IME input', async () => {
        const fixture = TestBed.createComponent(CarouselHost);
        await fixture.whenStable();
        const element = fixture.nativeElement as HTMLElement;
        const carousel = element.querySelector<HTMLElement>('ui-carousel');
        if (!carousel) throw new Error('Missing carousel.');
        for (const control of element.querySelectorAll<HTMLElement>(
            'input, textarea, select, [contenteditable], [role="slider"]',
        )) {
            const event = new KeyboardEvent('keydown', {
                key: 'ArrowRight',
                bubbles: true,
                cancelable: true,
            });
            control.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(false);
        }
        for (const options of [{ ctrlKey: true }, { shiftKey: true }, { isComposing: true }]) {
            carousel.dispatchEvent(
                new KeyboardEvent('keydown', {
                    key: 'ArrowRight',
                    bubbles: true,
                    cancelable: true,
                    ...options,
                }),
            );
        }
        const cancelled = new KeyboardEvent('keydown', {
            key: 'ArrowRight',
            bubbles: true,
            cancelable: true,
        });
        cancelled.preventDefault();
        carousel.dispatchEvent(cancelled);
        expect(engine.instances[0]?.scrollNext).not.toHaveBeenCalled();

        const own = new KeyboardEvent('keydown', {
            key: 'ArrowRight',
            bubbles: true,
            cancelable: true,
        });
        carousel.dispatchEvent(own);
        expect(own.defaultPrevented).toBe(true);
        expect(engine.instances[0]?.scrollNext).toHaveBeenCalledOnce();
    });

    it('disposes Embla when Content leaves and recreates it when Content returns', async () => {
        const fixture = TestBed.createComponent(CarouselHost);
        await fixture.whenStable();
        const component = fixture.debugElement.query(By.directive(UiCarouselComponent))
            .componentInstance as UiCarouselComponent;
        const first = engine.instances[0];
        expect(component.snapCount()).toBe(2);
        fixture.componentInstance.visible.set(false);
        await fixture.whenStable();
        expect(first?.destroy).toHaveBeenCalledOnce();
        expect(first?.off).toHaveBeenCalledTimes(4);
        expect(component.getApi()).toBeNull();
        expect(component.canScrollNext()).toBe(false);
        expect(component.snapCount()).toBe(0);

        fixture.componentInstance.visible.set(true);
        await fixture.whenStable();
        expect(engine.create).toHaveBeenCalledTimes(2);
        fixture.destroy();
        expect(first?.destroy).toHaveBeenCalledOnce();
        expect(engine.instances[1]?.destroy).toHaveBeenCalledOnce();
    });

    it('applies orientation to layout, keyboard controls, and Embla even when opts.axis conflicts', async () => {
        const fixture = TestBed.createComponent(CarouselHost);
        fixture.componentInstance.orientation.set('vertical');
        await fixture.whenStable();
        const api = engine.instances[0];
        if (!api) throw new Error('Embla API is unavailable.');
        vi.spyOn(api, 'reInit');
        expect(engine.create.mock.calls[0]?.[1]).toMatchObject({ axis: 'y' });
        expect(
            (fixture.nativeElement as HTMLElement).querySelector(
                '.ui-carousel__container--vertical',
            ),
        ).not.toBeNull();

        fixture.componentInstance.orientation.set('horizontal');
        await fixture.whenStable();
        expect(engine.instances[0]?.reInit).toHaveBeenLastCalledWith(
            expect.objectContaining({ axis: 'x' }),
            [],
        );
    });

    it('supports translated role descriptions and runtime overrides', async () => {
        const carousel = TestBed.createComponent(UiCarouselComponent);
        carousel.componentRef.setInput('ariaRoleDescription', 'Gallery');
        await carousel.whenStable();
        expect((carousel.nativeElement as HTMLElement).getAttribute('aria-roledescription')).toBe(
            'Gallery',
        );
        const item = TestBed.createComponent(UiCarouselItemComponent);
        item.componentRef.setInput('ariaRoleDescription', 'Photo');
        await item.whenStable();
        expect((item.nativeElement as HTMLElement).getAttribute('aria-roledescription')).toBe(
            'Photo',
        );
    });

    it('disables transitions for reduced motion and releases the listener with Content', async () => {
        const preference = new EventTarget();
        const add = vi.spyOn(preference, 'addEventListener');
        const remove = vi.spyOn(preference, 'removeEventListener');
        Object.defineProperty(preference, 'matches', { value: true, configurable: true });
        vi.stubGlobal('matchMedia', vi.fn().mockReturnValue(preference as MediaQueryList));
        const fixture = TestBed.createComponent(CarouselHost);
        await fixture.whenStable();
        const api = engine.instances[0];
        if (!api) throw new Error('Embla API is unavailable.');
        vi.spyOn(api, 'reInit');
        const component = fixture.debugElement.query(By.directive(UiCarouselComponent))
            .componentInstance as UiCarouselComponent;
        expect(engine.create.mock.calls[0]?.[1]).toMatchObject({ duration: 0 });
        component.scrollNext();
        expect(engine.instances[0]?.scrollNext).toHaveBeenCalledWith(true);
        const changed = new Event('change');
        Object.defineProperty(changed, 'matches', { value: false });
        preference.dispatchEvent(changed);
        await fixture.whenStable();
        expect(engine.instances[0]?.reInit).toHaveBeenLastCalledWith(
            expect.objectContaining({ duration: 35 }),
            [],
        );
        component.scrollTo(1);
        expect(engine.instances[0]?.scrollTo).toHaveBeenCalledWith(1, false);
        fixture.componentInstance.visible.set(false);
        await fixture.whenStable();
        expect(add).toHaveBeenCalledOnce();
        expect(remove).toHaveBeenCalledWith('change', add.mock.calls[0]?.[1]);
    });

    it('restores the default duration when reduced motion ends and opts.duration is unset', async () => {
        const preference = new EventTarget();
        Object.defineProperty(preference, 'matches', { value: true, configurable: true });
        vi.stubGlobal('matchMedia', vi.fn().mockReturnValue(preference as MediaQueryList));
        const fixture = TestBed.createComponent(CarouselHost);
        fixture.componentInstance.options.set({});
        await fixture.whenStable();
        const api = engine.instances[0];
        if (!api) throw new Error('Embla API is unavailable.');
        vi.spyOn(api, 'reInit');
        expect(engine.create.mock.calls[0]?.[1]).toMatchObject({ duration: 0 });
        const changed = new Event('change');
        Object.defineProperty(changed, 'matches', { value: false });
        preference.dispatchEvent(changed);
        await fixture.whenStable();
        expect(engine.instances[0]?.reInit).toHaveBeenLastCalledWith(
            expect.objectContaining({ duration: 25 }),
            [],
        );
    });

    it('applies orientation and reduced motion to breakpoint axis and duration', async () => {
        const preference = new EventTarget();
        Object.defineProperty(preference, 'matches', { value: true, configurable: true });
        vi.stubGlobal('matchMedia', vi.fn().mockReturnValue(preference as MediaQueryList));
        const fixture = TestBed.createComponent(CarouselHost);
        fixture.componentInstance.orientation.set('vertical');
        fixture.componentInstance.options.set({
            breakpoints: { '(min-width: 800px)': { axis: 'x', duration: 70 } },
        });
        await fixture.whenStable();
        const api = engine.instances[0];
        if (!api) throw new Error('Embla API is unavailable.');
        vi.spyOn(api, 'reInit');
        expect(engine.create.mock.calls[0]?.[1]).toMatchObject({
            axis: 'y',
            duration: 0,
            breakpoints: { '(min-width: 800px)': { axis: 'y', duration: 0 } },
        });
        const changed = new Event('change');
        Object.defineProperty(changed, 'matches', { value: false });
        preference.dispatchEvent(changed);
        await fixture.whenStable();
        expect(engine.instances[0]?.reInit).toHaveBeenLastCalledWith(
            expect.objectContaining({
                axis: 'y',
                duration: 25,
                breakpoints: { '(min-width: 800px)': { axis: 'y', duration: 70 } },
            }),
            [],
        );
    });

    it('honors orientation and reduced motion in global Embla breakpoints', async () => {
        const query = '(min-width: 900px)';
        const sharedQuery = '(min-width: 1200px)';
        const preference = Object.assign(new EventTarget(), { matches: true });
        vi.stubGlobal('matchMedia', vi.fn().mockReturnValue(preference));
        Object.defineProperty(engine.create, 'globalOptions', {
            configurable: true,
            value: {
                breakpoints: {
                    [query]: { axis: 'x', duration: 70, loop: true },
                    [sharedQuery]: { duration: 45, loop: true },
                },
            },
        });
        try {
            const fixture = TestBed.createComponent(CarouselHost);
            fixture.componentInstance.orientation.set('vertical');
            fixture.componentInstance.options.set({
                breakpoints: { [sharedQuery]: { align: 'end' } },
            });
            await fixture.whenStable();

            expect(engine.create.mock.calls[0]?.[1]).toMatchObject({
                breakpoints: {
                    [query]: { axis: 'y', duration: 0, loop: true },
                    [sharedQuery]: { axis: 'y', duration: 0, loop: true, align: 'end' },
                },
            });

            const api = engine.instances[0];
            if (!api) throw new Error('Embla API is unavailable.');
            const reinit = vi.spyOn(api, 'reInit');
            preference.dispatchEvent(Object.assign(new Event('change'), { matches: false }));
            await fixture.whenStable();
            expect(reinit).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    breakpoints: {
                        [query]: { axis: 'y', duration: 70, loop: true },
                        [sharedQuery]: { axis: 'y', duration: 45, loop: true, align: 'end' },
                    },
                }),
                [],
            );
        } finally {
            Reflect.deleteProperty(engine.create, 'globalOptions');
        }
    });
});

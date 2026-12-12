import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import EmblaCarousel from 'embla-carousel';
import { By } from '@angular/platform-browser';
import { UiCarouselComponent, UiCarouselContentComponent } from '@ui/components/carousel';
import type { UiCarouselApi, UiCarouselOptions, UiCarouselPlugin } from '@ui/components/carousel';

/**
 * Track observed DOM targets to detect observation restarting after Embla is destroyed or replaced.
 */
class CarouselResizeObserver implements ResizeObserver {
    static readonly instances: CarouselResizeObserver[] = [];
    static observeCalls = 0;
    readonly targets = new Set<Element>();

    /**
     * Capture the browser callback while running the real Embla algorithm.
     */
    constructor(private readonly callback: ResizeObserverCallback) {
        CarouselResizeObserver.instances.push(this);
    }

    /**
     * Register a DOM target so the test can detect late calls to observe.
     */
    observe(target: Element): void {
        CarouselResizeObserver.observeCalls += 1;
        this.targets.add(target);
    }

    /**
     * Remove a single target and keep the other subscriptions active.
     */
    unobserve(target: Element): void {
        this.targets.delete(target);
    }

    /**
     * Release all targets during normal engine teardown.
     */
    disconnect(): void {
        this.targets.clear();
    }

    /**
     * Deliver a resize event and let the engine decide whether to call reInit.
     */
    notify(target: Element): void {
        this.callback(
            [
                {
                    target,
                    contentRect: target.getBoundingClientRect(),
                    borderBoxSize: [],
                    contentBoxSize: [],
                    devicePixelContentBoxSize: [],
                },
            ],
            this,
        );
    }
}

/**
 * Embla requires IntersectionObserver, but its geometry is irrelevant to ResizeObserver cleanup.
 */
class CarouselIntersectionObserver {
    /**
     * Accept slide registration without simulating visibility.
     */
    observe(_target: Element): void {}

    /**
     * Let the engine unregister a single slide.
     */
    unobserve(_target: Element): void {}

    /**
     * End visibility tracking without scheduling background work.
     */
    disconnect(): void {}
}

/**
 * Remove either Content or the entire Carousel. Each cycle creates five slides. Independent width
 * and option changes exercise the attached engine.
 */
@Component({
    imports: [UiCarouselComponent, UiCarouselContentComponent],
    template: `
        <ui-carousel
            [opts]="options()"
            [plugins]="plugins()"
            [gap]="gap()"
            [slidesPerView]="slidesPerView()"
        >
            @if (visible()) {
                <ui-carousel-content>
                    <div>a</div>
                    <div>b</div>
                    <div>c</div>
                    <div>d</div>
                    <div>e</div>
                </ui-carousel-content>
            }
        </ui-carousel>
    `,
})
class CarouselResizeHost {
    readonly visible = signal(true);
    readonly options = signal<UiCarouselOptions>({});
    readonly plugins = signal<UiCarouselPlugin[]>([]);
    readonly gap = signal(16);
    readonly slidesPerView = signal<number | undefined>(undefined);
}

/**
 * Return the public API without inspecting private wrapper state.
 */
function carouselApi(fixture: ComponentFixture<CarouselResizeHost>): UiCarouselApi {
    const component = fixture.debugElement
        .query(By.directive(UiCarouselComponent))
        .injector.get(UiCarouselComponent);
    const api = component.getApi();
    if (!api) throw new Error('Carousel did not initialize the Embla API.');
    return api;
}

describe('Carousel deferred resize observation', () => {
    const frames = new Map<number, FrameRequestCallback>();
    const widths = new WeakMap<Element, number>();
    let frameSequence = 0;
    const matchingQueries = new Set<string>();
    const mediaTargets = new Map<string, EventTarget>();
    const globalOptions = EmblaCarousel.globalOptions;

    /**
     * Flush only the pending frame. Leave work scheduled for the next frame in the queue.
     */
    function flushFrame(): void {
        const callbacks = [...frames.values()];
        frames.clear();
        for (const callback of callbacks) callback(16);
    }

    beforeEach(() => {
        frameSequence = 0;
        matchingQueries.clear();
        mediaTargets.clear();
        frames.clear();
        CarouselResizeObserver.instances.length = 0;
        CarouselResizeObserver.observeCalls = 0;
        vi.stubGlobal('ResizeObserver', CarouselResizeObserver);
        vi.stubGlobal('IntersectionObserver', CarouselIntersectionObserver);
        vi.stubGlobal('matchMedia', matchMedia);
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
            const id = ++frameSequence;
            frames.set(id, callback);
            return id;
        });
        vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
            frames.delete(id);
        });
        vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
            this: HTMLElement,
        ): number {
            return widths.get(this) ?? 100;
        });
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(50);
        vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (
            this: HTMLElement,
        ): number {
            const parent = this.parentElement;
            return parent?.className.includes('ui-carousel__container--')
                ? Array.from(parent.children).indexOf(this) * 100
                : 0;
        });
    });

    /**
     * Reuse one event source per query so Embla receives changes until the query is removed.
     *
     * @param media Breakpoint or system motion preference.
     * @returns Subscription object with the current match state.
     */
    function matchMedia(media: string): MediaQueryList {
        const target = mediaTargets.get(media) ?? new EventTarget();
        mediaTargets.set(media, target);
        return Object.assign(target, {
            matches: matchingQueries.has(media),
            media,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
        });
    }

    afterEach(() => {
        TestBed.resetTestingModule();
        EmblaCarousel.globalOptions = globalOptions;
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    /**
     * Clearing the slide count returns sizing to the container styles. A width change should
     * measure the same track once.
     */
    it('returns sizing to CSS when slidesPerView becomes undefined', async () => {
        const fixture = TestBed.createComponent(CarouselResizeHost);
        const slides = fixture.componentInstance.slidesPerView;
        slides.set(3);
        await fixture.whenStable();
        const api = carouselApi(fixture);
        const host = api.rootNode().closest('ui-carousel');
        if (!(host instanceof HTMLElement)) {
            throw new Error('Missing carousel root.');
        }
        const property = '--ui-carousel-slides-per-view';
        const reInit = vi.fn();
        api.on('reInit', reInit);
        expect(host.style.getPropertyValue(property)).toBe('3');

        slides.set(undefined);
        await fixture.whenStable();
        expect(host.style.getPropertyValue(property)).toBe('');
        expect(reInit).toHaveBeenCalledOnce();
        expect(carouselApi(fixture)).toBe(api);
    });

    /**
     * Each opts binding replaces the entire configuration. A removed query must stop affecting the
     * engine even if it still matches.
     */
    it('replaces opts and removes obsolete breakpoints and listeners in one reInit', async () => {
        const query = '(min-width: 500px)';
        matchingQueries.add(query);
        const fixture = TestBed.createComponent(CarouselResizeHost);
        const host = fixture.componentInstance;
        const plugin: UiCarouselPlugin = {
            name: 'consumer',
            options: {},
            init: vi.fn(),
            destroy: vi.fn(),
        };
        host.plugins.set([plugin]);
        host.options.set(
            Object.freeze({
                watchDrag: false,
                breakpoints: Object.freeze({
                    [query]: Object.freeze({ direction: 'rtl', watchResize: false }),
                }),
            }),
        );
        await fixture.whenStable();
        const api = carouselApi(fixture);
        const reInit = vi.fn();
        api.on('reInit', reInit);
        expect(api.rootNode().dir).toBe('rtl');
        expect(api.internalEngine().options.watchDrag).toBe(false);
        expect(CarouselResizeObserver.instances).toHaveLength(0);

        host.options.set({});
        await fixture.whenStable();
        expect(api.rootNode().dir).toBe('ltr');
        expect(api.internalEngine().options.direction).toBe('ltr');
        expect(api.internalEngine().options.watchDrag).toBe(true);
        expect(api.internalEngine().options.breakpoints).not.toHaveProperty(query);
        expect(carouselApi(fixture)).toBe(api);
        expect(reInit).toHaveBeenCalledOnce();
        expect(plugin.init).toHaveBeenCalledTimes(2);
        expect(plugin.destroy).toHaveBeenCalledOnce();
        expect(api.plugins()['consumer']).toBe(plugin);
        flushFrame();
        expect(CarouselResizeObserver.instances).toHaveLength(1);
        expect(CarouselResizeObserver.instances[0]?.targets.size).toBe(6);

        const media = matchMedia(query);
        media.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(reInit).toHaveBeenCalledOnce();

        api.reInit({ watchDrag: false, breakpoints: { [query]: { direction: 'rtl' } } });
        await fixture.whenStable();
        api.reInit({ dragThreshold: 14 });
        await fixture.whenStable();
        expect(api.rootNode().dir).toBe('rtl');
        expect(api.internalEngine().options.watchDrag).toBe(false);
        expect(api.internalEngine().options.dragThreshold).toBe(14);
        expect(reInit).toHaveBeenCalledTimes(3);
        media.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(reInit).toHaveBeenCalledTimes(4);
    });

    /**
     * Geometry changes leave opts intact. External overrides and the active position persist until
     * configuration changes.
     */
    it('preserves external reInit options when only gap changes', async () => {
        const fixture = TestBed.createComponent(CarouselResizeHost);
        const host = fixture.componentInstance;
        host.options.set({ startIndex: 1, containScroll: false });
        await fixture.whenStable();
        const api = carouselApi(fixture);
        api.scrollTo(3, true);
        await fixture.whenStable();
        api.reInit({ watchDrag: false, watchResize: false });
        await fixture.whenStable();
        const reInit = vi.fn();
        api.on('reInit', reInit);

        host.gap.set(24);
        await fixture.whenStable();
        expect(api.internalEngine().options.watchDrag).toBe(false);
        expect(api.selectedScrollSnap()).toBe(3);
        expect(reInit).toHaveBeenCalledOnce();

        host.options.set({ containScroll: false });
        await fixture.whenStable();
        expect(api.internalEngine().options.watchDrag).toBe(true);
        expect(api.selectedScrollSnap()).toBe(3);
        expect(reInit).toHaveBeenCalledTimes(2);
    });

    /**
     * Restore global defaults for omitted fields in a retained query without carrying over previous
     * local settings.
     */
    it('restores globalOptions when new opts reuse a media query', async () => {
        const query = '(min-width: 720px)';
        matchingQueries.add(query);
        EmblaCarousel.globalOptions = {
            dragThreshold: 16,
            breakpoints: { [query]: { direction: 'ltr', watchFocus: false, watchResize: false } },
        };
        const fixture = TestBed.createComponent(CarouselResizeHost);
        const options = fixture.componentInstance.options;
        options.set({
            dragThreshold: 4,
            breakpoints: { [query]: { direction: 'rtl', watchFocus: true, watchResize: true } },
        });
        await fixture.whenStable();
        const api = carouselApi(fixture);
        expect(api.rootNode().dir).toBe('rtl');
        expect(api.internalEngine().options.watchFocus).toBe(true);
        expect(api.internalEngine().options.dragThreshold).toBe(4);
        const observer = CarouselResizeObserver.instances.at(-1);
        flushFrame();
        expect(observer?.targets.size).toBe(6);

        options.set({ breakpoints: { [query]: { dragFree: true } } });
        await fixture.whenStable();
        flushFrame();
        expect(api.rootNode().dir).toBe('ltr');
        expect(api.internalEngine().options.dragFree).toBe(true);
        expect(api.internalEngine().options.watchFocus).toBe(false);
        expect(api.internalEngine().options.dragThreshold).toBe(16);
        expect(observer?.targets.size).toBe(0);
        expect(CarouselResizeObserver.instances).toHaveLength(1);
    });

    it('syncs viewport direction with the active breakpoint and subsequent public reInit', async () => {
        const query = '(min-width: 800px)';
        matchingQueries.add(query);
        const fixture = TestBed.createComponent(CarouselResizeHost);
        fixture.componentInstance.options.set({
            direction: 'ltr',
            breakpoints: { [query]: { direction: 'rtl' } },
        });
        await fixture.whenStable();
        const api = carouselApi(fixture);
        expect(api.internalEngine().options.direction).toBe('rtl');
        expect(api.rootNode().dir).toBe('rtl');

        matchingQueries.delete(query);
        api.reInit();
        await fixture.whenStable();
        expect(api.rootNode().dir).toBe('ltr');

        api.reInit({ direction: 'rtl' });
        await fixture.whenStable();
        expect(api.rootNode().dir).toBe('rtl');
    });

    it('releases ResizeObserver targets when destroyed before the first frame', async () => {
        const fixture = TestBed.createComponent(CarouselResizeHost);
        await fixture.whenStable();
        expect(CarouselResizeObserver.instances).toHaveLength(1);
        fixture.destroy();
        flushFrame();
        expect(CarouselResizeObserver.observeCalls).toBe(0);
        expect(
            CarouselResizeObserver.instances.flatMap((observer) => [...observer.targets]),
        ).toHaveLength(0);
    });

    it('releases the previous engine observer on direct api.reInit before the first frame', async () => {
        const fixture = TestBed.createComponent(CarouselResizeHost);
        await fixture.whenStable();
        const api = carouselApi(fixture);
        const previous = CarouselResizeObserver.instances[0];
        api.reInit();
        await fixture.whenStable();
        flushFrame();
        expect(previous?.targets.size).toBe(0);
        expect(CarouselResizeObserver.instances.at(-1)?.targets.size).toBe(6);
        fixture.destroy();
        flushFrame();
        expect(
            CarouselResizeObserver.instances.flatMap((observer) => [...observer.targets]),
        ).toHaveLength(0);
    });

    it('does not resume observing stale nodes after recreating Content', async () => {
        const fixture = TestBed.createComponent(CarouselResizeHost);
        await fixture.whenStable();
        const first = CarouselResizeObserver.instances[0];
        fixture.componentInstance.visible.set(false);
        await fixture.whenStable();
        fixture.componentInstance.visible.set(true);
        await fixture.whenStable();
        flushFrame();
        expect(first?.targets.size).toBe(0);
        expect(CarouselResizeObserver.instances.at(-1)?.targets.size).toBe(6);
        fixture.destroy();
        flushFrame();
        expect(
            CarouselResizeObserver.instances.flatMap((observer) => [...observer.targets]),
        ).toHaveLength(0);
    });

    it('preserves watchResize, its veto, and default resize and reInit behavior', async () => {
        const fixture = TestBed.createComponent(CarouselResizeHost);
        const watch = vi.fn(() => false);
        fixture.componentInstance.options.set({ watchResize: watch });
        await fixture.whenStable();
        const api = carouselApi(fixture);
        const resize = vi.fn();
        api.on('resize', resize);
        flushFrame();
        const observer = CarouselResizeObserver.instances.at(-1);
        const slide = api.slideNodes()[0];
        if (!observer || !slide) throw new Error('Missing slide observer.');
        widths.set(slide, 120);
        observer.notify(slide);
        await fixture.whenStable();
        expect(watch).toHaveBeenCalledWith(
            api,
            expect.arrayContaining([expect.objectContaining({ target: slide })]),
        );
        expect(resize).not.toHaveBeenCalled();
        watch.mockReturnValue(true);
        observer.notify(slide);
        await fixture.whenStable();
        expect(resize).toHaveBeenCalledOnce();
        expect(CarouselResizeObserver.instances).toHaveLength(2);
        fixture.destroy();
        flushFrame();
        expect(CarouselResizeObserver.instances.flatMap((item) => [...item.targets])).toHaveLength(
            0,
        );
    });

    it('skips observation with watchResize=false across external reInit and active=false', async () => {
        const fixture = TestBed.createComponent(CarouselResizeHost);
        fixture.componentInstance.options.set({ active: false, watchResize: false });
        await fixture.whenStable();
        const api = carouselApi(fixture);
        expect(CarouselResizeObserver.instances).toHaveLength(0);
        api.reInit({ active: true });
        await fixture.whenStable();
        expect(CarouselResizeObserver.instances).toHaveLength(0);
        api.reInit({ watchResize: true });
        await fixture.whenStable();
        expect(CarouselResizeObserver.instances).toHaveLength(1);
        flushFrame();
        expect(CarouselResizeObserver.instances[0]?.targets.size).toBe(6);
        fixture.destroy();
        flushFrame();
        expect(CarouselResizeObserver.instances[0]?.targets.size).toBe(0);
    });

    it('applies globalOptions, the matching breakpoint, and the updated callback', async () => {
        const globalWatch = vi.fn(() => false);
        const breakpointWatch = vi.fn(() => false);
        const query = '(min-width: 800px)';
        EmblaCarousel.globalOptions = {
            watchResize: globalWatch,
            breakpoints: { [query]: { watchResize: false } },
        };
        matchingQueries.add(query);
        const fixture = TestBed.createComponent(CarouselResizeHost);
        await fixture.whenStable();
        expect(CarouselResizeObserver.instances).toHaveLength(0);
        fixture.componentInstance.options.set({
            breakpoints: { [query]: { watchResize: breakpointWatch } },
        });
        await fixture.whenStable();
        const api = carouselApi(fixture);
        const slide = api.slideNodes()[0];
        const observer = CarouselResizeObserver.instances.at(-1);
        if (!slide || !observer) throw new Error('Missing breakpoint resize observer.');
        widths.set(slide, 130);
        observer.notify(slide);
        await fixture.whenStable();
        expect(breakpointWatch).toHaveBeenCalledOnce();
        expect(globalWatch).not.toHaveBeenCalled();
        fixture.destroy();
        flushFrame();
        expect(observer.targets.size).toBe(0);
    });

    it('keeps the active slide when spacing changes', async () => {
        const fixture = TestBed.createComponent(CarouselResizeHost);
        const host = fixture.componentInstance;
        host.options.set({ startIndex: 1, containScroll: false });
        await fixture.whenStable();
        const api = carouselApi(fixture);
        expect(api.selectedScrollSnap()).toBe(1);
        api.scrollTo(3, true);
        await fixture.whenStable();
        expect(api.selectedScrollSnap()).toBe(3);

        host.gap.set(24);
        await fixture.whenStable();
        expect(carouselApi(fixture)).toBe(api);
        expect(api.selectedScrollSnap()).toBe(3);
        host.options.set({ startIndex: 1, containScroll: false, duration: 15 });
        await fixture.whenStable();
        expect(api.selectedScrollSnap()).toBe(3);
        host.options.set({ startIndex: 2, containScroll: false });
        await fixture.whenStable();
        expect(api.selectedScrollSnap()).toBe(2);
        host.visible.set(false);
        await fixture.whenStable();
        host.visible.set(true);
        await fixture.whenStable();
        expect(carouselApi(fixture).selectedScrollSnap()).toBe(2);
    });

    it('preserves custom plugins and the current slide on direct reInit', async () => {
        const plugin: UiCarouselPlugin = {
            name: 'consumer',
            options: {},
            init: vi.fn(),
            destroy: vi.fn(),
        };
        const fixture = TestBed.createComponent(CarouselResizeHost);
        fixture.componentInstance.options.set({ startIndex: 2, containScroll: false });
        fixture.componentInstance.plugins.set([plugin]);
        await fixture.whenStable();
        const api = carouselApi(fixture);
        expect(api.plugins()['consumer']).toBe(plugin);
        expect(api.selectedScrollSnap()).toBe(2);
        api.scrollTo(3, true);
        await fixture.whenStable();
        api.reInit();
        await fixture.whenStable();
        expect(api.selectedScrollSnap()).toBe(3);
        api.reInit({ watchResize: false }, []);
        await fixture.whenStable();
        expect(plugin.destroy).toHaveBeenCalled();
        expect(api.plugins()['consumer']).toBeUndefined();
        expect(
            CarouselResizeObserver.instances.flatMap((observer) => [...observer.targets]),
        ).toHaveLength(0);
        api.reInit({ watchResize: true }, [plugin]);
        await fixture.whenStable();
        expect(api.plugins()['consumer']).toBe(plugin);
        flushFrame();
        expect(CarouselResizeObserver.instances.at(-1)?.targets.size).toBe(6);
        fixture.destroy();
        flushFrame();
        expect(
            CarouselResizeObserver.instances.flatMap((observer) => [...observer.targets]),
        ).toHaveLength(0);
    });

    it('lets a callback run reInit without a second resize from the previous observer', async () => {
        const watch = vi.fn((api: UiCarouselApi): boolean => {
            api.reInit({ watchResize: false });
            return true;
        });
        const fixture = TestBed.createComponent(CarouselResizeHost);
        fixture.componentInstance.options.set({ watchResize: watch });
        await fixture.whenStable();
        const api = carouselApi(fixture);
        const resize = vi.fn();
        api.on('resize', resize);
        const slide = api.slideNodes()[0];
        const observer = CarouselResizeObserver.instances[0];
        if (!slide || !observer) throw new Error('Missing observer callback.');
        widths.set(slide, 150);
        observer.notify(slide);
        await fixture.whenStable();
        expect(watch).toHaveBeenCalledOnce();
        expect(resize).not.toHaveBeenCalled();
        expect(observer.targets.size).toBe(0);
        fixture.destroy();
        flushFrame();
        expect(CarouselResizeObserver.instances.flatMap((item) => [...item.targets])).toHaveLength(
            0,
        );
    });

    it('keeps observer ownership when a custom plugin calls reInit during init', async () => {
        let initialized = false;
        const plugin: UiCarouselPlugin = {
            name: 'reentrant-consumer',
            options: {},
            init: (api): void => {
                if (initialized) return;
                initialized = true;
                api.reInit({ watchResize: true });
            },
            destroy: () => {},
        };
        const fixture = TestBed.createComponent(CarouselResizeHost);
        fixture.componentInstance.options.set({ watchResize: false });
        fixture.componentInstance.plugins.set([plugin]);
        await fixture.whenStable();
        flushFrame();
        expect(CarouselResizeObserver.instances).toHaveLength(1);
        expect(CarouselResizeObserver.instances[0]?.targets.size).toBe(6);
        fixture.destroy();
        flushFrame();
        expect(
            CarouselResizeObserver.instances.flatMap((observer) => [...observer.targets]),
        ).toHaveLength(0);
    });

    it('honors the 0.5 px resize threshold and emits reInit before resize', async () => {
        const fixture = TestBed.createComponent(CarouselResizeHost);
        await fixture.whenStable();
        const api = carouselApi(fixture);
        const events: string[] = [];
        api.on('reInit', () => {
            events.push('reInit');
        });
        api.on('resize', () => {
            events.push('resize');
        });
        flushFrame();
        const observer = CarouselResizeObserver.instances[0];
        const slide = api.slideNodes()[0];
        if (!observer || !slide) throw new Error('Missing resize observer for the threshold check.');
        widths.set(slide, 100.4);
        observer.notify(slide);
        await fixture.whenStable();
        expect(events).toEqual([]);
        widths.set(slide, 100.5);
        observer.notify(slide);
        await fixture.whenStable();
        expect(events).toEqual(['reInit', 'resize']);
        fixture.destroy();
        flushFrame();
        expect(CarouselResizeObserver.instances.flatMap((item) => [...item.targets])).toHaveLength(
            0,
        );
    });

    it('chooses an unused internal plugin name on startup and external reInit', async () => {
        const initial: UiCarouselPlugin = {
            name: 'uiCarouselResizeObserver',
            options: {},
            init: vi.fn(),
            destroy: vi.fn(),
        };
        const replacement: UiCarouselPlugin = {
            name: 'uiCarouselResizeObserver-1',
            options: {},
            init: vi.fn(),
            destroy: vi.fn(),
        };
        const fixture = TestBed.createComponent(CarouselResizeHost);
        fixture.componentInstance.plugins.set([initial]);
        await fixture.whenStable();
        const api = carouselApi(fixture);
        expect(api.plugins()[initial.name]).toBe(initial);
        expect(Object.keys(api.plugins())).toHaveLength(2);
        api.reInit(undefined, [replacement]);
        await fixture.whenStable();
        expect(api.plugins()[replacement.name]).toBe(replacement);
        expect(Object.keys(api.plugins())).toHaveLength(2);
        fixture.destroy();
        flushFrame();
        expect(
            CarouselResizeObserver.instances.flatMap((observer) => [...observer.targets]),
        ).toHaveLength(0);
    });
});

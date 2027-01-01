import { preventUiDefault } from '../../utils/activation';
import { uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    computed,
    afterRenderEffect,
    numberAttribute,
    inject,
    input,
    output,
    signal,
} from '@angular/core';
import type { InputSignal, OnDestroy, Signal } from '@angular/core';
import EmblaCarousel from 'embla-carousel';
import type { EmblaCarouselType, EmblaOptionsType, EmblaPluginType } from 'embla-carousel';

import { cn, ownsContainerNavigation } from '../../utils';
import {
    CarouselInputOptions,
    createCarouselWithOwnedResize,
    mergeCarouselOptions,
} from './carousel-resize-observer';
import type {
    UiCarouselApi,
    UiCarouselOptions,
    UiCarouselOrientation,
    UiCarouselPlugin,
} from './carousel.types';

/** Embla 8's default duration. Explicit and global settings take precedence. */
const DEFAULT_CAROUSEL_DURATION = 25;

/**
 * Distinguishes a removed binding from invalid numeric input. `numberAttribute` converts
 * `undefined` to `NaN`, which would force the fallback of one slide and override CSS.
 *
 * @param value A number, a string attribute, or an omitted value.
 * @returns A number to normalize, or `undefined` to defer to container styles.
 */
function slidesPerViewAttribute(value: unknown): number | undefined {
    return value === undefined ? undefined : numberAttribute(value);
}

/**
 * Controls scrolling, orientation, full-slide sizing, and navigation. Embla inherits the page's
 * `dir` unless explicitly configured. Browser observers live only while a viewport is registered.
 * Server rendering includes slide content, controls, and dimensions without creating the engine.
 */
@Component({
    selector: 'ui-carousel',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                display: block;
                min-width: 0;
                box-sizing: border-box;
            }

            /*
             * Without buttons the track fills the available space. Each button needs room for its
             * diameter and the gap before the slide edge.
             */
            :host([data-orientation='horizontal']):has(> ui-carousel-previous, > ui-carousel-next) {
                padding-inline: var(--ui-carousel-controls-space, 2.75rem);
            }

            :host([data-orientation='vertical']):has(> ui-carousel-previous, > ui-carousel-next) {
                padding-block: var(--ui-carousel-controls-space, 2.75rem);
            }

            @layer base {
                :host {
                    --ui-carousel-slides-per-view: 1;
                }
            }
        `,
    ],
    host: {
        'data-slot': 'carousel',
        role: 'region',
        '[attr.aria-roledescription]': 'localizedAriaRoleDescription()',
        tabindex: '0',
        '[attr.data-orientation]': 'orientation()',
        '[class]': 'hostClass()',
        '[style.--ui-carousel-slides-per-view]': 'visibleCount()',
        '[style.--ui-carousel-gap]': 'slideGap() + "px"',
        '[style.--ui-carousel-preview-space]': 'previewSpace() + "px"',
        '(keydown)': 'onKeydown($event)',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCarouselComponent implements OnDestroy {
    /**
     * Carousel orientation.
     */
    readonly orientation = input<UiCarouselOrientation>('horizontal');

    /**
     * Number of full slides. Defaults to `--ui-carousel-slides-per-view`, which can vary by
     * `@container` query.
     */
    readonly slidesPerView = input<number | undefined, unknown>(undefined, {
        transform: slidesPerViewAttribute,
    });

    /** Gap between adjacent slides in pixels, excluding outer margins. */
    readonly gap = input(16, { transform: numberAttribute });

    /** Width of the next slide to preview beyond the last full slide, in pixels. */
    readonly peek = input(0, { transform: numberAttribute });

    protected readonly visibleCount = computed(() => {
        const count = this.slidesPerView();
        if (count === undefined) return null;
        return Number.isFinite(count) ? Math.max(1, Math.floor(count)) : 1;
    });
    protected readonly slideGap = computed(() => {
        const gap = this.gap();
        return Number.isFinite(gap) ? Math.max(0, gap) : 16;
    });
    protected readonly previewSpace = computed(() => {
        const peek = this.peek();
        return Number.isFinite(peek) && peek > 0 ? peek + this.slideGap() : 0;
    });

    /** Localized role description for screen readers. Callers can supply a custom translation. */
    readonly ariaRoleDescription = input(
        $localize`:@@components.carousel.carousel.text.001:Карусель`,
    );
    protected readonly localizedAriaRoleDescription = uiLabel(this.ariaRoleDescription, 'components.carousel.carousel.text.001', 'Carousel');

    /**
     * Embla configuration options.
     */
    readonly opts = input<UiCarouselOptions>({});

    /**
     * Embla plugins.
     */
    readonly plugins: InputSignal<UiCarouselPlugin[]> = input<UiCarouselPlugin[]>([]);

    /**
     * Emits the initialized Embla API. Example: `(initApi)="setCarouselApi($event)"`.
     */
    readonly initApi = output<UiCarouselApi>();

    /**
     * Viewport registered by the child `ui-carousel-content` for Embla initialization.
     */
    private readonly viewportElement = signal<HTMLElement | null>(null);

    /**
     * Whether the carousel can scroll backward.
     */
    private readonly canPrevState = signal(false);

    /**
     * Whether the carousel can scroll forward.
     */
    private readonly canNextState = signal(false);

    /**
     * Index of the active snap point.
     */
    private readonly selectedIndexState = signal(0);

    /**
     * Number of snap points.
     */
    private readonly snapCountState = signal(0);

    /**
     * Current Embla instance.
     */
    private emblaApi: EmblaCarouselType | null = null;

    /**
     * Viewport bound to Embla. Reuse the existing instance while this element stays the same.
     */
    private currentViewport: HTMLElement | null = null;

    private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef);
    private readonly inheritedDirection = signal<'ltr' | 'rtl'>('ltr');
    private readonly engineDirection = signal<'ltr' | 'rtl' | null>(null);
    private directionObserver: MutationObserver | null = null;

    /** Active breakpoint direction. Navigation buttons also reflect external `reInit` calls. */
    readonly direction: Signal<'ltr' | 'rtl'> = computed(
        () => this.engineDirection() ?? this.opts().direction ?? this.inheritedDirection(),
    );
    private readonly reducedMotion = signal(false);
    private motionPreference: MediaQueryList | null = null;

    /** Apply system motion changes to carousels that are already open. */
    private readonly onMotionPreferenceChange = (event: MediaQueryListEvent): void => {
        this.reducedMotion.set(event.matches);
    };

    /**
     * Static class from the host element.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Shared state synchronization handler. Keep a stable reference to unsubscribe from Embla
     * events.
     */
    private readonly handleEmblaStateSync = (api: EmblaCarouselType): void => {
        this.syncState(api);
    };

    /**
     * Merged host classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn('relative', this.className());
    });

    /**
     * Applies current settings to the registered viewport. Resolves the axis and motion preference
     * against global Embla media queries. Applies the starting index only on creation or when
     * explicitly changed.
     */
    public constructor() {
        let previousStartIndex: number | undefined;
        let previousInput: EmblaOptionsType | undefined;
        // Embla measures slides synchronously. Wait for Angular to write the orientation, gap, and
        // sizes, even if only the gap changed.
        afterRenderEffect(() => {
            const viewport = this.viewportElement();

            if (!viewport) {
                this.destroyEmbla();
                return;
            }

            const suppliedOptions = this.opts();
            const axis = this.orientation() === 'horizontal' ? 'x' : 'y';
            const effectiveOptions = mergeCarouselOptions(
                EmblaCarousel.globalOptions ?? {},
                suppliedOptions,
            );
            const direction = effectiveOptions.direction ?? this.inheritedDirection();
            this.visibleCount();
            this.slideGap();
            this.previewSpace();
            const normalDuration = effectiveOptions.duration ?? DEFAULT_CAROUSEL_DURATION;
            const reducedMotion = this.reducedMotion();
            const options: EmblaOptionsType = {
                ...effectiveOptions,
                direction,
                align: effectiveOptions.align ?? 'start',
                // Keep CSS, keyboard navigation, and Embla on the same axis. Otherwise `opts.axis`
                // could change the scroll direction alone.
                axis,
                // `reInit` merges options. Omitting `duration: 0` would leave motion disabled after
                // reduced motion ends. Pass an explicit duration on both transitions.
                duration: reducedMotion ? 0 : normalDuration,
                // Embla applies breakpoints last. Override their axis and duration too, so media
                // queries cannot undo the component's orientation or system motion preference.
                breakpoints: Object.fromEntries(
                    Object.entries(effectiveOptions.breakpoints ?? {}).map(
                        ([query, breakpoint]) => [
                            query,
                            {
                                ...breakpoint,
                                axis,
                                duration: reducedMotion
                                    ? 0
                                    : (breakpoint.duration ?? normalDuration),
                            },
                        ],
                    ),
                ),
            };

            const plugins = this.plugins();
            const inputChanged = suppliedOptions !== previousInput;
            const startIndexChanged = options.startIndex !== previousStartIndex;
            previousInput = suppliedOptions;
            previousStartIndex = options.startIndex;

            if (!this.emblaApi || this.currentViewport !== viewport) {
                this.initializeEmbla(viewport, options, plugins);
                return;
            }

            // Without `startIndex`, Embla keeps the selected slide. Change only the local copy to
            // preserve the caller's `opts`.
            if (!startIndexChanged) {
                delete options.startIndex;
            }
            // Reset all options only when `opts` changes. Geometry updates preserve overrides made
            // through the public API.
            this.emblaApi.reInit(
                inputChanged ? new CarouselInputOptions(options) : options,
                plugins,
            );
            this.syncState(this.emblaApi);
        });
    }

    /**
     * Disconnects DOM and system preference observers before destroying Embla.
     */
    public ngOnDestroy(): void {
        this.disconnectViewportObservers();
        this.destroyEmbla();
    }

    /**
     * Handles arrow keys according to slide position. Horizontal arrows follow Embla's effective
     * direction, including `globalOptions` and breakpoints. Vertical carousels always use `ArrowUp`
     * for previous and `ArrowDown` for next, even in RTL. Replay uses the same direction and
     * snap logic after the engine has measured the slides.
     *
     * @param event Keyboard event from the carousel.
     */
    protected onKeydown(event: KeyboardEvent): void {
        if (!ownsContainerNavigation(event, this.hostElement.nativeElement)) {
            return;
        }
        if (this.orientation() === 'horizontal') {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
                return;
            }
            preventUiDefault(event);
            const rtl = this.emblaApi?.internalEngine().options.direction === 'rtl';
            const forward = (event.key === 'ArrowRight') !== rtl;
            if (forward) {
                this.scrollNext();
            } else {
                this.scrollPrev();
            }

            return;
        }

        if (event.key === 'ArrowUp') {
            preventUiDefault(event);
            this.scrollPrev();
        }

        if (event.key === 'ArrowDown') {
            preventUiDefault(event);
            this.scrollNext();
        }
    }

    /**
     * Registers the viewport supplied by `UiCarouselContentComponent`.
     *
     * @param element Embla viewport element.
     */
    public registerViewport(element: HTMLElement): void {
        if (this.viewportElement() === element) {
            return;
        }

        this.disconnectViewportObservers();
        this.observeDirection(element);
        this.motionPreference =
            element.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)') ??
            null;
        this.reducedMotion.set(this.motionPreference?.matches ?? false);
        this.motionPreference?.addEventListener('change', this.onMotionPreferenceChange);
        this.viewportElement.set(element);
    }

    /**
     * An `@if` block may remove the content before the root. Release Embla immediately, but never
     * let stale content unregister its replacement.
     */
    public unregisterViewport(element: HTMLElement): void {
        if (this.viewportElement() !== element) {
            return;
        }
        this.viewportElement.set(null);
        this.disconnectViewportObservers();
        this.destroyEmbla();
    }

    /**
     * Checks the carousel orientation.
     *
     * @return Whether slides scroll vertically.
     */
    public isVertical(): boolean {
        return this.orientation() === 'vertical';
    }

    /**
     * Exposes the underlying carousel engine.
     *
     * @return The Embla API, or `null` before initialization.
     */
    public getApi(): EmblaCarouselType | null {
        return this.emblaApi;
    }

    /**
     * Checks backward navigation.
     *
     * @return Whether a previous snap point is available.
     */
    public canScrollPrev(): boolean {
        return this.canPrevState();
    }

    /**
     * Checks forward navigation.
     *
     * @return Whether a next snap point is available.
     */
    public canScrollNext(): boolean {
        return this.canNextState();
    }

    /**
     * Reads the active snap point.
     *
     * @return Its current index.
     */
    public selectedIndex(): number {
        return this.selectedIndexState();
    }

    /**
     * Counts the available scroll positions.
     *
     * @return The total number of snap points.
     */
    public snapCount(): number {
        return this.snapCountState();
    }

    /**
     * Scrolls to the previous snap point.
     */
    public scrollPrev(): void {
        this.emblaApi?.scrollPrev(this.reducedMotion());
    }

    /**
     * Scrolls to the next snap point.
     */
    public scrollNext(): void {
        this.emblaApi?.scrollNext(this.reducedMotion());
    }

    /**
     * Scrolls to a specific snap point.
     *
     * @param index Target slide index.
     */
    public scrollTo(index: number): void {
        this.emblaApi?.scrollTo(index, this.reducedMotion());
    }

    /**
     * Observes `dir` only on the host and its ancestors. Slide mutations and Embla's own viewport
     * direction changes must not trigger `reInit`.
     *
     * @param viewport Browser scroll area after the initial render.
     */
    private observeDirection(viewport: HTMLElement): void {
        const host = this.hostElement.nativeElement;
        const view = viewport.ownerDocument.defaultView;
        const refresh = (): void => {
            const direction =
                view?.getComputedStyle(host).direction ||
                host.closest('[dir]')?.getAttribute('dir');
            this.inheritedDirection.set(direction === 'rtl' ? 'rtl' : 'ltr');
        };
        refresh();
        if (!view?.MutationObserver) return;
        this.directionObserver = new view.MutationObserver(refresh);
        for (let ancestor: HTMLElement | null = host; ancestor; ancestor = ancestor.parentElement) {
            this.directionObserver.observe(ancestor, {
                attributes: true,
                attributeFilter: ['dir'],
            });
        }
    }

    /**
     * Disconnects observers even when `@if` removes only the content.
     */
    private disconnectViewportObservers(): void {
        this.directionObserver?.disconnect();
        this.directionObserver = null;
        this.motionPreference?.removeEventListener('change', this.onMotionPreferenceChange);
        this.motionPreference = null;
    }

    /**
     * Creates Embla with its own resize observer and subscriptions. Removing the content releases
     * the observer and engine together and cancels any pending frame.
     *
     * @param viewport Carousel viewport.
     * @param options Resolved Embla settings.
     * @param plugins Plugins for this instance.
     */
    private initializeEmbla(
        viewport: HTMLElement,
        options: EmblaOptionsType,
        plugins: EmblaPluginType[],
    ): void {
        this.destroyEmbla();

        const api = createCarouselWithOwnedResize(viewport, options, plugins);

        this.emblaApi = api;
        this.currentViewport = viewport;

        api.on('select', this.handleEmblaStateSync);
        api.on('reInit', this.handleEmblaStateSync);
        api.on('slidesChanged', this.handleEmblaStateSync);
        api.on('settle', this.handleEmblaStateSync);

        this.syncState(api);
        this.initApi.emit(api);
    }

    /**
     * Synchronizes Angular signals with Embla state.
     *
     * @param api Active Embla API.
     */
    private syncState(api: EmblaCarouselType): void {
        this.engineDirection.set(api.internalEngine().options.direction);
        this.canPrevState.set(api.canScrollPrev());
        this.canNextState.set(api.canScrollNext());
        this.selectedIndexState.set(api.selectedScrollSnap());
        this.snapCountState.set(api.scrollSnapList().length);
    }

    /**
     * Destroys Embla and releases subscriptions to prevent leaks on teardown, reinitialization, or
     * viewport replacement.
     */
    private destroyEmbla(): void {
        if (!this.emblaApi) {
            return;
        }

        this.emblaApi.off('select', this.handleEmblaStateSync);
        this.emblaApi.off('reInit', this.handleEmblaStateSync);
        this.emblaApi.off('slidesChanged', this.handleEmblaStateSync);
        this.emblaApi.off('settle', this.handleEmblaStateSync);
        this.emblaApi.destroy();

        this.emblaApi = null;
        this.currentViewport = null;
        this.engineDirection.set(null);

        this.canPrevState.set(false);
        this.canNextState.set(false);
        this.selectedIndexState.set(0);
        this.snapCountState.set(0);
    }
}

import EmblaCarousel from 'embla-carousel';
import type { EmblaCarouselType, EmblaOptionsType, EmblaPluginType } from 'embla-carousel';

/**
 * Angular supplies a complete configuration, whereas `api.reInit` accepts a patch. Restore omitted
 * fields to the Embla 8.6 defaults after the component applies global options, direction, axis, and
 * motion preferences. Leave out `startIndex` to keep the user's selected slide.
 */
export class CarouselInputOptions implements EmblaOptionsType {
    readonly active = true;
    readonly container = null;
    readonly slides = null;
    readonly containScroll = 'trimSnaps';
    readonly slidesToScroll = 1;
    readonly dragFree = false;
    readonly dragThreshold = 10;
    readonly inViewThreshold = 0;
    readonly loop = false;
    readonly skipSnaps = false;
    readonly watchDrag = true;
    readonly watchSlides = true;
    readonly watchFocus = true;

    /**
     * Copies the caller's options without mutating them.
     *
     * @param options Merged options for the current render.
     */
    constructor(options: EmblaOptionsType) {
        Object.assign(this, options);
    }
}

/**
 * Merges Embla options in media query order. Each breakpoint inherits the global fields unless a
 * local value overrides them.
 *
 * @param previous Base configuration or settings from the previous engine.
 * @param patch Overrides from Angular inputs or a public `reInit` call.
 * @returns A fresh snapshot that leaves both inputs untouched.
 */
export function mergeCarouselOptions(
    previous: EmblaOptionsType,
    patch: EmblaOptionsType,
): EmblaOptionsType {
    const breakpoints = { ...previous.breakpoints };
    for (const [query, options] of Object.entries(patch.breakpoints ?? {})) {
        breakpoints[query] = { ...breakpoints[query], ...options };
    }
    return { ...previous, ...patch, breakpoints };
}

/**
 * Manages resize observation for one Embla API across engine replacements. Embla 8 defers `observe`
 * to a frame that can run after destruction. Disable built-in `watchResize` at every breakpoint,
 * schedule a cancelable frame, and release the observer with the plugin. Track the original policy
 * separately, including `globalOptions` and external `reInit` calls.
 */
class CarouselResizeOwner {
    private rawOptions: EmblaOptionsType;
    private api: EmblaCarouselType | null = null;
    private observer: ResizeObserver | null = null;
    private observeFrame: number | null = null;
    private frameView: Window | null = null;
    private destroyed = false;
    private nativeReInit: EmblaCarouselType['reInit'] | null = null;
    readonly plugin: EmblaPluginType;

    /**
     * Creates the first internal plugin so it can wrap `reInit` before user plugins initialize.
     * Their instances and relative order stay intact.
     */
    constructor(
        private readonly viewport: HTMLElement,
        options: EmblaOptionsType,
    ) {
        this.rawOptions = mergeCarouselOptions(EmblaCarousel.globalOptions ?? {}, options);
        this.plugin = {
            name: 'uiCarouselResizeObserver',
            options: {},
            init: (api): void => {
                this.installApi(api);
                this.connect(api);
            },
            destroy: (): void => this.disconnect(),
        };
    }

    /**
     * Returns the initial options with only the built-in observer disabled.
     */
    initialOptions(): EmblaOptionsType {
        return this.vendorOptions(this.rawOptions);
    }

    /**
     * Prepends the observer plugin once, even when callers pass back `api.plugins()`. Pick an
     * unused name for each list so a user plugin cannot mask the observer.
     */
    plugins(plugins: EmblaPluginType[]): EmblaPluginType[] {
        const consumers = plugins.filter((plugin) => plugin !== this.plugin);
        const names = new Set(consumers.map((plugin) => plugin.name));
        const baseName = 'uiCarouselResizeObserver';
        let name = baseName;
        let suffix = 0;
        while (names.has(name)) name = `${baseName}-${++suffix}`;
        this.plugin.name = name;
        return [this.plugin, ...consumers];
    }

    /**
     * Installs one public `reInit` wrapper for the lifetime of the API. Installation after the
     * factory also covers `active: false`, where Embla skips plugin initialization. A destroyed API
     * cannot allocate new resources.
     */
    installApi(api: EmblaCarouselType): void {
        if (this.api === api) return;
        this.api = api;
        this.nativeReInit = api.reInit;
        api.reInit = (options, plugins): void => {
            if (this.destroyed) return;
            this.rawOptions =
                options instanceof CarouselInputOptions
                    ? options
                    : mergeCarouselOptions(this.rawOptions, options ?? {});
            this.nativeReInit?.(
                this.vendorOptions(options ?? {}),
                plugins === undefined ? undefined : this.plugins(plugins),
            );
        };
        // Media query changes call Embla's internal `reActivate`, bypassing public `reInit`.
        // Measure again only if the starting edge changes.
        api.on('reInit', () => {
            if (!this.destroyed && this.applyDirection()) api.reInit();
        });
        api.on('destroy', () => {
            this.destroyed = true;
            this.disconnect();
        });
    }

    /**
     * Patch only ordinary options so a resize cannot reapply `startIndex` and reset the slide. Send
     * all breakpoints to override `watchResize`, including values inherited from Embla's global
     * configuration.
     */
    private vendorOptions(patch: EmblaOptionsType): EmblaOptionsType {
        this.applyDirection();
        const breakpoints = Object.fromEntries(
            Object.entries(this.rawOptions.breakpoints ?? {}).map(([query, options]) => [
                query,
                { ...options, watchResize: false },
            ]),
        );
        if (patch instanceof CarouselInputOptions) {
            // Embla 8 recursively merges maps tagged `[object Object]`. Pass the snapshot as one
            // value so removed fields and media listeners do not linger. `Object.keys` skips the
            // tag, so it cannot become a query or trigger another `reInit`.
            Object.defineProperty(breakpoints, Symbol.toStringTag, {
                value: 'UiCarouselBreakpoints',
            });
        }
        return {
            ...patch,
            watchResize: false,
            breakpoints,
        };
    }

    /**
     * Resolves an option in Embla's media query order. Read the original values because the engine
     * receives `watchResize` disabled.
     *
     * @param key Option that an active breakpoint can override.
     * @returns The last explicit value or the base setting.
     */
    private responsiveOption<Key extends 'direction' | 'watchResize'>(
        key: Key,
    ): EmblaOptionsType[Key] {
        let value = this.rawOptions[key];
        const view = this.viewport.ownerDocument.defaultView;
        for (const [query, options] of Object.entries(this.rawOptions.breakpoints ?? {})) {
            const override = options[key];
            if (override !== undefined && view?.matchMedia(query).matches) {
                value = override;
            }
        }
        return value;
    }

    /**
     * Applies direction before Embla measures slides, including direct public `reInit` calls.
     *
     * @returns Whether the track now starts at a different physical edge.
     */
    private applyDirection(): boolean {
        const direction = this.responsiveOption('direction') ?? 'ltr';
        if (this.viewport.dir === direction) return false;
        this.viewport.dir = direction;
        return true;
    }

    /**
     * Observes the current container and the slides selected by Embla's `slideNodes`. The caller
     * may cancel resizing or call `reInit` or `destroy` from the callback. A stale notification
     * must never update a replacement engine.
     */
    private connect(api: EmblaCarouselType): void {
        this.disconnect();
        const policy = this.responsiveOption('watchResize') ?? true;
        const view = this.viewport.ownerDocument.defaultView;
        const Observer = view?.ResizeObserver;
        if (!policy || !view || !Observer || this.destroyed) return;
        const vertical = api.internalEngine().options.axis === 'y';
        const sizes = new Map<Element, { readonly node: HTMLElement; readonly size: number }>();
        const nodes = [api.containerNode(), ...api.slideNodes()];
        for (const node of nodes) sizes.set(node, { node, size: this.readSize(node, vertical) });
        const observer = new Observer((entries): void => {
            if (this.observer !== observer || this.destroyed) return;
            const useDefault = typeof policy === 'boolean' || policy(api, entries);
            if (!useDefault || this.observer !== observer || this.destroyed) return;
            for (const entry of entries) {
                const previous = sizes.get(entry.target);
                if (previous === undefined) continue;
                if (Math.abs(this.readSize(previous.node, vertical) - previous.size) >= 0.5) {
                    api.reInit();
                    api.emit('resize');
                    return;
                }
            }
        });
        this.observer = observer;
        this.frameView = view;
        // Match Embla's next-frame scheduling. Observing inside a resize callback can trigger a
        // `ResizeObserver` loop.
        this.observeFrame = view.requestAnimationFrame((): void => {
            if (this.observer !== observer || this.destroyed) return;
            this.observeFrame = null;
            for (const node of nodes) observer.observe(node);
        });
    }

    /**
     * Reads the untransformed size along the engine's active axis in CSS pixels.
     */
    private readSize(node: HTMLElement, vertical: boolean): number {
        return vertical ? node.offsetHeight : node.offsetWidth;
    }

    /**
     * Cancels pending observation and detaches all DOM targets. Checking observer identity also
     * discards late notifications.
     */
    private disconnect(): void {
        if (this.observeFrame !== null) this.frameView?.cancelAnimationFrame(this.observeFrame);
        this.observeFrame = null;
        this.frameView = null;
        this.observer?.disconnect();
        this.observer = null;
    }
}

/**
 * Creates an Embla carousel with per-instance resize handling and no global patches. Embla still
 * owns the API, callbacks, and user plugins.
 *
 * @param viewport Native viewport of the rendered carousel content.
 * @param options User options with the axis and duration resolved.
 * @param plugins User plugin instances in registration order.
 * @returns The public Embla API with a stable `reInit` wrapper.
 *
 * @remarks `api.plugins()` includes an internal resize plugin named `uiCarouselResizeObserver` with
 *     a numeric suffix if necessary. User plugins retain their original objects, names, and
 *     relative order.
 */
export function createCarouselWithOwnedResize(
    viewport: HTMLElement,
    options: EmblaOptionsType,
    plugins: EmblaPluginType[],
): EmblaCarouselType {
    const owner = new CarouselResizeOwner(viewport, options);
    const api = EmblaCarousel(viewport, owner.initialOptions(), owner.plugins(plugins));
    owner.installApi(api);
    return api;
}

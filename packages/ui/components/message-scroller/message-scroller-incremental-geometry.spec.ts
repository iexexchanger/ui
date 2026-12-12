import { TestBed } from '@angular/core/testing';
import { UiMessageScrollerController } from '@ui/components/message-scroller/message-scroller-controller.service';

/**
 * Pass specific rows through ResizeObserver to the actual controller. An empty batch means the
 * layout change is unknown and requires a full snapshot.
 */
class IncrementalResizeObserver implements ResizeObserver {
    static readonly instances: IncrementalResizeObserver[] = [];
    readonly targets = new Set<Element>();

    /**
     * Capture the consumer callback to control delivery of browser events.
     */
    constructor(private readonly callback: ResizeObserverCallback) {
        IncrementalResizeObserver.instances.push(this);
    }

    /**
     * Track observations that must be released when a viewport or row disappears.
     */
    observe(target: Element): void {
        this.targets.add(target);
    }

    /**
     * Stop observing a single removed row.
     */
    unobserve(target: Element): void {
        this.targets.delete(target);
    }

    /**
     * Release all registered DOM references.
     */
    disconnect(): void {
        this.targets.clear();
    }

    /**
     * Deliver the actual resize targets and let the controller measure them.
     *
     * @param targets Changed DOM elements or an empty batch for an unknown layout change.
     */
    notify(targets: readonly Element[]): void {
        this.callback(
            targets.map((target): ResizeObserverEntry => ({
                target,
                contentRect: new DOMRect(),
                borderBoxSize: [],
                contentBoxSize: [],
                devicePixelContentBoxSize: [],
            })),
            this,
        );
    }
}

/**
 * Keep real MutationObserver notifications, DOM registrations, and public commands. Mock only
 * browser geometry because jsdom cannot calculate layout.
 */
interface IncrementalGeometryScene {
    readonly controller: UiMessageScrollerController;
    readonly viewport: HTMLElement;
    readonly content: HTMLElement;
    readonly rows: readonly HTMLElement[];
    readonly heights: number[];
    readonly rowReads: () => number;
    readonly layoutReads: () => number;
    readonly clearReads: () => void;
    readonly end: () => number;
    readonly flush: () => Promise<void>;
}

const frames = new Map<number, FrameRequestCallback>();
let frameSequence = 0;

/**
 * Flush scheduled work until idle without arbitrary delays. MutationObserver runs before the
 * measurement frame. Spacer writes get their own microtask, as in the browser rendering cycle.
 */
async function flushGeometryFrames(): Promise<void> {
    for (let phase = 0; phase < 8; phase += 1) {
        await Promise.resolve();
        if (frames.size === 0) return;
        const callbacks = [...frames.values()];
        frames.clear();
        for (const callback of callbacks) callback(performance.now());
    }
    throw new Error('The message list never finished its batched geometry update.');
}

/**
 * Build a fixed-width vertical history with variable message heights. Count only DOM reads of
 * registered rows, including earlier messages.
 *
 * @param count Number of mounted messages before the streaming update.
 * @returns A fixture with observable geometry, public controls, and manual frame delivery.
 */
async function createIncrementalGeometryScene(count: number): Promise<IncrementalGeometryScene> {
    const controller = TestBed.inject(UiMessageScrollerController);
    const viewport = document.createElement('div');
    const content = document.createElement('div');
    const spacer = document.createElement('div');
    const heights = Array.from({ length: count }, () => 24);
    const rows: HTMLElement[] = [];
    const indices = new Map<Element, number>();
    let rowReads = 0;
    let layoutReads = 0;
    viewport.append(content);
    document.body.append(viewport);
    Object.defineProperty(viewport, 'clientHeight', { configurable: true, value: 300 });
    Object.defineProperty(viewport, 'scrollHeight', {
        configurable: true,
        get: (): number => heights.reduce((sum, height) => sum + height, 0),
    });
    for (let index = 0; index < count; index += 1) {
        const row = document.createElement('div');
        row.textContent = `Сообщение ${index}`;
        rows.push(row);
        indices.set(row, index);
        content.append(row);
        controller.registerItem(row, { messageId: String(index), scrollAnchor: false });
    }
    content.append(spacer);
    const nativeRect = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ): DOMRect {
        if (this === viewport) return new DOMRect(0, 0, 400, 300);
        if (this === content)
            return new DOMRect(0, -viewport.scrollTop, 400, viewport.scrollHeight);
        layoutReads += 1;
        const index = indices.get(this);
        if (index !== undefined) {
            rowReads += 1;
            const top = heights.slice(0, index).reduce((sum, height) => sum + height, 0);
            return new DOMRect(0, top - viewport.scrollTop, 400, heights[index] ?? 0);
        }
        return nativeRect.call(this);
    });
    vi.spyOn(viewport, 'scrollTo').mockImplementation(
        (options?: ScrollToOptions | number): void => {
            if (typeof options === 'object') viewport.scrollTop = options.top ?? 0;
        },
    );
    controller.configure({
        autoScroll: true,
        defaultScrollPosition: 'end',
        scrollEdgeThreshold: 8,
        scrollPreviousItemPeek: 64,
        scrollMargin: 0,
    });
    controller.attachViewport(viewport);
    controller.attachContent(content, spacer);
    await flushGeometryFrames();
    return {
        controller,
        viewport,
        content,
        rows,
        heights,
        rowReads: (): number => rowReads,
        layoutReads: (): number => layoutReads,
        clearReads: (): void => {
            rowReads = 0;
            layoutReads = 0;
        },
        end: (): number => Math.max(0, viewport.scrollHeight - viewport.clientHeight),
        flush: flushGeometryFrames,
    };
}

describe('Message Scroller measurement cost for a streaming row', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [UiMessageScrollerController] });
        IncrementalResizeObserver.instances.length = 0;
        vi.stubGlobal('ResizeObserver', IncrementalResizeObserver);
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback): number => {
            frames.set(++frameSequence, callback);
            return frameSequence;
        });
        vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id): void => {
            frames.delete(id);
        });
    });

    afterEach(() => {
        TestBed.resetTestingModule();
        document.body.replaceChildren();
        frames.clear();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it.each(['viewport', 'content'] as const)(
        'keeps the remounted node connected when an old %s binding is released again',
        async (part) => {
            const scene = await createIncrementalGeometryScene(40);
            const { controller, content, viewport } = scene;
            const spacer = content.lastElementChild;
            if (!(spacer instanceof HTMLElement)) throw new Error('Missing scroll tail.');
            /**
             * Reattach the same element independently of its previous binding's lifetime.
             */
            const attach = (): (() => void) => part === 'viewport'
                ? controller.attachViewport(viewport)
                : controller.attachContent(content, spacer);
            const previous = attach();
            previous();
            const current = attach();
            await scene.flush();
            previous();
            const observer = IncrementalResizeObserver.instances.at(-1);
            const target = part === 'viewport' ? viewport : content;
            expect(observer?.targets.has(target)).toBe(true);
            const tail = scene.rows.at(-1);
            if (!tail) throw new Error('Missing boundary message.');
            scene.heights[39] = 96;
            tail.textContent = 'Продолжение ответа';
            await scene.flush();
            expect(viewport.scrollTop).toBe(scene.end());
            current();
            await scene.flush();
            expect(observer?.targets.has(target)).toBe(false);
        },
    );

    it('keeps observation stopped on a late attachment after owner teardown', () => {
        const controller = TestBed.inject(UiMessageScrollerController);
        TestBed.resetTestingModule();
        const observe = vi.spyOn(MutationObserver.prototype, 'observe');
        const content = document.createElement('div');
        const spacer = content.appendChild(document.createElement('div'));
        const release = controller.attachContent(content, spacer);
        expect(observe).not.toHaveBeenCalled();
        release();
    });

    it.each([100, 1000])(
        'measures a bounded number of rows while streaming rich text among %i messages',
        async (count) => {
            const scene = await createIncrementalGeometryScene(count);
            const tail = scene.rows.at(-1);
            if (!tail) throw new Error('Missing streaming row.');
            scene.clearReads();
            scene.heights[count - 1] = 72;
            const fragment = document.createElement('strong');
            fragment.textContent = ' Новый фрагмент ответа';
            tail.append(fragment);
            await scene.flush();
            expect(scene.rowReads()).toBeLessThanOrEqual(6);
            expect(scene.viewport.scrollTop).toBe(scene.end());
            expect(scene.controller.scrollable().end).toBe(false);
        },
    );

    it('excludes a tall row from visible results when no space remains below the reading line', async () => {
        const scene = await createIncrementalGeometryScene(10);
        const first = scene.rows[0];
        if (!first) throw new Error('Missing initial message.');
        scene.heights[0] = 450;
        scene.controller.registerItem(first, { messageId: 'first', scrollAnchor: true });
        const stop = scene.controller.observeVisibility();
        const options = {
            autoScroll: false,
            defaultScrollPosition: 'start',
            scrollEdgeThreshold: 8,
            scrollPreviousItemPeek: 50,
            scrollMargin: 250,
        } as const;
        scene.controller.configure(options);
        await scene.flush();
        expect(scene.viewport.scrollTop).toBe(0);
        expect(scene.controller.visibility()).toEqual({
            visibleMessageIds: [],
            currentAnchorId: 'first',
        });

        scene.controller.configure({ ...options, scrollMargin: 249 });
        await scene.flush();
        expect(scene.controller.visibility()).toEqual({
            visibleMessageIds: ['first'],
            currentAnchorId: 'first',
        });
        stop();
    });

    it('updates the tail on a targeted ResizeObserver notification without text changes', async () => {
        const scene = await createIncrementalGeometryScene(1000);
        const tail = scene.rows.at(-1);
        if (!tail) throw new Error('Missing row for the late attachment.');
        scene.clearReads();
        scene.heights[999] = 144;
        for (const observer of IncrementalResizeObserver.instances)
            observer.notify([scene.content, tail]);
        await scene.flush();
        expect(scene.rowReads()).toBeLessThanOrEqual(6);
        expect(scene.viewport.scrollTop).toBe(scene.end());
    });

    it('remeasures all rows on an unknown resize and keeps following when the full history reflows', async () => {
        const scene = await createIncrementalGeometryScene(100);
        scene.clearReads();
        scene.heights.fill(48);
        window.dispatchEvent(new Event('resize'));
        await scene.flush();
        expect(scene.rowReads()).toBeGreaterThanOrEqual(100);
        expect(scene.viewport.scrollTop).toBe(scene.end());
    });

    it('updates subsequent row positions when a row above the selected message grows', async () => {
        const scene = await createIncrementalGeometryScene(100);
        expect(scene.controller.scrollToMessage('50', { behavior: 'instant' })).toBe(true);
        await scene.flush();
        expect(scene.viewport.scrollTop).toBe(50 * 24);
        const changed = scene.rows[10];
        if (!changed) throw new Error('Missing editable history row.');
        scene.heights[10] = 72;
        changed.append(document.createTextNode(' Позднее вложение'));
        await scene.flush();
        expect(scene.viewport.scrollTop).toBe(50 * 24 + 48);
    });

    it('handles a late resize of an unregistered footer without remeasuring history', async () => {
        const scene = await createIncrementalGeometryScene(100);
        const footer = document.createElement('footer');
        let footerHeight = 24;
        const historyHeight = scene.heights.reduce((sum, height) => sum + height, 0);
        Object.defineProperty(scene.viewport, 'scrollHeight', {
            configurable: true,
            get: (): number => historyHeight + footerHeight,
        });
        Object.defineProperty(footer, 'getBoundingClientRect', {
            configurable: true,
            value: (): DOMRect =>
                new DOMRect(0, historyHeight - scene.viewport.scrollTop, 400, footerHeight),
        });
        scene.content.insertBefore(footer, scene.content.lastElementChild);
        await scene.flush();
        scene.clearReads();
        footerHeight = 96;
        for (const observer of IncrementalResizeObserver.instances)
            observer.notify([scene.content]);
        await scene.flush();
        expect(scene.rowReads()).toBeLessThanOrEqual(6);
        expect(scene.viewport.scrollTop).toBe(scene.end());
    });

    it('avoids rereading 1,000 display:contents wrappers when the last message grows', async () => {
        const scene = await createIncrementalGeometryScene(1000);
        for (const row of scene.rows) {
            const wrapper = document.createElement('section');
            wrapper.style.display = 'contents';
            row.replaceWith(wrapper);
            wrapper.append(row);
        }
        await scene.flush();
        const tail = scene.rows.at(-1);
        if (!tail) throw new Error('Missing final row inside the wrapper.');
        scene.clearReads();
        scene.heights[999] = 96;
        tail.append(document.createTextNode(' Streaming внутри обёртки'));
        for (const observer of IncrementalResizeObserver.instances)
            observer.notify([scene.content, tail]);
        await scene.flush();
        expect(scene.layoutReads()).toBeLessThanOrEqual(8);
        expect(scene.viewport.scrollTop).toBe(scene.end());
    });
});

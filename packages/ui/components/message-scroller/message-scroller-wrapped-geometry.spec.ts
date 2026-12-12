import { TestBed } from '@angular/core/testing';
import { UiMessageScrollerController } from '@ui/components/message-scroller/message-scroller-controller.service';

/**
 * Create native nodes with known geometry inside a display:contents wrapper. Mock only browser
 * measurements because jsdom does not calculate layout.
 *
 * @returns The controller, scroll container, and adjustable height of the last row.
 */
function createWrappedScene(): {
    controller: UiMessageScrollerController;
    viewport: HTMLElement;
    end: () => number;
    growLastRow: (height: number) => Promise<void>;
    hideRow: (index: number) => void;
    detachViewport: () => void;
} {
    const controller = TestBed.inject(UiMessageScrollerController);
    const viewport = document.createElement('div');
    const content = document.createElement('div');
    const wrapper = document.createElement('section');
    const spacer = document.createElement('div');
    wrapper.style.display = 'contents';
    content.style.padding = '16px';
    content.style.rowGap = '24px';
    spacer.hidden = true;
    const heights = [100, 200, 100, 200];
    const hiddenRows = new Set<number>();
    const rows = heights.map(() => document.createElement('article'));
    wrapper.append(...rows);
    content.append(wrapper, spacer);
    viewport.append(content);
    document.body.append(viewport);
    /**
     * Return the end of normal flow. Hidden rows contribute neither height nor gaps.
     */
    const end = (): number => {
        const visible = heights.filter((_height, index) => !hiddenRows.has(index));
        return Math.max(
            0,
            32 +
                visible.reduce((sum, height) => sum + height, 0) +
                Math.max(0, visible.length - 1) * 24 -
                300,
        );
    };
    Object.defineProperty(viewport, 'clientHeight', { configurable: true, get: () => 300 });
    Object.defineProperty(viewport, 'scrollHeight', {
        configurable: true,
        get: () => 300 + end() + (spacer.hidden ? 0 : Number.parseFloat(spacer.style.height)),
    });
    vi.spyOn(viewport, 'getBoundingClientRect').mockImplementation(
        () => new DOMRect(0, 100, 400, 300),
    );
    vi.spyOn(content, 'getBoundingClientRect').mockImplementation(
        () => new DOMRect(0, 100 - viewport.scrollTop, 400, viewport.scrollHeight),
    );
    // A display:contents wrapper has no CSS box of its own, but its rows participate in layout.
    vi.spyOn(wrapper, 'getBoundingClientRect').mockReturnValue(new DOMRect());
    for (const [index, row] of rows.entries()) {
        vi.spyOn(row, 'getBoundingClientRect').mockImplementation(() => {
            if (hiddenRows.has(index)) return new DOMRect();
            const top =
                16 +
                heights
                    .slice(0, index)
                    .reduce(
                        (sum, height, previous) =>
                            hiddenRows.has(previous) ? sum : sum + height + 24,
                        0,
                    );
            return new DOMRect(0, 100 + top - viewport.scrollTop, 400, heights[index] ?? 0);
        });
        controller.registerItem(row, { messageId: `row-${index}`, scrollAnchor: false });
    }
    vi.spyOn(viewport, 'scrollTo').mockImplementation((options?: ScrollToOptions | number) => {
        if (typeof options === 'object') {
            viewport.scrollTop = Math.min(
                viewport.scrollHeight - viewport.clientHeight,
                Math.max(0, options.top ?? 0),
            );
        }
    });
    controller.configure({
        autoScroll: true,
        defaultScrollPosition: 'end',
        scrollEdgeThreshold: 8,
        scrollPreviousItemPeek: 64,
        scrollMargin: 0,
    });
    controller.attachContent(content, spacer);
    const detachViewport = controller.attachViewport(viewport);
    return {
        controller,
        viewport,
        end,
        detachViewport,
        /**
         * Resize the last response and deliver a typical rich text mutation.
         *
         * @param height New CSS box height in pixels.
         */
        growLastRow: async (height): Promise<void> => {
            heights[3] = height;
            rows[3]?.append(document.createElement('span'));
            await Promise.resolve();
        },
        /**
         * Simulate removing a row from layout and notifying the resize observer.
         *
         * @param index Row position in the fixture's original registration order.
         */
        hideRow: (index): void => {
            const row = rows[index];
            if (!row) throw new Error('Missing row to hide.');
            hiddenRows.add(index);
            row.hidden = true;
            window.dispatchEvent(new Event('resize'));
        },
    };
}

describe('Message Scroller row geometry inside display:contents', () => {
    const frames = new Map<number, FrameRequestCallback>();
    let nextFrame = 0;

    /**
     * Flush batched frames without arbitrary delays.
     */
    function flushFrames(): void {
        for (let pass = 0; frames.size; pass += 1) {
            if (pass > 20) throw new Error('The controller never finished recalculating.');
            const callbacks = [...frames.values()];
            frames.clear();
            for (const callback of callbacks) callback(performance.now());
        }
    }

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [UiMessageScrollerController] });
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
            frames.set(++nextFrame, callback);
            return nextFrame;
        });
        vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
            frames.delete(id);
        });
    });

    afterEach(() => {
        TestBed.resetTestingModule();
        document.body.replaceChildren();
        frames.clear();
        vi.restoreAllMocks();
    });

    it('opens at the actual end and follows a growing row when its wrapper has no box', async () => {
        const scene = createWrappedScene();
        flushFrames();
        expect(scene.viewport.scrollTop).toBe(scene.end());

        await scene.growLastRow(400);
        flushFrames();
        expect(scene.viewport.scrollTop).toBe(scene.end());
        expect(scene.controller.scrollable().end).toBe(false);

        scene.controller.scrollToStart({ behavior: 'instant' });
        flushFrames();
        expect(scene.controller.scrollable().end).toBe(true);
        scene.controller.scrollToEnd({ behavior: 'instant' });
        flushFrames();
        expect(scene.viewport.scrollTop).toBe(scene.end());
    });

    it('excludes a native hidden row from visible results while retaining earlier messages', () => {
        const scene = createWrappedScene();
        flushFrames();
        const stopVisibility = scene.controller.observeVisibility();
        scene.hideRow(1);
        scene.controller.scrollToStart({ behavior: 'instant' });
        flushFrames();
        expect(scene.controller.visibility().visibleMessageIds).toEqual([
            'row-0',
            'row-2',
            'row-3',
        ]);
        stopVisibility();
    });

    it('keeps an empty row with its own CSS box reachable', async () => {
        const scene = createWrappedScene();
        flushFrames();
        await scene.growLastRow(0);
        expect(scene.controller.scrollToMessage('row-3', { behavior: 'instant' })).toBe(true);
        flushFrames();
        expect(scene.viewport.scrollTop).toBe(472);
    });

    it('resets public geometry on viewport removal and restores it on reattachment', () => {
        const scene = createWrappedScene();
        const stopVisibility = scene.controller.observeVisibility();
        flushFrames();
        expect(scene.controller.scrollable().start).toBe(true);
        expect(scene.controller.visibility().visibleMessageIds.length).toBeGreaterThan(0);

        scene.detachViewport();
        expect(scene.controller.scrollToEnd({ behavior: 'instant' })).toBe(false);
        expect(scene.controller.scrollable()).toEqual({ start: false, end: false });
        expect(scene.controller.visibility()).toEqual({
            visibleMessageIds: [],
            currentAnchorId: null,
        });

        scene.viewport.scrollTop = 0;
        scene.controller.attachViewport(scene.viewport);
        flushFrames();
        expect(scene.viewport.scrollTop).toBe(scene.end());
        expect(scene.controller.visibility().visibleMessageIds.length).toBeGreaterThan(0);
        stopVisibility();
    });
});

import { Component, PLATFORM_ID, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
    UiMessageScrollerProviderComponent,
    UiMessageScrollerComponent,
    UiMessageScrollerViewportComponent,
    UiMessageScrollerContentComponent,
    UiMessageScrollerItemComponent,
    UiMessageScrollerButtonComponent,
    injectUiMessageScrollerVisibility,
    type UiMessageScrollerDefaultScrollPosition,
} from '@ui/components/message-scroller';
import { UiMessageScrollerController } from '@ui/components/message-scroller/message-scroller-controller.service';
import { firstVisibleRow, messageScrollTop } from '@ui/components/message-scroller/message-scroller.geometry';
import { observeDomListeners } from '../../../../tools/testing/dom-resources';

/**
 * Represent a message history row with adjustable height.
 */
interface TestMessage {
    readonly id: string;
    readonly height: number;
    readonly anchor?: boolean;
}

/**
 * Toggle an optional subscription through the public helper.
 */
@Component({
    selector: 'test-message-visibility',
    template: `
        {{ visibility().currentAnchorId }}
    `,
})
class VisibilityHost {
    readonly visibility = injectUiMessageScrollerVisibility();
}

/**
 * Render an Angular fixture with dynamic rows and both button variants.
 */
@Component({
    imports: [
        UiMessageScrollerProviderComponent,
        UiMessageScrollerComponent,
        UiMessageScrollerViewportComponent,
        UiMessageScrollerContentComponent,
        UiMessageScrollerItemComponent,
        UiMessageScrollerButtonComponent,
        VisibilityHost,
    ],
    template: `
        <ui-message-scroller-provider
            [autoScroll]="follow()"
            [defaultScrollPosition]="initial()"
            [scrollMargin]="margin()"
            [scrollPreviousItemPeek]="peek()"
        >
            @if (mounted()) {
                <ui-message-scroller>
                    <ui-message-scroller-viewport aria-label="История" [preserveScrollOnPrepend]="preserve()">
                        <ui-message-scroller-content
                            class="p-4"
                            style="gap: 24px; padding: 16px"
                            aria-label="Сообщения"
                            [attr.aria-busy]="busy()"
                        >
                            @for (row of rows(); track row.id) {
                                <ui-message-scroller-item
                                    [messageId]="row.id"
                                    [scrollAnchor]="row.anchor ?? false"
                                >
                                    {{ row.id }}
                                    <a href="#details">Подробности</a>
                                </ui-message-scroller-item>
                            }
                        </ui-message-scroller-content>
                    </ui-message-scroller-viewport>
                    <button uiMessageScrollerButton direction="start" id="start" behavior="instant"></button>
                    <button
                        uiMessageScrollerButton
                        id="end"
                        type="submit"
                        behavior="instant"
                        (click)="onEndClick($event)"
                    ></button>
                </ui-message-scroller>
            }
            @if (showVisibility()) {
                <test-message-visibility />
            }
        </ui-message-scroller-provider>
    `,
})
class ScrollerHost {
    readonly rows = signal<readonly TestMessage[]>([
        { id: 'a', height: 100, anchor: true },
        { id: 'b', height: 200 },
        { id: 'c', height: 100, anchor: true },
        { id: 'd', height: 200 },
    ]);
    readonly initial = signal<UiMessageScrollerDefaultScrollPosition>('end');
    readonly follow = signal(false);
    readonly preserve = signal(true);
    readonly mounted = signal(true);
    readonly showVisibility = signal(false);
    readonly margin = signal(0);
    readonly peek = signal(64);
    readonly busy = signal(false);
    readonly cancelJump = signal(false);

    /**
     * Lets the consumer cancel a jump through a standard Angular template listener.
     */
    onEndClick(event: MouseEvent): void {
        if (this.cancelJump()) {
            event.preventDefault();
        }
    }
}

/**
 * Control resize notifications and track cleanup with a ResizeObserver stub. Browser tests cover
 * CSS layout separately.
 */
class TestResizeObserver implements ResizeObserver {
    static instances: TestResizeObserver[] = [];
    readonly targets = new Set<Element>();

    /**
     * Capture the callback to deliver a single batched notification.
     */
    constructor(private readonly callback: ResizeObserverCallback) {
        TestResizeObserver.instances.push(this);
    }

    /**
     * Track an observed node to detect leaks after component removal.
     */
    observe(target: Element): void {
        this.targets.add(target);
    }

    /**
     * Stop observing one removed row.
     */
    unobserve(target: Element): void {
        this.targets.delete(target);
    }

    /**
     * Release all references when the scroll container is destroyed.
     */
    disconnect(): void {
        this.targets.clear();
    }

    /**
     * Deliver a resize event without assuming a particular browser layout.
     */
    notify(): void {
        this.callback([], this);
    }
}

/**
 * Find a required element or report which template part is missing.
 */
function element<T extends HTMLElement>(root: HTMLElement, selector: string): T {
    const found = root.querySelector<T>(selector);
    if (!found) {
        throw new Error(`No Message Scroller element matches ${selector}.`);
    }
    return found;
}

/**
 * Supply test geometry while leaving Angular in control of the DOM nodes.
 */
interface ScrollerScene {
    readonly fixture: ComponentFixture<ScrollerHost>;
    readonly controller: UiMessageScrollerController;
    readonly viewport: HTMLElement;
    readonly content: HTMLElement;
    readonly spacer: HTMLElement;
    readonly render: () => Promise<void>;
    readonly resize: () => Promise<void>;
    readonly userScroll: (top: number) => Promise<void>;
    readonly end: () => number;
}

const frames = new Map<number, FrameRequestCallback>();
let nextFrameId = 0;

/**
 * Run frames until idle and detect unintentional recalculation loops.
 */
function flushFrames(): void {
    for (let pass = 0; frames.size > 0; pass += 1) {
        if (pass > 20) {
            throw new Error('Message Scroller did not settle within 20 frames.');
        }
        const callbacks = Array.from(frames.values());
        frames.clear();
        for (const callback of callbacks) {
            callback(performance.now());
        }
    }
}

/**
 * Set dimensions before the controller's first frame. Since jsdom has no layout, supply only
 * geometry and native scrollTop clamping at the edges.
 */
async function createScene(configure?: (host: ScrollerHost) => void): Promise<ScrollerScene> {
    const fixture = TestBed.createComponent(ScrollerHost);
    configure?.(fixture.componentInstance);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const viewport = element(root, '[data-slot="message-scroller-viewport"]');
    const content = element(root, '[data-slot="message-scroller-content"]');
    const spacer = element(root, '[data-slot="message-scroller-spacer"]');
    const controller = fixture.debugElement
        .query(By.directive(UiMessageScrollerProviderComponent))
        .injector.get(UiMessageScrollerController);
    const end = (): number => {
        const rows = fixture.componentInstance.rows();
        return Math.max(
            0,
            32 + rows.reduce((sum, row) => sum + row.height, 0) + Math.max(0, rows.length - 1) * 24 - 300,
        );
    };
    Object.defineProperty(viewport, 'clientHeight', { configurable: true, get: () => 300 });
    Object.defineProperty(viewport, 'scrollHeight', {
        configurable: true,
        get: () => 300 + end() + (spacer.hidden ? 0 : Number.parseFloat(spacer.style.height)),
    });
    vi.spyOn(viewport, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 100, 400, 300));
    vi.spyOn(content, 'getBoundingClientRect').mockImplementation(
        () => new DOMRect(0, 100 - viewport.scrollTop, 400, viewport.scrollHeight),
    );
    vi.spyOn(viewport, 'scrollTo').mockImplementation((options?: ScrollToOptions | number) => {
        if (typeof options === 'object') {
            viewport.scrollTop = Math.max(
                0,
                Math.min(viewport.scrollHeight - viewport.clientHeight, options.top ?? viewport.scrollTop),
            );
        }
    });
    const render = async (): Promise<void> => {
        await fixture.whenStable();
        for (const row of Array.from(
            content.querySelectorAll<HTMLElement>('[data-slot="message-scroller-item"]'),
        )) {
            vi.spyOn(row, 'getBoundingClientRect').mockImplementation(() => {
                let top = 16;
                for (const data of fixture.componentInstance.rows()) {
                    if (row.getAttribute('data-message-id') === data.id) {
                        return new DOMRect(0, 100 + top - viewport.scrollTop, 400, data.height);
                    }
                    top += data.height + 24;
                }
                return new DOMRect();
            });
        }
        await Promise.resolve();
        flushFrames();
        await fixture.whenStable();
    };
    const resize = async (): Promise<void> => {
        for (const observer of TestResizeObserver.instances) {
            observer.notify();
        }
        await render();
    };
    const userScroll = async (top: number): Promise<void> => {
        viewport.dispatchEvent(new WheelEvent('wheel', { deltaY: top - viewport.scrollTop }));
        viewport.scrollTop = top;
        viewport.dispatchEvent(new Event('scroll'));
        flushFrames();
        await fixture.whenStable();
    };
    await render();
    return { fixture, controller, viewport, content, spacer, render, resize, userScroll, end };
}

describe('Message Scroller position, commands, and lifecycle', () => {
    beforeEach(() => {
        frames.clear();
        TestResizeObserver.instances = [];
        vi.stubGlobal('ResizeObserver', TestResizeObserver);
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
            frames.set(++nextFrameId, callback);
            return nextFrameId;
        });
        vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
            frames.delete(id);
        });
    });

    afterEach(() => {
        TestBed.resetTestingModule();
        frames.clear();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('opens at the end with one log and removes the hidden button from the tab order', async () => {
        const scene = await createScene();
        expect(scene.viewport.scrollTop).toBe(scene.end());
        expect(scene.viewport.getAttribute('aria-label')).toBe('История');
        expect(scene.viewport.hasAttribute('data-pending-scroll')).toBe(false);
        expect(scene.content.getAttribute('role')).toBe('log');
        expect(scene.content.getAttribute('aria-relevant')).toBe('additions');
        expect(scene.content.querySelectorAll('[role="log"]')).toHaveLength(0);
        expect(scene.controller.scrollable()).toEqual({ start: true, end: false });
        const end = element<HTMLButtonElement>(scene.fixture.nativeElement, '#end');
        expect(end.tagName).toBe('BUTTON');
        expect(end.querySelector('button')).toBeNull();
        expect(end.hasAttribute('inert')).toBe(true);
        expect(end.getAttribute('aria-hidden')).toBe('true');
        expect(end.tabIndex).toBe(-1);
        expect(end.getAttribute('aria-label')).toBe(
            'К последнему сообщению',
        );
        expect(element(scene.fixture.nativeElement, '#start').querySelector('button')).toBeNull();
    });

    it('opens at the start without following new messages', async () => {
        const scene = await createScene((host) => host.initial.set('start'));
        expect(scene.viewport.scrollTop).toBe(0);
        expect(scene.controller.scrollable()).toEqual({ start: false, end: true });
    });

    it('waits for the first async messages after an empty state', async () => {
        const scene = await createScene((host) => host.rows.set([]));
        expect(scene.viewport.hasAttribute('data-pending-scroll')).toBe(false);
        scene.fixture.componentInstance.rows.set([{ id: 'loaded', height: 750 }]);
        await scene.render();
        expect(scene.viewport.scrollTop).toBe(scene.end());
    });

    it('runs a queued command instead of initially scrolling to the end', async () => {
        const scene = await createScene((host) => host.rows.set([]));
        expect(scene.controller.scrollToMessage('chosen', { behavior: 'instant' })).toBe(true);
        scene.fixture.componentInstance.rows.set([
            { id: 'older', height: 500 },
            { id: 'chosen', height: 100 },
            { id: 'newer', height: 800 },
        ]);
        await scene.render();
        expect(scene.viewport.scrollTop).toBe(524);
        expect(scene.controller.scrollToMessage('missing')).toBe(false);
        expect(scene.controller.scrollToMessage('')).toBe(false);
    });

    it('keeps position when appending a message with autoScroll off', async () => {
        const scene = await createScene();
        const previous = scene.viewport.scrollTop;
        scene.fixture.componentInstance.rows.update((rows) => [...rows, { id: 'new', height: 180 }]);
        await scene.render();
        expect(scene.viewport.scrollTop).toBe(previous);
        expect(scene.controller.scrollable().end).toBe(true);
    });

    it('follows appended messages and growth of the last response', async () => {
        const scene = await createScene((host) => host.follow.set(true));
        scene.fixture.componentInstance.rows.update((rows) => [...rows, { id: 'new', height: 180 }]);
        await scene.render();
        expect(scene.viewport.scrollTop).toBe(scene.end());
        scene.fixture.componentInstance.rows.update((rows) =>
            rows.map((row) => (row.id === 'new' ? { ...row, height: 450 } : row)),
        );
        await scene.resize();
        expect(scene.viewport.scrollTop).toBe(scene.end());
    });

    it('pins a new question with the preceding excerpt and follows a long response', async () => {
        const scene = await createScene((host) => host.follow.set(true));
        scene.fixture.componentInstance.rows.update((rows) => [
            ...rows,
            { id: 'question', height: 60, anchor: true },
            { id: 'reply', height: 40 },
        ]);
        await scene.render();
        const anchorOffset =
            element(scene.content, '[data-message-id="question"]').getBoundingClientRect().top -
            scene.viewport.getBoundingClientRect().top;
        expect(anchorOffset).toBe(16 + 64);
        expect(scene.spacer.hidden).toBe(false);
        expect(scene.controller.scrollable().end).toBe(false);
        scene.fixture.componentInstance.rows.update((rows) =>
            rows.map((row) => (row.id === 'reply' ? { ...row, height: 700 } : row)),
        );
        await scene.resize();
        expect(scene.spacer.hidden).toBe(true);
        expect(scene.viewport.scrollTop).toBe(scene.end());
    });

    it('holds a short conversation in place as the answer shrinks without losing the first row', async () => {
        const scene = await createScene();
        scene.fixture.componentInstance.rows.update((rows) => [
            ...rows,
            { id: 'question', height: 200, anchor: true },
        ]);
        await scene.render();
        const previous = scene.viewport.scrollTop;
        scene.fixture.componentInstance.rows.update((rows) =>
            rows.map((row) => (row.id === 'question' ? { ...row, height: 50 } : row)),
        );
        await scene.resize();
        expect(scene.viewport.scrollTop).toBe(previous);
        expect(scene.spacer.hidden).toBe(false);
    });

    /**
     * Firefox may shrink the scroll range before the first frame of native Home.
     * It clamps the viewport to the new bottom and emits scrollend there. Only an
     * unmodified, uncanceled Home on the reading area should recover from that stop.
     */
    it.each([
        'viewport',
        'earlier row',
        'nested link',
        'selection',
        'modifier',
        'prevented',
        'wheel',
        'next key',
        'blur',
        'unmounted',
    ])('handles a shorter range during native Home with %s', async (action) => {
        const scene = await createScene((host) => host.follow.set(true));
        const viewport = scene.viewport;
        const recover = action === 'viewport' || action === 'earlier row';
        viewport.dispatchEvent(new Event('scrollend'));
        const target = action === 'nested link' ? element(scene.content, 'a') : viewport;
        target.focus();
        const key = new KeyboardEvent('keydown', {
            key: 'Home',
            cancelable: true,
            bubbles: true,
            shiftKey: action === 'selection',
            ctrlKey: action === 'modifier',
        });
        const scroll = vi.mocked(viewport.scrollTo).mockClear();

        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        try {
            target.dispatchEvent(key);
            expect(key.defaultPrevented).toBe(false);
            if (action === 'prevented') key.preventDefault();
            expect(scroll).not.toHaveBeenCalled();

            vi.advanceTimersByTime(110);
            scene.fixture.componentInstance.rows.update((rows) =>
                rows.map((row) => {
                    const changed = action === 'earlier row' ? 'a' : 'd';
                    return row.id === changed ? { ...row, height: row.height - 60 } : row;
                }),
            );
            viewport.scrollTop = scene.end();
            viewport.dispatchEvent(new Event('scroll'));
            viewport.dispatchEvent(new Event('scrollend'));
            await vi.advanceTimersByTimeAsync(1);
            await scene.resize();

            if (action === 'wheel') viewport.dispatchEvent(new WheelEvent('wheel', { deltaY: -20 }));
            if (action === 'next key') {
                viewport.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp' }));
            }
            if (action === 'blur') viewport.blur();
            if (action === 'unmounted') {
                scene.fixture.componentInstance.mounted.set(false);
                await vi.advanceTimersByTimeAsync(1);
                await scene.render();
            }
            vi.advanceTimersByTime(110);
            expect(viewport.scrollTop).toBe(scene.end());
            vi.advanceTimersByTime(400);
            flushFrames();
        } finally {
            vi.useRealTimers();
        }

        await scene.fixture.whenStable();
        expect(viewport.scrollTop).toBe(recover ? 0 : scene.end());
        expect(scroll).toHaveBeenCalledTimes(recover ? 1 : 0);
        if (recover) {
            expect(document.activeElement).toBe(viewport);
            expect(scene.controller.scrollable()).toEqual({ start: false, end: true });
        }
    });

    /**
     * A busy event loop can deliver the quiet timer before the first resize frame.
     * Firefox then reports the recovered offset and scrollend together. A pending
     * measurement must not bring the reader back to the row visible before Home.
     */
    it('keeps the start reached by Home when the resize frame arrives late', async () => {
        const scene = await createScene((host) => host.follow.set(true));
        const { viewport, fixture } = scene;
        viewport.dispatchEvent(new Event('scrollend'));
        viewport.focus();
        const scroll = vi.mocked(viewport.scrollTo).mockClear();

        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        try {
            viewport.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }));
            fixture.componentInstance.rows.update((rows) =>
                rows.map((row) => (row.id === 'd' ? { ...row, height: row.height - 60 } : row)),
            );
            viewport.scrollTop = scene.end();
            vi.advanceTimersByTime(200);
            expect(viewport.scrollTop).toBe(0);
            viewport.dispatchEvent(new Event('scroll'));
            viewport.dispatchEvent(new Event('scrollend'));
        } finally {
            vi.useRealTimers();
        }

        await scene.resize();
        expect(viewport.scrollTop).toBe(0);
        expect(scroll).toHaveBeenCalledTimes(1);
        expect(scene.controller.scrollable()).toEqual({ start: false, end: true });
        expect(document.activeElement).toBe(viewport);
    });

    /**
     * A jump can finish before a queued measurement. With following
     * disabled, both edges must replace the previously visible reading position.
     */
    it.each([
        ['start', 'instant'],
        ['end', 'instant'],
        ['start', 'smooth'],
        ['end', 'smooth'],
    ] as const)(
        'keeps the %s visible when a resize coincides with the last step of a %s jump',
        async (edge, behavior) => {
            const scene = await createScene();
            const { viewport, controller } = scene;
            await scene.userScroll(200);
            const scroll = vi.mocked(viewport.scrollTo).mockClear();
            const target = edge === 'start' ? 0 : scene.end();

            if (behavior === 'smooth') scroll.mockImplementationOnce(() => undefined);
            if (edge === 'start') {
                controller.scrollToStart({ behavior });
            } else {
                controller.scrollToEnd({ behavior });
            }
            if (behavior === 'smooth') {
                viewport.scrollTop = (200 + target) / 2;
                viewport.dispatchEvent(new Event('scroll'));
                await scene.render();
                viewport.scrollTop = target;
            }
            expect(viewport.scrollTop).toBe(target);
            viewport.dispatchEvent(new Event('scroll'));
            viewport.dispatchEvent(new Event('scrollend'));
            await scene.resize();

            expect(viewport.scrollTop).toBe(target);
            expect(scroll).toHaveBeenCalledTimes(1);
            expect(controller.scrollable()).toEqual({ start: edge === 'end', end: edge === 'start' });
        },
    );

    it('lets a native Home animation continue across an intervening row resize', async () => {
        const scene = await createScene((host) => host.follow.set(true));
        scene.viewport.dispatchEvent(new Event('scrollend'));
        scene.viewport.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }));
        scene.viewport.scrollTop = 200;
        scene.viewport.dispatchEvent(new Event('scroll'));
        await scene.render();

        // WebKit can deliver the next scroll step after a row changes size but before
        // the controller has measured that change. Restoring 200 here cancels Home.
        for (const observer of TestResizeObserver.instances) observer.notify();
        scene.viewport.scrollTop = 110;
        scene.viewport.dispatchEvent(new Event('scroll'));
        await scene.render();
        expect(scene.viewport.scrollTop).toBe(110);

        scene.viewport.scrollTop = 0;
        scene.viewport.dispatchEvent(new Event('scroll'));
        scene.viewport.dispatchEvent(new Event('scrollend'));
        await scene.resize();
        expect(scene.viewport.scrollTop).toBe(0);
        expect(scene.controller.scrollable().end).toBe(true);
    });

    it.each(['Home', 'wheel'])(
        'respects manual navigation via %s before a pending question pin',
        async (gesture) => {
            const scene = await createScene((host) => host.follow.set(true));
            scene.fixture.componentInstance.rows.update((rows) => [
                ...rows,
                { id: 'question', height: 60, anchor: true },
                { id: 'reply', height: 40 },
            ]);
            await scene.fixture.whenStable();

            if (gesture === 'Home') {
                scene.viewport.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }));
            } else {
                scene.viewport.dispatchEvent(new WheelEvent('wheel', { deltaY: -300 }));
            }
            scene.viewport.scrollTop = 0;
            scene.viewport.dispatchEvent(new Event('scroll'));
            await scene.render();
            expect(scene.viewport.scrollTop).toBe(0);

            scene.fixture.componentInstance.rows.update((rows) =>
                rows.map((row) => (row.id === 'reply' ? { ...row, height: 800 } : row)),
            );
            await scene.resize();
            expect(scene.viewport.scrollTop).toBe(0);

            scene.fixture.componentInstance.rows.update((rows) => [
                ...rows,
                { id: 'next-question', height: 60, anchor: true },
            ]);
            await scene.render();
            const nextQuestion = element(scene.content, '[data-message-id="next-question"]');
            expect(
                nextQuestion.getBoundingClientRect().top - scene.viewport.getBoundingClientRect().top,
            ).toBe(80);
        },
    );

    it('stays at the end when appending several conversations at once with autoScroll', async () => {
        const scene = await createScene((host) => host.follow.set(true));
        scene.fixture.componentInstance.rows.update((rows) => [
            ...rows,
            { id: 'first', height: 100, anchor: true },
            { id: 'second', height: 100, anchor: true },
        ]);
        await scene.render();
        expect(scene.viewport.scrollTop).toBe(scene.end());
    });

    it('avoids returning to a previous anchor when only its text changes', async () => {
        const scene = await createScene((host) => host.follow.set(true));
        const previous = scene.viewport.scrollTop;
        scene.fixture.componentInstance.rows.update((rows) => rows.map((row) => ({ ...row })));
        await scene.render();
        expect(scene.viewport.scrollTop).toBe(previous);
    });

    it('applies scrollAnchor when enabled later and skips unchanged updates', async () => {
        const scene = await createScene();
        scene.fixture.componentInstance.rows.update((rows) =>
            rows.map((row) => (row.id === 'd' ? { ...row, anchor: true } : row)),
        );
        await scene.render();
        expect(element(scene.content, '[data-message-id="d"]').getBoundingClientRect().top - 100).toBe(80);
        await scene.userScroll(100);
        await scene.resize();
        expect(scene.viewport.scrollTop).toBe(100);
    });

    it('stops following on wheel input and resumes when the user scrolls back to the bottom', async () => {
        const scene = await createScene((host) => host.follow.set(true));
        await scene.userScroll(120);
        scene.fixture.componentInstance.rows.update((rows) =>
            rows.map((row) => (row.id === 'd' ? { ...row, height: 500 } : row)),
        );
        await scene.resize();
        expect(scene.viewport.scrollTop).toBe(120);
        await scene.userScroll(scene.end());
        scene.fixture.componentInstance.rows.update((rows) => [...rows, { id: 'new', height: 180 }]);
        await scene.render();
        expect(scene.viewport.scrollTop).toBe(scene.end());
    });

    it.each(['touchmove', 'keydown', 'selectionchange', 'link'])(
        'stops following on %s even at the end',
        async (intent) => {
            const scene = await createScene((host) => host.follow.set(true));
            const previous = scene.viewport.scrollTop;
            if (intent === 'selectionchange') {
                const selection = document.getSelection();
                const range = document.createRange();
                range.selectNodeContents(element(scene.content, '[data-message-id="d"]'));
                selection?.removeAllRanges();
                selection?.addRange(range);
                document.dispatchEvent(new Event('selectionchange'));
            } else if (intent === 'keydown') {
                scene.viewport.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp' }));
            } else if (intent === 'link') {
                const link = element<HTMLAnchorElement>(scene.content, 'a');
                const preventNavigation = (event: Event): void => event.preventDefault();
                link.addEventListener('click', preventNavigation);
                link.click();
                link.removeEventListener('click', preventNavigation);
            } else {
                scene.viewport.dispatchEvent(new Event(intent));
            }
            scene.fixture.componentInstance.rows.update((rows) => [...rows, { id: 'new', height: 250 }]);
            await scene.render();
            expect(scene.viewport.scrollTop).toBe(previous);
            document.getSelection()?.removeAllRanges();
        },
    );

    it('stops following when the scrollbar moves without a preceding wheel event', async () => {
        const scene = await createScene((host) => host.follow.set(true));
        scene.viewport.dispatchEvent(new Event('scrollend'));
        scene.viewport.scrollTop = 90;
        scene.viewport.dispatchEvent(new Event('scroll'));
        flushFrames();
        scene.fixture.componentInstance.rows.update((rows) => [...rows, { id: 'new', height: 300 }]);
        await scene.render();
        expect(scene.viewport.scrollTop).toBe(90);
    });

    it('preserves a manual 5 px scrollbar adjustment near the end when the scroll range is unchanged', async () => {
        const scene = await createScene((host) => host.follow.set(true));
        scene.viewport.dispatchEvent(new Event('scrollend'));
        const readingTop = scene.end() - 5;
        scene.viewport.scrollTop = readingTop;
        scene.viewport.dispatchEvent(new Event('scroll'));
        flushFrames();
        const afterManualScroll = scene.viewport.scrollTop;

        scene.fixture.componentInstance.rows.update((rows) =>
            rows.map((row) => (row.id === 'd' ? { ...row, height: row.height + 48 } : row)),
        );
        element(scene.content, '[data-message-id="d"] a').appendChild(document.createElement('strong'));
        await scene.render();

        expect({ afterManualScroll, afterFragment: scene.viewport.scrollTop }).toEqual({
            afterManualScroll: readingTop,
            afterFragment: readingTop,
        });
    });

    it.each(['content', 'viewport'] as const)(
        'keeps following after a native clamp before ResizeObserver for %s',
        async (changed) => {
            const scene = await createScene((host) => host.follow.set(true));
            scene.viewport.dispatchEvent(new Event('scrollend'));
            if (changed === 'content') {
                scene.fixture.componentInstance.rows.update((rows) =>
                    rows.map((row) => (row.id === 'a' ? { ...row, height: 20 } : row)),
                );
                await scene.fixture.whenStable();
            } else {
                Object.defineProperty(scene.viewport, 'clientHeight', {
                    configurable: true,
                    get: () => 380,
                });
            }
            const clampedEnd = scene.viewport.scrollHeight - scene.viewport.clientHeight;

            // The browser has already clamped scrollTop to the new range, but ResizeObserver has
            // yet to run. Cached rows still reflect the previous history height.
            scene.viewport.scrollTop = clampedEnd;
            scene.viewport.dispatchEvent(new Event('scroll'));
            flushFrames();
            await scene.resize();
            const afterResize = scene.viewport.scrollTop;
            scene.fixture.componentInstance.rows.update((rows) =>
                rows.map((row) => (row.id === 'd' ? { ...row, height: row.height + 48 } : row)),
            );
            element(scene.content, '[data-message-id="d"] a').appendChild(document.createElement('strong'));
            await scene.render();

            expect({ afterResize, afterFragment: scene.viewport.scrollTop }).toEqual({
                afterResize: clampedEnd,
                afterFragment: scene.viewport.scrollHeight - scene.viewport.clientHeight,
            });
        },
    );

    it.each([-48, 48])(
        'keeps following after an intermediate native clamp %i px from the new end',
        async (offset) => {
            const scene = await createScene((host) => host.follow.set(true));
            scene.viewport.dispatchEvent(new Event('scrollend'));
            scene.fixture.componentInstance.rows.update((rows) =>
                rows.map((row) => (row.id === 'a' ? { ...row, height: 20 } : row)),
            );
            await scene.fixture.whenStable();
            const end = scene.viewport.scrollHeight - scene.viewport.clientHeight;

            // During incremental layout, a scroll event may reflect a different range than the
            // scrollHeight read in its handler. The previous follow position is already outside the
            // new range.
            scene.viewport.scrollTop = end + offset;
            scene.viewport.dispatchEvent(new Event('scroll'));
            flushFrames();
            await scene.resize();
            const afterResize = scene.viewport.scrollTop;
            scene.fixture.componentInstance.rows.update((rows) =>
                rows.map((row) => (row.id === 'd' ? { ...row, height: row.height + 48 } : row)),
            );
            element(scene.content, '[data-message-id="d"] a').appendChild(document.createElement('strong'));
            await scene.render();

            expect({ afterResize, afterFragment: scene.viewport.scrollTop }).toEqual({
                afterResize: end,
                afterFragment: scene.viewport.scrollHeight - scene.viewport.clientHeight,
            });
        },
    );

    it.each(['wheel', 'keydown', 'pointerdown', 'selectionchange'])(
        'honors explicit %s input over native clamping and subsequent streaming',
        async (intent) => {
            const scene = await createScene((host) => host.follow.set(true));
            scene.viewport.dispatchEvent(new Event('scrollend'));
            scene.fixture.componentInstance.rows.update((rows) =>
                rows.map((row) => (row.id === 'a' ? { ...row, height: 20 } : row)),
            );
            await scene.fixture.whenStable();
            if (intent === 'selectionchange') {
                const range = document.createRange();
                range.selectNodeContents(element(scene.content, '[data-message-id="d"]'));
                const selection = document.getSelection();
                selection?.removeAllRanges();
                selection?.addRange(range);
                document.dispatchEvent(new Event('selectionchange'));
            } else if (intent === 'keydown') {
                scene.viewport.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp' }));
            } else {
                scene.viewport.dispatchEvent(new Event(intent));
            }
            scene.viewport.scrollTop = scene.viewport.scrollHeight - scene.viewport.clientHeight;
            scene.viewport.dispatchEvent(new Event('scroll'));
            flushFrames();
            await scene.resize();
            const readingTop = scene.viewport.scrollTop;

            scene.fixture.componentInstance.rows.update((rows) =>
                rows.map((row) => (row.id === 'd' ? { ...row, height: row.height + 48 } : row)),
            );
            element(scene.content, '[data-message-id="d"] a').appendChild(document.createElement('strong'));
            await scene.render();

            expect(scene.viewport.scrollTop).toBe(readingTop);
            expect(scene.viewport.scrollTop).toBeLessThan(scene.viewport.scrollHeight - scene.viewport.clientHeight);
            document.getSelection()?.removeAllRanges();
        },
    );

    it.each([false, true])(
        'preserves position on prepend without double adjustment with native anchoring set to %s',
        async (nativeAnchoring) => {
            const scene = await createScene();
            await scene.userScroll(200);
            const originalOffset =
                element(scene.content, '[data-message-id="b"]').getBoundingClientRect().top - 100;
            scene.fixture.componentInstance.rows.update((rows) => [
                { id: 'history', height: 300, anchor: true },
                ...rows,
            ]);
            if (nativeAnchoring) {
                scene.viewport.scrollTop += 324;
            }
            await scene.render();
            expect(element(scene.content, '[data-message-id="b"]').getBoundingClientRect().top - 100).toBe(
                originalOffset,
            );
        },
    );

    it('holds position when an image above the visible row grows', async () => {
        const scene = await createScene();
        await scene.userScroll(250);
        const offset = element(scene.content, '[data-message-id="b"]').getBoundingClientRect().top - 100;
        scene.fixture.componentInstance.rows.update((rows) =>
            rows.map((row) => (row.id === 'a' ? { ...row, height: 400 } : row)),
        );
        await scene.resize();
        expect(element(scene.content, '[data-message-id="b"]').getBoundingClientRect().top - 100).toBe(
            offset,
        );
    });

    it.each([100, 1000])(
        'updates rich text in a history of %i rows without recalculating order',
        async (count) => {
            const scene = await createScene((host) => {
                host.initial.set('start');
                host.rows.set(
                    Array.from({ length: count }, (_, index) => ({ id: `message-${index}`, height: 100 })),
                );
            });
            await scene.userScroll(500);
            const readingRow = element(scene.content, '[data-message-id="message-4"]');
            const offset = readingRow.getBoundingClientRect().top - 100;
            const comparisons = vi.spyOn(Node.prototype, 'compareDocumentPosition');
            const membershipChecks = vi.spyOn(scene.content, 'contains');
            const traversedElements = vi.spyOn(TreeWalker.prototype, 'nextNode');
            const fragment = document.createElement('span');
            fragment.appendChild(document.createElement('strong')).textContent = 'Новый фрагмент';

            scene.fixture.componentInstance.rows.update((rows) =>
                rows.map((row, index) => (index === 0 ? { ...row, height: 300 } : row)),
            );
            element(scene.content, '[data-message-id="message-0"] a').appendChild(fragment);
            await scene.render();

            expect(readingRow.getBoundingClientRect().top - 100).toBe(offset);
            expect(scene.viewport.scrollTop).toBe(700);
            // The work budget scales with the small inserted subtree. Geometry still needs a fresh
            // read to keep the current reading position.
            expect(comparisons.mock.calls.length).toBeLessThanOrEqual(8);
            expect(membershipChecks.mock.calls.length).toBeLessThanOrEqual(8);
            expect(traversedElements.mock.calls.length).toBeLessThanOrEqual(8);
        },
    );

    it('preserves the actual order of 1,000 reordered rows without comparing DOM positions', async () => {
        const scene = await createScene((host) => {
            host.initial.set('start');
            host.preserve.set(false);
            host.showVisibility.set(true);
            host.rows.set(
                Array.from({ length: 1000 }, (_, index) => ({ id: `message-${index}`, height: 100 })),
            );
        });
        const comparisons = vi.spyOn(Node.prototype, 'compareDocumentPosition');

        scene.fixture.componentInstance.rows.update((rows) => [...rows].reverse());
        await scene.render();

        expect(scene.controller.visibility().visibleMessageIds).toEqual([
            'message-999',
            'message-998',
            'message-997',
        ]);
        expect(comparisons.mock.calls.length).toBeLessThanOrEqual(8);
    });

    it('tracks reordering and removal of wrappers around registered rows', async () => {
        const scene = await createScene((host) => {
            host.initial.set('start');
            host.preserve.set(false);
            host.showVisibility.set(true);
        });
        const firstGroup = document.createElement('section');
        const secondGroup = document.createElement('section');
        const first = element(scene.content, '[data-message-id="a"]');
        const second = element(scene.content, '[data-message-id="b"]');
        const third = element(scene.content, '[data-message-id="c"]');
        const fourth = element(scene.content, '[data-message-id="d"]');
        firstGroup.append(first, second);
        secondGroup.append(third, fourth);
        scene.content.insertBefore(firstGroup, scene.spacer);
        scene.content.insertBefore(secondGroup, scene.spacer);
        let order = [first, second, third, fourth];
        const heights = new Map([[first, 100], [second, 200], [third, 100], [fourth, 200]]);
        for (const row of order) {
            vi.mocked(row.getBoundingClientRect).mockImplementation(() => {
                let top = 16;
                for (const current of order) {
                    const height = heights.get(current) ?? 0;
                    if (current === row) {
                        return new DOMRect(0, 100 + top - scene.viewport.scrollTop, 400, height);
                    }
                    top += height + 24;
                }
                return new DOMRect();
            });
        }
        await scene.fixture.whenStable();
        flushFrames();

        order = [third, fourth, first, second];
        scene.content.insertBefore(secondGroup, firstGroup);
        await scene.fixture.whenStable();
        flushFrames();
        await scene.fixture.whenStable();
        expect(scene.controller.visibility().visibleMessageIds).toEqual(['c', 'd']);

        order = [first, second];
        secondGroup.remove();
        await scene.fixture.whenStable();
        flushFrames();
        await scene.fixture.whenStable();
        expect(scene.controller.visibility().visibleMessageIds).toEqual(['a', 'b']);
    });

    it('allows disabling position preservation on prepend', async () => {
        const scene = await createScene((host) => host.preserve.set(false));
        await scene.userScroll(200);
        scene.fixture.componentInstance.rows.update((rows) => [{ id: 'history', height: 300 }, ...rows]);
        await scene.render();
        expect(scene.viewport.scrollTop).toBe(200);
    });

    it('retains the command target when earlier rows change height', async () => {
        const scene = await createScene();
        scene.controller.scrollToMessage('c', { behavior: 'smooth' });
        await scene.render();
        const initialOffset =
            element(scene.content, '[data-message-id="c"]').getBoundingClientRect().top - 100;
        expect(initialOffset).toBe(16);
        scene.fixture.componentInstance.rows.update((rows) =>
            rows.map((row) => (row.id === 'a' ? { ...row, height: 320 } : row)),
        );
        await scene.resize();
        expect(element(scene.content, '[data-message-id="c"]').getBoundingClientRect().top - 100).toBe(16);
        scene.fixture.componentInstance.rows.update((rows) => [
            { id: 'older', height: 240, anchor: true },
            ...rows,
        ]);
        await scene.render();
        expect(element(scene.content, '[data-message-id="c"]').getBoundingClientRect().top - 100).toBe(16);
    });

    it('keeps a jump button from submitting its enclosing form', async () => {
        const scene = await createScene((host) => host.initial.set('start'));
        const button = element<HTMLButtonElement>(scene.fixture.nativeElement, '#end');
        const form = document.createElement('form');
        const submit = vi.fn((event: Event): void => event.preventDefault());
        form.addEventListener('submit', submit);
        button.before(form);
        form.append(button);
        button.click();
        await scene.render();
        expect(submit).not.toHaveBeenCalled();
        expect(scene.viewport.scrollTop).toBe(scene.end());
    });

    it('leaves focus and the reading position unchanged after a canceled click', async () => {
        const scene = await createScene((host) => host.initial.set('start'));
        const button = element<HTMLButtonElement>(scene.fixture.nativeElement, '#end');
        button.focus();
        scene.fixture.componentInstance.cancelJump.set(true);
        button.click();
        await scene.render();
        expect(scene.viewport.scrollTop).toBe(0);
        expect(document.activeElement).toBe(button);
    });

    it('resumes following from the end button and keeps focus in the reading area', async () => {
        const scene = await createScene((host) => host.follow.set(true));
        await scene.userScroll(0);
        const button = element<HTMLButtonElement>(scene.fixture.nativeElement, '#end');
        button.focus();
        button.click();
        await scene.render();
        expect(scene.viewport.scrollTop).toBe(scene.end());
        expect(document.activeElement).toBe(scene.viewport);
        expect(button.tabIndex).toBe(-1);
        scene.fixture.componentInstance.rows.update((rows) => [...rows, { id: 'new', height: 500 }]);
        await scene.render();
        expect(scene.viewport.scrollTop).toBe(scene.end());
    });

    it('uses last-anchor for a long conversation and the end for a short one', async () => {
        const scene = await createScene((host) => host.initial.set('last-anchor'));
        expect(element(scene.content, '[data-message-id="c"]').getBoundingClientRect().top - 100).toBe(80);
        scene.fixture.componentInstance.initial.set('end');
        scene.fixture.componentInstance.rows.set([{ id: 'short', height: 50, anchor: true }]);
        await scene.render();
        scene.fixture.componentInstance.initial.set('last-anchor');
        await scene.render();
        expect(scene.viewport.scrollTop).toBe(0);
    });

    it('respects the global scrollMargin and local overrides', async () => {
        const scene = await createScene((host) => host.margin.set(20));
        scene.controller.scrollToMessage('c', { behavior: 'instant' });
        await scene.render();
        expect(element(scene.content, '[data-message-id="c"]').getBoundingClientRect().top - 100).toBe(36);
        scene.controller.scrollToMessage('c', { behavior: 'instant', scrollMargin: 5 });
        await scene.render();
        expect(element(scene.content, '[data-message-id="c"]').getBoundingClientRect().top - 100).toBe(21);
    });

    it('disables smooth scrolling for prefers-reduced-motion', async () => {
        const scene = await createScene();
        vi.stubGlobal(
            'matchMedia',
            vi.fn(() => ({ matches: true })),
        );
        scene.controller.scrollToStart({ behavior: 'smooth' });
        expect(scene.viewport.scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'instant' });
        expect(scene.controller.autoscrolling()).toBe(false);
    });

    it('computes visible messages on subscription without measuring rows on regular scroll', async () => {
        const scene = await createScene();
        expect(scene.controller.visibility()).toEqual({ visibleMessageIds: [], currentAnchorId: null });
        scene.fixture.componentInstance.showVisibility.set(true);
        await scene.render();
        await scene.userScroll(360);
        expect(scene.controller.visibility()).toEqual({
            visibleMessageIds: ['c', 'd'],
            currentAnchorId: 'c',
        });
        const reads = vi.mocked(element(scene.content, '[data-message-id="a"]').getBoundingClientRect);
        const count = reads.mock.calls.length;
        await scene.userScroll(370);
        expect(reads.mock.calls.length).toBe(count);
        scene.fixture.componentInstance.showVisibility.set(false);
        await scene.render();
        expect(scene.controller.visibility()).toEqual({ visibleMessageIds: [], currentAnchorId: null });
    });

    it('releases observers, subscriptions, and pending frames after remounting', async () => {
        const listenerProbe = observeDomListeners(document, ['selectionchange', 'keydown']);
        const scene = await createScene();
        const viewportProbe = observeDomListeners(scene.viewport, ['scroll', 'wheel']);
        scene.fixture.componentInstance.mounted.set(false);
        await scene.fixture.whenStable();
        expect(TestResizeObserver.instances.every((observer) => observer.targets.size === 0)).toBe(true);
        expect(listenerProbe.remaining()).toEqual([]);
        expect(viewportProbe.remaining()).toEqual([]);
        expect(frames.size).toBe(0);
        scene.fixture.componentInstance.mounted.set(true);
        await scene.fixture.whenStable();
        scene.fixture.destroy();
        expect(TestResizeObserver.instances.every((observer) => observer.targets.size === 0)).toBe(true);
        expect(listenerProbe.remaining()).toEqual([]);
        expect(frames.size).toBe(0);
        expect(scene.controller.scrollToMessage('a')).toBe(false);
        listenerProbe.restore();
        viewportProbe.restore();
    });

    it('stops observing the previous history when Content changes in a mounted Viewport', async () => {
        const scene = await createScene();
        const observer = TestResizeObserver.instances.find((instance) => instance.targets.has(scene.content));
        if (!observer) throw new Error('Missing message history observer.');
        const nextContent = document.createElement('div');
        const nextSpacer = document.createElement('div');
        nextContent.append(nextSpacer);
        scene.viewport.append(nextContent);
        const detach = scene.controller.attachContent(nextContent, nextSpacer);
        await scene.fixture.whenStable();
        expect(observer.targets.has(scene.content)).toBe(false);
        expect(observer.targets.has(nextContent)).toBe(true);
        expect(observer.targets.has(scene.viewport)).toBe(true);

        detach();
        await scene.fixture.whenStable();
        expect(observer.targets.has(nextContent)).toBe(false);
    });

    it('avoids restoring the previous row when heights change during a smooth scroll to the start', async () => {
        const scene = await createScene();
        vi.mocked(scene.viewport.scrollTo).mockImplementation((options?: ScrollToOptions | number) => {
            if (typeof options === 'object' && options.behavior !== 'smooth') {
                scene.viewport.scrollTop = options.top ?? 0;
            }
        });
        scene.controller.scrollToStart({ behavior: 'smooth' });
        scene.viewport.dispatchEvent(new Event('scrollend'));
        vi.mocked(scene.viewport.scrollTo).mockClear();
        scene.viewport.scrollTop = 200;
        scene.viewport.dispatchEvent(new Event('scroll'));
        flushFrames();
        scene.fixture.componentInstance.rows.update((rows) =>
            rows.map((row) => (row.id === 'a' ? { ...row, height: 350 } : row)),
        );
        await scene.resize();
        expect(scene.viewport.scrollTo).not.toHaveBeenCalled();
        expect(scene.viewport.scrollTop).toBe(200);
        scene.viewport.scrollTop = 0;
        scene.viewport.dispatchEvent(new Event('scroll'));
        scene.viewport.dispatchEvent(new Event('scrollend'));
        flushFrames();
        expect(scene.controller.scrollable().start).toBe(false);
    });

    /**
     * A native Home animation can stop the button's smooth scroll before the destination.
     * Model its last offset and its early scrollend without waiting on wall-clock time.
     */
    it.each(['start', 'end'] as const)(
        'finishes an interrupted jump to the %s once movement stops',
        async (edge) => {
            const scene = await createScene();
            await scene.userScroll(200);
            const scroll = vi.mocked(scene.viewport.scrollTo).mockClear();
            scroll.mockImplementationOnce(() => undefined);
            const target = edge === 'end' ? scene.end() : 0;
            const stopped = edge === 'end' ? target - 90 : 90;

            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            try {
                if (edge === 'end') {
                    scene.controller.scrollToEnd();
                } else {
                    scene.controller.scrollToStart();
                }

                vi.advanceTimersByTime(120);
                scene.viewport.scrollTop = stopped;
                scene.viewport.dispatchEvent(new Event('scroll'));
                scene.viewport.dispatchEvent(new Event('scrollend'));
                vi.advanceTimersByTime(120);
                expect(scene.viewport.scrollTop).toBe(stopped);
                vi.advanceTimersByTime(500);
                flushFrames();
            } finally {
                vi.useRealTimers();
            }
            await scene.fixture.whenStable();
            expect(scene.viewport.scrollTop).toBe(target);
            expect(scroll).toHaveBeenCalledTimes(2);
            expect(scene.controller.autoscrolling()).toBe(false);
        },
    );

    /**
     * A user gesture wins over the quiet-period fallback even if the browser sends a
     * scrollend for the earlier animation after the viewport has changed hands.
     */
    it('leaves an interrupted jump where the reader moves it', async () => {
        const scene = await createScene((host) => host.initial.set('start'));
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        try {
            vi.mocked(scene.viewport.scrollTo).mockImplementationOnce(() => undefined);
            scene.controller.scrollToEnd();
            scene.viewport.scrollTop = 140;
            scene.viewport.dispatchEvent(new Event('scroll'));
            scene.viewport.dispatchEvent(new WheelEvent('wheel', { deltaY: -60 }));
            scene.viewport.scrollTop = 80;
            scene.viewport.dispatchEvent(new Event('scroll'));
            scene.viewport.dispatchEvent(new Event('scrollend'));
            vi.advanceTimersByTime(500);
            flushFrames();
        } finally {
            vi.useRealTimers();
        }
        await scene.fixture.whenStable();
        expect(scene.viewport.scrollTop).toBe(80);
        expect(scene.controller.autoscrolling()).toBe(false);
    });

    it('refines the end target during smooth scrolling without jumping to restore position', async () => {
        const scene = await createScene((host) => host.initial.set('start'));
        vi.mocked(scene.viewport.scrollTo).mockImplementation(() => undefined);
        scene.controller.scrollToEnd({ behavior: 'smooth' });
        vi.mocked(scene.viewport.scrollTo).mockClear();
        scene.viewport.scrollTop = 100;
        scene.viewport.dispatchEvent(new Event('scroll'));
        flushFrames();
        scene.fixture.componentInstance.rows.update((rows) =>
            rows.map((row) => (row.id === 'd' ? { ...row, height: 500 } : row)),
        );
        await scene.resize();
        expect(scene.viewport.scrollTo).toHaveBeenLastCalledWith({ top: scene.end(), behavior: 'smooth' });
        expect(
            vi
                .mocked(scene.viewport.scrollTo)
                .mock.calls.every(
                    ([options]: readonly unknown[]) =>
                        typeof options === 'object' &&
                        options !== null &&
                        'behavior' in options &&
                        options.behavior === 'smooth',
                ),
        ).toBe(true);
    });

    it('cancels an earlier scroll by ID when the initial position changes', async () => {
        const scene = await createScene();
        scene.controller.scrollToMessage('c', { behavior: 'instant' });
        await scene.render();
        scene.fixture.componentInstance.initial.set('start');
        await scene.render();
        await scene.resize();
        expect(scene.viewport.scrollTop).toBe(0);
    });

    it('stops following during find-in-page even when focus is outside the feed', async () => {
        const scene = await createScene((host) => host.follow.set(true));
        const top = scene.viewport.scrollTop;
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', metaKey: true }));
        scene.fixture.componentInstance.rows.update((rows) => [...rows, { id: 'added', height: 200 }]);
        await scene.render();
        expect(scene.viewport.scrollTop).toBe(top);
    });

    it('creates no DOM observers or animation frames on the server', async () => {
        TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
        const fixture = TestBed.createComponent(ScrollerHost);
        await fixture.whenStable();
        expect(TestResizeObserver.instances).toHaveLength(0);
        expect(frames.size).toBe(0);
    });
});

describe('Message Scroller geometry', () => {
    const viewport = { height: 300, paddingStart: 16, paddingEnd: 24, contentBottom: 1000, gap: 24 };
    const row = { top: 500, bottom: 600 };

    it.each([
        ['start', 474],
        ['center', 394],
        ['end', 334],
    ] as const)('aligns the row to %s with margins', (align, expected) => {
        expect(messageScrollTop(row, viewport, 0, align, 10)).toBe(expected);
    });

    it('keeps a fully visible message in place for nearest alignment', () => {
        expect(messageScrollTop(row, viewport, 350, 'nearest', 0)).toBe(350);
        expect(messageScrollTop(row, viewport, 700, 'nearest', 0)).toBe(484);
        expect(messageScrollTop(row, viewport, 0, 'nearest', 0)).toBe(324);
    });

    it('handles empty history and row boundaries in binary search', () => {
        expect(firstVisibleRow([], 0)).toBe(0);
    });
});

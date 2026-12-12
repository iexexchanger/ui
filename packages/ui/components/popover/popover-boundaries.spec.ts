import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiPopoverComponent,
    UiPopoverContentComponent,
    UiPopoverTriggerDirective,
} from '@ui/components/popover';
import {
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogTriggerDirective,
} from '@ui/components/dialog';

/**
 * Nest three Popover levels that CDK renders as sibling portals. External controls let the test
 * close an ancestor without clicking the child's backdrop.
 */
@Component({
    imports: [UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective],
    template: `
        @if (rendered()) {
            <ui-popover [(open)]="parent" [backdrop]="backdrop()">
                <button id="boundary-parent" uiPopoverTrigger>Родитель</button>
                <ui-popover-content scrollStrategy="close" aria-label="Родитель">
                    <ui-popover [(open)]="child">
                        <button id="boundary-child" uiPopoverTrigger>Ребёнок</button>
                        <ui-popover-content aria-label="Ребёнок">
                            <div id="boundary-child-scroller" style="overflow:auto;height:100px">
                                <ui-popover [(open)]="grandchild">
                                    <button id="boundary-grandchild" uiPopoverTrigger>Внук</button>
                                    <ui-popover-content aria-label="Внук">
                                        <div id="boundary-grandchild-scroller">
                                            <button id="boundary-action">Действие</button>
                                        </div>
                                    </ui-popover-content>
                                </ui-popover>
                            </div>
                        </ui-popover-content>
                    </ui-popover>
                </ui-popover-content>
            </ui-popover>
        }
        <div id="boundary-external-scroller"></div>
        <button id="boundary-external">Снаружи</button>
    `,
})
class NestedPopoverBoundariesHost {
    readonly parent = signal(false);
    readonly child = signal(false);
    readonly grandchild = signal(false);
    readonly backdrop = signal(false);
    readonly rendered = signal(true);
}

/**
 * Distinguish DOM order from native tab order and keep an element after the trigger.
 */
@Component({
    imports: [UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective],
    template: `
        <ui-popover [(open)]="opened">
            <button id="boundary-order-trigger" uiPopoverTrigger>Порядок фокуса</button>
            <ui-popover-content>
                <button id="boundary-two" tabindex="2">Два</button>
                <button id="boundary-one" tabindex="1">Один</button>
                <button id="boundary-zero">Ноль</button>
            </ui-popover-content>
        </ui-popover>
        <button id="boundary-after">После</button>
    `,
})
class OrderedPopoverBoundariesHost {
    readonly opened = signal(false);
}

/**
 * Place an independent dialog between the logical scopes of two Popovers. Angular DI remains
 * nested, but the dialog manages its own focus and lifetime.
 */
@Component({
    imports: [
        UiPopoverComponent,
        UiPopoverContentComponent,
        UiPopoverTriggerDirective,
        UiDialogComponent,
        UiDialogContentComponent,
        UiDialogTriggerDirective,
    ],
    template: `
        <ui-popover [(open)]="parent">
            <button id="boundary-independent-parent" uiPopoverTrigger>Родитель</button>
            <ui-popover-content>
                <ui-dialog [(open)]="dialog">
                    <button id="boundary-independent-dialog" uiDialogTrigger>Окно</button>
                    <ui-dialog-content [showCloseButton]="false">
                        <ui-popover [(open)]="child">
                            <button id="boundary-independent-child" uiPopoverTrigger>
                                Ребёнок окна
                            </button>
                            <ui-popover-content>
                                <button id="boundary-independent-action">Действие окна</button>
                            </ui-popover-content>
                        </ui-popover>
                    </ui-dialog-content>
                </ui-dialog>
            </ui-popover-content>
        </ui-popover>
    `,
})
class IndependentPopoverBoundariesHost {
    readonly parent = signal(false);
    readonly dialog = signal(false);
    readonly child = signal(false);
}

/**
 * Find a component part even after it moves into a CDK portal.
 *
 * @param selector Selector for the required HTML element.
 * @throws If the component did not create the expected part.
 */
function boundaryElement(selector: string): HTMLElement {
    const element = document.querySelector<HTMLElement>(selector);
    if (!element) throw new Error(`No Popover element matches ${selector}.`);
    return element;
}

/**
 * Dispatch a key to the actual handlers so the test can check whether native Tab navigation was
 * canceled.
 */
function boundaryKey(element: HTMLElement, key: string, shiftKey = false): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true });
    element.dispatchEvent(event);
    return event;
}

beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue({
        length: 1,
        0: new DOMRect(0, 0, 100, 40),
        item: (index: number): DOMRect | null => (index === 0 ? new DOMRect(0, 0, 100, 40) : null),
        *[Symbol.iterator](): ArrayIterator<DOMRect> {
            yield new DOMRect(0, 0, 100, 40);
        },
    });
});
afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.useRealTimers();
});

describe('Popover boundaries for logical child portals', () => {
    it('preserves the child portal and its focus when the open ancestor changes its backdrop', async () => {
        const fixture = TestBed.createComponent(NestedPopoverBoundariesHost);
        await fixture.whenStable();
        boundaryElement('#boundary-parent').click();
        await fixture.whenStable();
        boundaryElement('#boundary-child').click();
        await fixture.whenStable();
        const trigger = boundaryElement('#boundary-grandchild');
        trigger.focus();
        fixture.componentInstance.backdrop.set(true);
        await fixture.whenStable();
        expect(fixture.componentInstance.parent()).toBe(true);
        expect(fixture.componentInstance.child()).toBe(true);
        expect(document.activeElement).toBe(trigger);
    });

    it('keeps an independent Dialog and its Popover open when the ancestor closes', async () => {
        vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
        const fixture = TestBed.createComponent(IndependentPopoverBoundariesHost);
        await fixture.whenStable();
        boundaryElement('#boundary-independent-parent').click();
        await fixture.whenStable();
        boundaryElement('#boundary-independent-dialog').click();
        await fixture.whenStable();
        boundaryElement('#boundary-independent-child').click();
        await fixture.whenStable();
        const action = boundaryElement('#boundary-independent-action');
        action.focus();
        fixture.componentInstance.parent.set(false);
        await fixture.whenStable();
        expect(fixture.componentInstance.dialog()).toBe(true);
        expect(fixture.componentInstance.child()).toBe(true);
        expect(document.activeElement).toBe(action);
    });

    it.each(['child', 'grandchild'] as const)(
        'keeps the parent with scrollStrategy=close open when scrolling %s',
        async (level) => {
            const fixture = TestBed.createComponent(NestedPopoverBoundariesHost);
            await fixture.whenStable();
            boundaryElement('#boundary-parent').click();
            await fixture.whenStable();
            boundaryElement('#boundary-child').click();
            await fixture.whenStable();
            if (level === 'grandchild') {
                boundaryElement('#boundary-grandchild').click();
                await fixture.whenStable();
            }
            boundaryElement(`#boundary-${level}-scroller`).dispatchEvent(new Event('scroll'));
            await fixture.whenStable();
            expect(fixture.componentInstance.parent()).toBe(true);
            expect(fixture.componentInstance.child()).toBe(true);
            expect(fixture.componentInstance.grandchild()).toBe(level === 'grandchild');
        },
    );

    it.each(['imperative', 'outside-scroll'] as const)(
        'closes child panels and restores parent focus when the ancestor closes via %s',
        async (reason) => {
            const fixture = TestBed.createComponent(NestedPopoverBoundariesHost);
            await fixture.whenStable();
            boundaryElement('#boundary-parent').click();
            await fixture.whenStable();
            boundaryElement('#boundary-child').click();
            await fixture.whenStable();
            boundaryElement('#boundary-grandchild').click();
            await fixture.whenStable();
            expect(document.activeElement).toBe(boundaryElement('#boundary-action'));
            if (reason === 'imperative') fixture.componentInstance.parent.set(false);
            else boundaryElement('#boundary-external-scroller').dispatchEvent(new Event('scroll'));
            await fixture.whenStable();
            expect(fixture.componentInstance.parent()).toBe(false);
            expect(fixture.componentInstance.child()).toBe(false);
            expect(fixture.componentInstance.grandchild()).toBe(false);
            expect(document.activeElement).toBe(boundaryElement('#boundary-parent'));
            expect(
                document.querySelectorAll('[data-slot="popover-content"][data-state="open"]'),
            ).toHaveLength(0);
        },
    );

    it('releases all child portals on ancestor teardown without moving external focus', async () => {
        const fixture = TestBed.createComponent(NestedPopoverBoundariesHost);
        await fixture.whenStable();
        boundaryElement('#boundary-parent').click();
        await fixture.whenStable();
        boundaryElement('#boundary-child').click();
        await fixture.whenStable();
        boundaryElement('#boundary-external').focus();
        await fixture.whenStable();
        fixture.componentInstance.rendered.set(false);
        await fixture.whenStable();
        expect(document.querySelectorAll('[data-slot="popover-content"]')).toHaveLength(0);
        expect(document.activeElement).toBe(boundaryElement('#boundary-external'));
    });

    it('removes focused child portals when an open ancestor is destroyed', async () => {
        const fixture = TestBed.createComponent(NestedPopoverBoundariesHost);
        await fixture.whenStable();
        boundaryElement('#boundary-parent').click();
        await fixture.whenStable();
        boundaryElement('#boundary-child').click();
        await fixture.whenStable();
        boundaryElement('#boundary-grandchild').click();
        await fixture.whenStable();
        expect(document.activeElement).toBe(boundaryElement('#boundary-action'));
        fixture.componentInstance.rendered.set(false);
        await fixture.whenStable();
        expect(document.querySelectorAll('[data-slot="popover-content"]')).toHaveLength(0);
    });

    it('requires an open ancestor before opening a child and allows reopening afterward', async () => {
        const fixture = TestBed.createComponent(NestedPopoverBoundariesHost);
        await fixture.whenStable();
        boundaryElement('#boundary-parent').click();
        await fixture.whenStable();
        boundaryElement('#boundary-child').click();
        await fixture.whenStable();
        fixture.componentInstance.parent.set(false);
        await fixture.whenStable();
        fixture.componentInstance.child.set(true);
        await fixture.whenStable();
        expect(fixture.componentInstance.child()).toBe(false);
        fixture.componentInstance.parent.set(true);
        await fixture.whenStable();
        boundaryElement('#boundary-child').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.parent()).toBe(true);
        expect(fixture.componentInstance.child()).toBe(true);
    });

    it('closes only the top child panel on one backdrop click', async () => {
        const fixture = TestBed.createComponent(NestedPopoverBoundariesHost);
        fixture.componentInstance.backdrop.set(true);
        await fixture.whenStable();
        boundaryElement('#boundary-parent').click();
        await fixture.whenStable();
        boundaryElement('#boundary-child').click();
        await fixture.whenStable();
        boundaryElement('.ui-popover-backdrop').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.child()).toBe(false);
        expect(fixture.componentInstance.parent()).toBe(true);
    });
});

describe('Popover native tab order with positive tabindex', () => {
    it('uses tabindex to select the first element regardless of DOM order', async () => {
        const fixture = TestBed.createComponent(OrderedPopoverBoundariesHost);
        await fixture.whenStable();
        boundaryElement('#boundary-order-trigger').click();
        await fixture.whenStable();
        expect(document.activeElement).toBe(boundaryElement('#boundary-one'));
    });

    it('leaves Shift+Tab native at tabindex=2 and returns focus to the trigger at tabindex=1', async () => {
        const fixture = TestBed.createComponent(OrderedPopoverBoundariesHost);
        await fixture.whenStable();
        boundaryElement('#boundary-order-trigger').click();
        await fixture.whenStable();
        boundaryElement('#boundary-two').focus();
        const inner = boundaryKey(boundaryElement('#boundary-two'), 'Tab', true);
        await fixture.whenStable();
        expect(inner.defaultPrevented).toBe(false);
        expect(fixture.componentInstance.opened()).toBe(true);
        boundaryElement('#boundary-one').focus();
        const edge = boundaryKey(boundaryElement('#boundary-one'), 'Tab', true);
        await fixture.whenStable();
        expect(edge.defaultPrevented).toBe(true);
        expect(fixture.componentInstance.opened()).toBe(false);
        expect(document.activeElement).toBe(boundaryElement('#boundary-order-trigger'));
    });
});

import { Component, DestroyRef, Directive, inject, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { EventPhase } from '@angular/core/primitives/event-dispatch';
import { By } from '@angular/platform-browser';
import {
    UiResponsiveOverlayComponent,
    UiResponsiveOverlayContentDirective,
    UiResponsiveOverlayTriggerDirective,
} from '@ui/components/responsive-overlay';
import { UiViewportService } from '@ui/core/viewport';
import { UiDrawerCloseDirective } from '@ui/components/drawer';

/**
 * Observe projected content lifecycle without inspecting Angular's private views.
 */
@Directive({ selector: '[watchResponsiveContent]' })
class ContentProbe {
    static mounts = 0;
    static releases = 0;

    /**
     * Track creation and destruction of the Angular view in the portal.
     */
    constructor() {
        ContentProbe.mounts++;
        inject(DestroyRef).onDestroy(() => ContentProbe.releases++);
    }
}

/**
 * Use a controlled panel with one native trigger and an editable value owned by a form outside the
 * switching view.
 */
@Component({
    imports: [
        UiResponsiveOverlayComponent,
        UiResponsiveOverlayContentDirective,
        UiResponsiveOverlayTriggerDirective,
        UiDrawerCloseDirective,
        ContentProbe,
    ],
    template: `
        <ui-responsive-overlay
            [open]="opened()"
            [widthSource]="source()"
            (openChange)="changed($event)"
            [breakpoint]="1024"
            panelLabel="Фильтры"
        >
            <button uiResponsiveOverlayTrigger (click)="handleTrigger($event)">
                Фильтры
            </button>
            <ng-template uiResponsiveOverlayContent let-mode>
                <button watchResponsiveContent>Первое действие</button>
                @if (mode === 'drawer') {
                    <button uiDrawerClose>Закрыть</button>
                }
                <input
                    data-responsive-focus="поиск"
                    [value]="query()"
                    (input)="query.set(search.value)"
                    #search
                />
                <output>{{ mode }}</output>
            </ng-template>
        </ui-responsive-overlay>
    `,
})
class ResponsiveOverlayHost {
    readonly opened = signal(false);
    readonly source = signal<'viewport' | 'container'>('viewport');
    readonly query = signal('Исходное значение');
    readonly cancelled = signal(false);
    readonly changes: boolean[] = [];
    /**
     * Cancel the consumer click before opening the panel when the scenario calls for it.
     */
    handleTrigger(event: MouseEvent): void {
        if (this.cancelled()) event.preventDefault();
    }

    /**
     * Record model events to distinguish a presentation change from a close.
     */
    changed(value: boolean): void {
        this.changes.push(value);
        this.opened.set(value);
    }
}

/**
 * Find an actual portal element and report missing DOM nodes explicitly.
 */
function required<T extends HTMLElement = HTMLElement>(selector: string): T {
    const element = document.querySelector<T>(selector);
    if (!element) throw new Error(`No element matches ${selector}.`);
    return element;
}

/**
 * Pass the replay flag to Angular handlers. A regular dispatchEvent would also invoke native
 * listeners and activate the button twice.
 *
 * @param fixture Test page after handler registration.
 * @returns The event whose final cancellation state is under test.
 */
function replayClick(fixture: ComponentFixture<ResponsiveOverlayHost>): MouseEvent {
    const trigger = fixture.debugElement.query(By.directive(UiResponsiveOverlayTriggerDirective));
    const event = new MouseEvent('click', { cancelable: true, bubbles: true });
    Object.defineProperty(event, 'eventPhase', { value: EventPhase.REPLAY });
    trigger.triggerEventHandler('click', event);
    return event;
}

describe('Responsive Overlay', () => {
    const width = signal(1280);
    beforeEach(() => {
        width.set(1280);
        ContentProbe.mounts = 0;
        ContentProbe.releases = 0;
        TestBed.configureTestingModule({
            providers: [{ provide: UiViewportService, useValue: { width } }],
        });
        // jsdom does not measure layout, but Popover checks whether the focus target is actually
        // visible.
        const rect = new DOMRect(0, 0, 100, 30);
        vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue({
            0: rect,
            length: 1,
            item: (index: number) => (index === 0 ? rect : null),
            [Symbol.iterator](): ArrayIterator<DOMRect> {
                return [rect].values();
            },
        });
        vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
    });
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('honors native click cancellation by the trigger handler', async () => {
        const fixture = TestBed.createComponent(ResponsiveOverlayHost);
        fixture.componentInstance.cancelled.set(true);
        await fixture.whenStable();
        const trigger = required<HTMLButtonElement>('button[uiResponsiveOverlayTrigger]');
        trigger.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.changes).toEqual([]);
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });

    it.each([false, true])('respects %s cancellation when replaying a click after hydration', async (cancel) => {
        const fixture = TestBed.createComponent(ResponsiveOverlayHost);
        fixture.componentInstance.cancelled.set(cancel);
        await fixture.whenStable();
        const event = replayClick(fixture);
        await fixture.whenStable();
        expect(event.defaultPrevented).toBe(cancel);
        expect(fixture.componentInstance.changes).toEqual(cancel ? [] : [true]);
    });

    it('skips replayed activation if the consumer immediately disables the button', async () => {
        const fixture = TestBed.createComponent(ResponsiveOverlayHost);
        await fixture.whenStable();
        const button = required<HTMLButtonElement>('button[uiResponsiveOverlayTrigger]');
        vi.spyOn(fixture.componentInstance, 'handleTrigger').mockImplementation(() => {
            button.disabled = true;
        });
        replayClick(fixture);
        await fixture.whenStable();
        expect(button.disabled).toBe(true);
        expect(fixture.componentInstance.changes).toEqual([]);
    });

    it('cancels deferred activation when the trigger is destroyed during the same event', async () => {
        const fixture = TestBed.createComponent(ResponsiveOverlayHost);
        await fixture.whenStable();
        const instance = fixture.componentInstance;
        replayClick(fixture);
        fixture.destroy();
        await fixture.whenStable();
        expect(instance.changes).toEqual([]);
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });

    it.each(['disabled', 'aria-disabled'])(
        'blocks clicks when %s and opens the panel once after reenabling',
        async (attribute) => {
            const fixture = TestBed.createComponent(ResponsiveOverlayHost);
            await fixture.whenStable();
            const trigger = required<HTMLButtonElement>('button[uiResponsiveOverlayTrigger]');
            trigger.setAttribute(attribute, 'true');
            const click = new MouseEvent('click', { bubbles: true, cancelable: true });
            trigger.dispatchEvent(click);
            await fixture.whenStable();
            expect(click.defaultPrevented).toBe(true);
            expect(fixture.componentInstance.changes).toEqual([]);
            expect(document.querySelector('[role="dialog"]')).toBeNull();

            trigger.removeAttribute(attribute);
            trigger.click();
            await fixture.whenStable();
            expect(fixture.componentInstance.changes).toEqual([true]);
            expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
        },
    );

    it('waits until first open to create content even if the viewport width changes while closed', async () => {
        const fixture = TestBed.createComponent(ResponsiveOverlayHost);
        await fixture.whenStable();
        width.set(600);
        await fixture.whenStable();
        expect(ContentProbe.mounts).toBe(0);
        fixture.componentInstance.opened.set(true);
        await fixture.whenStable();
        expect(ContentProbe.mounts).toBe(1);
    });

    it.each([600, 1280])('releases the template on close and recreates it at width %s', async size => {
        width.set(size);
        const fixture = TestBed.createComponent(ResponsiveOverlayHost);
        fixture.componentInstance.opened.set(true);
        await fixture.whenStable();
        expect(ContentProbe.mounts).toBe(1);

        fixture.componentInstance.opened.set(false);
        await fixture.whenStable();
        await vi.waitFor(() => expect(ContentProbe.releases).toBe(1));
        fixture.componentInstance.opened.set(true);
        await fixture.whenStable();
        expect(ContentProbe.mounts).toBe(2);
        expect(fixture.componentInstance.changes).toEqual([]);
    });

    it('closes Drawer through a directive in a custom template and returns focus to the single button', async () => {
        width.set(600);
        const fixture = TestBed.createComponent(ResponsiveOverlayHost);
        await fixture.whenStable();
        const trigger = required<HTMLButtonElement>('button[uiResponsiveOverlayTrigger]');
        trigger.focus();
        trigger.click();
        await fixture.whenStable();
        const close = required<HTMLButtonElement>('[role="dialog"] [uiDrawerClose]');
        close.focus();
        close.click();
        await fixture.whenStable();
        vi.advanceTimersToNextFrame();
        vi.advanceTimersToNextFrame();
        await fixture.whenStable();
        expect(fixture.componentInstance.changes).toEqual([true, false]);
        expect(document.activeElement).toBe(trigger);
    });

    it('opens one Popover at the breakpoint and a Drawer below it while retaining the button and model', async () => {
        const fixture = TestBed.createComponent(ResponsiveOverlayHost);
        width.set(1024);
        await fixture.whenStable();
        const trigger = required<HTMLButtonElement>('button[uiResponsiveOverlayTrigger]');
        trigger.focus();
        trigger.click();
        await fixture.whenStable();
        expect(required('[role="dialog"] output').textContent).toBe('popover');

        width.set(1023);
        await fixture.whenStable();
        expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
        expect(required('[role="dialog"] output').textContent).toBe('drawer');
        expect(required('button[uiResponsiveOverlayTrigger]')).toBe(trigger);
        expect(trigger.getAttribute('aria-controls')).toBe(required('[role="dialog"]').id);
        expect(fixture.componentInstance.changes).toEqual([true]);
    });

    it('uses the enclosing column instead of the viewport when requested', async () => {
        TestBed.overrideTemplate(
            ResponsiveOverlayHost,
            `
                <section>
                    <ui-responsive-overlay widthSource="container" [open]="true" panelLabel="Filter">
                        <button uiResponsiveOverlayTrigger>Filter</button>
                        <ng-template uiResponsiveOverlayContent let-mode>
                            <output>{{ mode }}</output>
                        </ng-template>
                    </ui-responsive-overlay>
                </section>
            `,
        );
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(340);
        const fixture = TestBed.createComponent(ResponsiveOverlayHost);
        await fixture.whenStable();
        expect(required('[role="dialog"] output').textContent).toBe('drawer');
        expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
    });

    it('keeps the draft and caret while switching width source on an open overlay', async () => {
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(340);
        const fixture = TestBed.createComponent(ResponsiveOverlayHost);
        fixture.componentInstance.opened.set(true);
        await fixture.whenStable();
        const field = required<HTMLInputElement>('[role="dialog"] input');
        field.focus();
        field.setSelectionRange(2, 6, 'backward');
        fixture.componentInstance.source.set('container');
        await fixture.whenStable();
        vi.advanceTimersToNextFrame();
        vi.advanceTimersToNextFrame();
        await fixture.whenStable();
        expect(fixture.componentInstance.changes).toEqual([]);
        expect(required('[role="dialog"] output').textContent).toBe('drawer');
        const replacement = required<HTMLInputElement>('[role="dialog"] input');
        expect(document.activeElement).toBe(replacement);
        expect([replacement.selectionStart, replacement.selectionEnd]).toEqual([2, 6]);
    });

    it('transfers field focus and selection in both directions as width changes', async () => {
        const fixture = TestBed.createComponent(ResponsiveOverlayHost);
        fixture.componentInstance.opened.set(true);
        await fixture.whenStable();
        const field = required<HTMLInputElement>('[role="dialog"] input');
        field.focus();
        field.setSelectionRange(2, 6, 'backward');
        for (const newWidth of [640, 1200]) {
            width.set(newWidth);
            await fixture.whenStable();
            vi.advanceTimersToNextFrame();
            vi.advanceTimersToNextFrame();
            await fixture.whenStable();
            const replacement = required<HTMLInputElement>('[role="dialog"] input');
            expect(document.activeElement).toBe(replacement);
            expect([
                replacement.selectionStart,
                replacement.selectionEnd,
                replacement.selectionDirection,
            ]).toEqual([2, 6, 'backward']);
        }
        expect(fixture.componentInstance.changes).toEqual([]);
    });
});

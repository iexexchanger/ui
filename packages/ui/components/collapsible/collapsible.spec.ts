import { Component, signal, ViewChild } from '@angular/core';
import type { OnDestroy, OnInit } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiCollapsibleComponent,
    UiCollapsibleContentComponent,
    UiCollapsibleTriggerDirective,
} from '@ui/components/collapsible';
import type { UiCollapsibleChangeEvent } from '@ui/components/collapsible';

/**
 * Track creation and destruction of the lazy view. Reset the counters before creating each test
 * component.
 */
@Component({ selector: 'test-lifecycle', template: '<input aria-label="Вложенное поле" />' })
class LifecycleProbe implements OnInit, OnDestroy {
    readonly name = 'panel';
    static created: string[] = [];
    static destroyed: string[] = [];

    /**
     * Record actual Angular component creation inside the lazy panel instead of inferring it from
     * text.
     */
    ngOnInit(): void {
        LifecycleProbe.created.push(this.name);
    }

    /**
     * Track destruction on close and fixture teardown to distinguish keepMounted from view removal.
     */
    ngOnDestroy(): void {
        LifecycleProbe.destroyed.push(this.name);
    }
}

/**
 * Exercise controlled and local state with multiple triggers. Change inputs on the same root to
 * catch conflicting host bindings.
 */
@Component({
    imports: [
        UiButtonComponent,
        UiCollapsibleComponent,
        UiCollapsibleContentComponent,
        UiCollapsibleTriggerDirective,
        LifecycleProbe,
    ],
    template: `
        <ui-collapsible
            #root
            [open]="externalOpen()"
            [defaultOpen]="initialOpen()"
            [disabled]="rootDisabled()"
            (openChange)="changed($event)"
            (openChangeDetails)="changing($event)"
        >
            <button uiCollapsibleTrigger id="plain" (click)="consumerClick($event)">Открыть</button>
            <button
                uiButton
                uiCollapsibleTrigger
                id="styled"
                [disabled]="triggerDisabled()"
                (click)="clicks.set(clicks() + 1)"
            >
                Вторая кнопка
            </button>
            <div uiCollapsibleTrigger id="custom"><span>Пользовательская кнопка</span></div>
            <a uiCollapsibleTrigger id="anchor" href="#elsewhere">Ссылка как кнопка</a>
            <ui-collapsible-content
                [id]="panelId()"
                [keepMounted]="keep()"
                [hiddenUntilFound]="findable()"
                [class]="panelClasses()"
                [style.transition-property]="duration() ? 'height' : 'none'"
                [style.transition-duration]="duration()"
            >
                    <ng-template><test-lifecycle /></ng-template>
            </ui-collapsible-content>
        </ui-collapsible>
    `,
})
class CollapsibleTestHost {
    @ViewChild('root', { static: true }) private rootComponent: UiCollapsibleComponent | undefined;
    readonly externalOpen = signal<boolean | null>(null);
    readonly initialOpen = signal(false);
    readonly rootDisabled = signal(false);
    readonly triggerDisabled = signal(false);
    readonly panelId = signal('panel');
    readonly keep = signal(false);
    readonly findable = signal(false);
    readonly panelClasses = signal('');
    readonly duration = signal('');
    readonly clicks = signal(0);
    readonly preventClick = signal(false);
    readonly cancelChange = signal(false);
    readonly acceptControlled = signal(false);
    readonly changes: boolean[] = [];
    readonly details: UiCollapsibleChangeEvent[] = [];

    /**
     * Retrieve the template root after creation. The decorator supports JIT tests without signal
     * query transforms.
     */
    root(): UiCollapsibleComponent {
        if (!this.rootComponent) {
            throw new Error('The Collapsible fixture root is not ready.');
        }
        return this.rootComponent;
    }

    /**
     * Record the request and optionally accept the controlled value. The event alone must leave
     * root state unchanged.
     */
    changed(open: boolean): void {
        this.changes.push(open);
        if (this.acceptControlled()) {
            this.externalOpen.set(open);
        }
    }

    /**
     * Veto the selected request before open changes and record its details. This cancellation path
     * is independent of native preventDefault.
     */
    changing(event: UiCollapsibleChangeEvent): void {
        this.details.push(event);
        if (this.cancelChange()) {
            event.cancel();
        }
    }

    /**
     * Model a consumer that cancels the default button action. Directive order in the template must
     * not affect cancellation.
     */
    consumerClick(event: MouseEvent): void {
        this.clicks.update((count) => count + 1);
        if (this.preventClick()) {
            event.preventDefault();
        }
    }
}

/**
 * Keep two independent panels mounted. The outer root must ignore clicks on the inner trigger.
 */
@Component({
    imports: [UiCollapsibleComponent, UiCollapsibleContentComponent, UiCollapsibleTriggerDirective],
    template: `
        <ui-collapsible defaultOpen>
            <button uiCollapsibleTrigger id="outer">Внешняя панель</button>
            <ui-collapsible-content keepMounted>
                <ui-collapsible>
                    <button uiCollapsibleTrigger id="inner">Внутренняя панель</button>
                    <ui-collapsible-content><p>Вложенный текст</p></ui-collapsible-content>
                </ui-collapsible>
            </ui-collapsible-content>
        </ui-collapsible>
    `,
})
class NestedCollapsibleHost {}

/**
 * Find a required consumer element in either fixture and fail explicitly if missing.
 */
function findElement<T>(fixture: ComponentFixture<T>, selector: string): HTMLElement {
    const element = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(selector);
    if (!element) {
        throw new Error(`No Collapsible element matches ${selector}.`);
    }
    return element;
}

/**
 * Dispatch a bubbling, cancelable keyboard event and return it to check whether Space scrolling was
 * prevented.
 */
function press(element: HTMLElement, type: 'keydown' | 'keyup', key: string, repeat = false): KeyboardEvent {
    const event = new KeyboardEvent(type, { key, repeat, bubbles: true, cancelable: true });
    element.dispatchEvent(event);
    return event;
}

/**
 * Wait for the short CSS transition without browser layout. Avoid fake timers that interfere with
 * zoneless scheduling and fixture.whenStable.
 */
async function delay(milliseconds: number): Promise<void> {
    await new Promise<void>((resolve) => setTimeout(resolve, milliseconds));
}

describe('Collapsible state, accessibility, and lifecycle', () => {
    beforeEach(() => {
        LifecycleProbe.created = [];
        LifecycleProbe.destroyed = [];
    });
    afterEach(() => TestBed.resetTestingModule());

    it('starts closed without mounting lazy content or leaving a broken ARIA reference', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        await fixture.whenStable();
        expect(findElement(fixture, '#plain').getAttribute('aria-expanded')).toBe('false');
        expect(findElement(fixture, '#plain').getAttribute('aria-controls')).toBeNull();
        expect(findElement(fixture, '#plain').getAttribute('type')).toBe('button');
        expect(findElement(fixture, '#panel').hasAttribute('hidden')).toBe(true);
        expect(findElement(fixture, '#panel').hasAttribute('inert')).toBe(true);
        expect(LifecycleProbe.created).toEqual([]);
    });

    it('snapshots defaultOpen without resetting user selection or animating on startup', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        fixture.componentInstance.initialOpen.set(true);
        fixture.componentInstance.panelClasses.set('ui-collapsible-animated');
        await fixture.whenStable();
        const panel = findElement(fixture, '#panel');
        expect(fixture.componentInstance.root().isOpen()).toBe(true);
        expect(panel.style.animation).toBe('none');
        fixture.componentInstance.initialOpen.set(false);
        await fixture.whenStable();
        expect(fixture.componentInstance.root().isOpen()).toBe(true);
        expect(LifecycleProbe.created).toEqual(['panel']);
        expect(fixture.componentInstance.changes).toEqual([]);
    });

    it('supports local toggling, the rendered ID, and the icon rotation attribute', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        await fixture.whenStable();
        const trigger = findElement(fixture, '#plain');
        trigger.click();
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('true');
        expect(trigger.getAttribute('aria-controls')).toBe('panel');
        expect(trigger.hasAttribute('data-panel-open')).toBe(true);
        expect(findElement(fixture, '#panel').hasAttribute('hidden')).toBe(false);
        expect(findElement(fixture, '#panel').getAttribute('role')).toBeNull();
        fixture.componentInstance.panelId.set('custom-panel');
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-controls')).toBe('custom-panel');
        expect(findElement(fixture, '#custom-panel').hasAttribute('data-open')).toBe(true);
        expect(fixture.componentInstance.details[0]?.reason).toBe('trigger-press');
        expect(fixture.componentInstance.details[0]?.trigger).toBe(trigger);
    });

    it('waits for external confirmation of a controlled value', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        fixture.componentInstance.externalOpen.set(false);
        await fixture.whenStable();
        findElement(fixture, '#plain').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.changes).toEqual([true]);
        expect(fixture.componentInstance.root().isOpen()).toBe(false);
        fixture.componentInstance.acceptControlled.set(true);
        findElement(fixture, '#plain').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.root().isOpen()).toBe(true);
        fixture.componentInstance.externalOpen.set(false);
        await fixture.whenStable();
        expect(findElement(fixture, '#panel').hasAttribute('hidden')).toBe(true);
    });

    it('accepts cancellation through event details or consumer preventDefault', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        fixture.componentInstance.cancelChange.set(true);
        await fixture.whenStable();
        findElement(fixture, '#plain').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.details[0]?.isCanceled).toBe(true);
        expect(fixture.componentInstance.changes).toEqual([]);
        fixture.componentInstance.cancelChange.set(false);
        fixture.componentInstance.preventClick.set(true);
        findElement(fixture, '#plain').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.details.length).toBe(1);
        expect(fixture.componentInstance.root().isOpen()).toBe(false);
    });

    it('blocks root actions while keeping the native button focusable', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        fixture.componentInstance.rootDisabled.set(true);
        await fixture.whenStable();
        for (const selector of ['#plain', '#styled', '#custom', '#anchor']) {
            const trigger = findElement(fixture, selector);
            expect(trigger.getAttribute('aria-disabled')).toBe('true');
            expect(trigger.tabIndex).toBe(0);
            trigger.click();
        }
        expect(fixture.componentInstance.changes).toEqual([]);
        expect(fixture.componentInstance.clicks()).toBe(0);
        expect(findElement(fixture, '#plain').hasAttribute('disabled')).toBe(false);
    });

    it('preserves root restrictions when the composite button’s disabled state changes', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        fixture.componentInstance.rootDisabled.set(true);
        await fixture.whenStable();
        fixture.componentInstance.triggerDisabled.set(true);
        await fixture.whenStable();
        fixture.componentInstance.triggerDisabled.set(false);
        await fixture.whenStable();
        const button = findElement(fixture, '#styled');
        expect(button.getAttribute('aria-disabled')).toBe('true');
        button.click();
        expect(fixture.componentInstance.changes).toEqual([]);
        fixture.componentInstance.rootDisabled.set(false);
        await fixture.whenStable();
        expect(button.hasAttribute('aria-disabled')).toBe(false);
        button.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.root().isOpen()).toBe(true);
    });

    it('supports disabling individual triggers and controlling the root programmatically', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        fixture.componentInstance.triggerDisabled.set(true);
        fixture.componentInstance.rootDisabled.set(true);
        await fixture.whenStable();
        fixture.componentInstance.root().openCollapsible();
        await fixture.whenStable();
        expect(fixture.componentInstance.root().isOpen()).toBe(true);
        expect(fixture.componentInstance.details[0]?.reason).toBe('none');
        expect(fixture.componentInstance.details[0]?.event).toBeNull();
        fixture.componentInstance.rootDisabled.set(false);
        await fixture.whenStable();
        expect(findElement(fixture, '#styled').getAttribute('aria-disabled')).toBe('true');
    });

    it('activates a custom trigger once on Enter and on Space release', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        await fixture.whenStable();
        const trigger = findElement(fixture, '#custom');
        expect(trigger.getAttribute('role')).toBe('button');
        press(trigger, 'keydown', 'Enter');
        await fixture.whenStable();
        press(trigger, 'keydown', 'Enter', true);
        await fixture.whenStable();
        expect(fixture.componentInstance.changes).toEqual([true]);
        expect(press(trigger, 'keydown', ' ').defaultPrevented).toBe(true);
        expect(fixture.componentInstance.changes).toEqual([true]);
        press(trigger, 'keyup', ' ');
        await fixture.whenStable();
        expect(fixture.componentInstance.changes).toEqual([true, false]);
    });

    it('ignores child events and cancels custom activation after focus loss', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        await fixture.whenStable();
        const trigger = findElement(fixture, '#custom');
        press(trigger, 'keydown', ' ');
        trigger.dispatchEvent(new FocusEvent('blur'));
        press(trigger, 'keyup', ' ');
        press(findElement(fixture, '#custom span'), 'keydown', 'Enter');
        await fixture.whenStable();
        expect(fixture.componentInstance.changes).toEqual([]);
    });

    it('avoids duplicating native button clicks after keyboard events', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        await fixture.whenStable();
        const trigger = findElement(fixture, '#plain');
        press(trigger, 'keydown', 'Enter');
        expect(fixture.componentInstance.changes).toEqual([]);
        trigger.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.changes).toEqual([true]);
    });

    it('supports Space on link triggers and prevents href navigation', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        await fixture.whenStable();
        const trigger = findElement(fixture, '#anchor');
        press(trigger, 'keydown', ' ');
        press(trigger, 'keyup', ' ');
        await fixture.whenStable();
        expect(fixture.componentInstance.root().isOpen()).toBe(true);
        const click = new MouseEvent('click', { bubbles: true, cancelable: true });
        trigger.dispatchEvent(click);
        expect(click.defaultPrevented).toBe(true);
    });

    it('destroys the lazy component after a normal close', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        await fixture.whenStable();
        const trigger = findElement(fixture, '#plain');
        trigger.click();
        await fixture.whenStable();
        expect(LifecycleProbe.created).toEqual(['panel']);
        trigger.click();
        await fixture.whenStable();
        expect(LifecycleProbe.destroyed).toEqual(['panel']);
        expect((fixture.nativeElement as HTMLElement).querySelector('test-lifecycle')).toBeNull();
        trigger.click();
        await fixture.whenStable();
        expect(LifecycleProbe.created).toEqual(['panel', 'panel']);
    });

    it('preserves DOM nodes and entered values on close with keepMounted', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        fixture.componentInstance.keep.set(true);
        await fixture.whenStable();
        const input = findElement(fixture, 'input') as HTMLInputElement;
        input.value = 'Сохранить';
        findElement(fixture, '#plain').click();
        await fixture.whenStable();
        findElement(fixture, '#plain').click();
        await fixture.whenStable();
        expect(findElement(fixture, 'input')).toBe(input);
        expect(input.value).toBe('Сохранить');
        expect(LifecycleProbe.destroyed).toEqual([]);
        expect(findElement(fixture, '#panel').hasAttribute('hidden')).toBe(true);
    });

    it('keeps hiddenUntilFound content searchable and opens on beforematch', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        fixture.componentInstance.findable.set(true);
        await fixture.whenStable();
        const panel = findElement(fixture, '#panel');
        expect(panel.getAttribute('hidden')).toBe('until-found');
        expect(panel.hasAttribute('inert')).toBe(false);
        expect(panel.hasAttribute('aria-hidden')).toBe(false);
        expect(LifecycleProbe.created).toEqual(['panel']);
        panel.dispatchEvent(new Event('beforematch', { bubbles: true }));
        await fixture.whenStable();
        expect(fixture.componentInstance.root().isOpen()).toBe(true);
        expect(panel.hasAttribute('hidden')).toBe(false);
        expect(panel.style.animation).toBe('none');
        expect(fixture.componentInstance.details[0]?.reason).toBe('none');
    });

    it('stays closed when beforematch is canceled', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        fixture.componentInstance.findable.set(true);
        fixture.componentInstance.cancelChange.set(true);
        await fixture.whenStable();
        findElement(fixture, '#panel').dispatchEvent(new Event('beforematch'));
        await fixture.whenStable();
        expect(fixture.componentInstance.root().isOpen()).toBe(false);
        expect(findElement(fixture, '#panel').getAttribute('hidden')).toBe('until-found');
    });

    it('returns focus from a closing field to the last trigger used', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        await fixture.whenStable();
        const trigger = findElement(fixture, '#styled');
        trigger.click();
        await fixture.whenStable();
        findElement(fixture, 'input').focus();
        fixture.componentInstance.root().closeCollapsible();
        await fixture.whenStable();
        expect(document.activeElement).toBe(trigger);
    });

    it('keeps grid and flex classes on the panel without an inner wrapper', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        fixture.componentInstance.initialOpen.set(true);
        fixture.componentInstance.panelClasses.set('grid col-span-full grid-cols-subgrid gap-2');
        await fixture.whenStable();
        const panel = findElement(fixture, '#panel');
        expect(panel.classList.contains('grid')).toBe(true);
        expect(panel.classList.contains('block')).toBe(false);
        expect(panel.firstElementChild?.tagName).toBe('TEST-LIFECYCLE');
        expect(panel.style.getPropertyValue('--collapsible-panel-height')).toBe('auto');
        expect(panel.style.getPropertyValue('--collapsible-panel-width')).toBe('auto');
    });

    it('ignores a stale close completion after reopening', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        fixture.componentInstance.initialOpen.set(true);
        fixture.componentInstance.duration.set('0.06s');
        await fixture.whenStable();
        const trigger = findElement(fixture, '#plain');
        trigger.click();
        await fixture.whenStable();
        expect(LifecycleProbe.destroyed).toEqual([]);
        expect(findElement(fixture, '#panel').hasAttribute('data-ending-style')).toBe(true);
        trigger.click();
        await fixture.whenStable();
        // The transition starts after requestAnimationFrame. A fixed delay from the click could
        // expire early during parallel test runs.
        await vi.waitFor(() => {
            expect(findElement(fixture, '#panel').style.getPropertyValue('--collapsible-panel-height')).toBe('auto');
        });
        await fixture.whenStable();
        expect(fixture.componentInstance.root().isOpen()).toBe(true);
        expect(findElement(fixture, '#panel').hasAttribute('hidden')).toBe(false);
        expect(findElement(fixture, '#panel').style.getPropertyValue('--collapsible-panel-height')).toBe(
            'auto',
        );
        expect(LifecycleProbe.destroyed).toEqual([]);
    });

    it('removes content once the configured CSS transition finishes', async () => {
        const fixture = TestBed.createComponent(CollapsibleTestHost);
        fixture.componentInstance.initialOpen.set(true);
        fixture.componentInstance.duration.set('0.02s');
        await fixture.whenStable();
        findElement(fixture, '#plain').click();
        await fixture.whenStable();
        expect(LifecycleProbe.destroyed).toEqual([]);
        await delay(120);
        await fixture.whenStable();
        expect(LifecycleProbe.destroyed).toEqual(['panel']);
        expect(findElement(fixture, '#panel').hasAttribute('hidden')).toBe(true);
        expect(findElement(fixture, '#panel').hasAttribute('data-ending-style')).toBe(false);
    });

    it('isolates nested toggles and preserves child state when the ancestor hides', async () => {
        const fixture = TestBed.createComponent(NestedCollapsibleHost);
        await fixture.whenStable();
        const outer = findElement(fixture, '#outer');
        const inner = findElement(fixture, '#inner');
        inner.click();
        await fixture.whenStable();
        expect(outer.getAttribute('aria-expanded')).toBe('true');
        expect(inner.getAttribute('aria-expanded')).toBe('true');
        outer.click();
        await fixture.whenStable();
        outer.click();
        await fixture.whenStable();
        expect(inner.getAttribute('aria-expanded')).toBe('true');
        const ids = [...(fixture.nativeElement as HTMLElement).querySelectorAll('[id]')].map(
            (element) => element.id,
        );
        expect(new Set(ids).size).toBe(ids.length);
    });
});

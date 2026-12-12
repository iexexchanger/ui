import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import {
    UiCollapsibleComponent,
    UiCollapsibleContentComponent,
    UiCollapsibleTriggerDirective,
} from '@ui/components/collapsible';

/**
 * Provide external, fallback, and internal triggers for one root. Signals change trigger
 * availability and state ownership without replacing the panel or input.
 */
@Component({
    imports: [UiCollapsibleComponent, UiCollapsibleContentComponent, UiCollapsibleTriggerDirective],
    template: `
        <ui-collapsible
            [open]="controlled()"
            [disabled]="disabled()"
            (openChangeDetails)="cancel() && $event.cancel()"
            (openChange)="changes.push($event)"
        >
            <button uiCollapsibleTrigger [hidden]="hidePrimary()" id="primary">Open</button>
            <button uiCollapsibleTrigger id="secondary">More</button>
            <ui-collapsible-content
                keepMounted
                [hiddenUntilFound]="searchable()"
                [style.transition-property]="'height'"
                [style.transition-duration]="duration()"
            >
                <input aria-label="Title" />
                <button uiCollapsibleTrigger id="close">Close</button>
            </ui-collapsible-content>
        </ui-collapsible>
    `,
})
class DisclosureHost {
    readonly controlled = signal<boolean | null>(null);
    readonly disabled = signal(false);
    readonly cancel = signal(false);
    readonly searchable = signal(false);
    readonly hidePrimary = signal(false);
    readonly duration = signal('0s');
    readonly changes: boolean[] = [];
}

/**
 * Find a live projected node and report a clear error if the template changes.
 *
 * @param fixture Controlled or local root view.
 * @param selector Button, input, or panel selector.
 * @returns Node for inspecting focus and ARIA state.
 */
function findNode(fixture: ComponentFixture<DisclosureHost>, selector: string): HTMLElement {
    const host: HTMLElement = fixture.nativeElement;
    const element = host.querySelector<HTMLElement>(selector);
    if (!element) throw new Error('Missing fixture element matching ' + selector);
    return element;
}

describe('Collapsible focus and visibility on close', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('returns focus to the external opener when closed from inside', async () => {
        const fixture = TestBed.createComponent(DisclosureHost);
        await fixture.whenStable();
        const opener = findNode(fixture, '#secondary');
        opener.click();
        await fixture.whenStable();
        const close = findNode(fixture, '#close');
        close.focus();
        close.click();
        await fixture.whenStable();
        expect(document.activeElement).toBe(opener);
        expect(opener.getAttribute('aria-expanded')).toBe('false');
    });

    it('finds a visible button when the trigger is hidden during external dismissal', async () => {
        const fixture = TestBed.createComponent(DisclosureHost);
        await fixture.whenStable();
        findNode(fixture, '#primary').click();
        await fixture.whenStable();
        findNode(fixture, 'input').focus();
        fixture.componentInstance.hidePrimary.set(true);
        fixture.componentInstance.controlled.set(false);
        await fixture.whenStable();
        expect(document.activeElement).toBe(findNode(fixture, '#secondary'));
    });

    it('keeps focus on a tabbable button when closing and disabling the root together', async () => {
        const fixture = TestBed.createComponent(DisclosureHost);
        await fixture.whenStable();
        const trigger = findNode(fixture, '#secondary');
        trigger.click();
        await fixture.whenStable();
        findNode(fixture, 'input').focus();
        fixture.componentInstance.disabled.set(true);
        fixture.componentInstance.controlled.set(false);
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-disabled')).toBe('true');
        expect(document.activeElement).toBe(trigger);
        trigger.click();
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });

    it.each(['cancel', 'controlled', 'disabled'])(
        'stays hidden when the browser removes hidden during %s',
        async (mode) => {
            const fixture = TestBed.createComponent(DisclosureHost);
            const host = fixture.componentInstance;
            host.searchable.set(true);
            host.cancel.set(mode === 'cancel');
            host.disabled.set(mode === 'disabled');
            if (mode === 'controlled') host.controlled.set(false);
            await fixture.whenStable();
            const panel = findNode(fixture, 'ui-collapsible-content');
            panel.dispatchEvent(new Event('beforematch', { bubbles: true }));
            // After beforematch, the browser removes hidden even when the panel owner declines the
            // state change.
            panel.removeAttribute('hidden');
            await fixture.whenStable();
            expect(panel.getAttribute('hidden')).toBe('until-found');
            expect(findNode(fixture, '#primary').getAttribute('aria-expanded')).toBe('false');
            expect(host.changes).toEqual(mode === 'controlled' ? [true] : []);
        },
    );

    it('excludes the panel from tab order and browser search during exit', async () => {
        const fixture = TestBed.createComponent(DisclosureHost);
        const host = fixture.componentInstance;
        host.controlled.set(true);
        host.searchable.set(true);
        host.duration.set('1s');
        await fixture.whenStable();
        host.controlled.set(false);
        await fixture.whenStable();
        const panel = findNode(fixture, 'ui-collapsible-content');
        expect(panel.hasAttribute('data-ending-style')).toBe(true);
        expect(panel.hasAttribute('inert')).toBe(true);
        expect(panel.getAttribute('aria-hidden')).toBe('true');
    });

    it('hides immediately with reduced motion even when a CSS duration is set', async () => {
        vi.stubGlobal('matchMedia', (query: string) => ({
            matches: query === '(prefers-reduced-motion: reduce)',
        }));
        const fixture = TestBed.createComponent(DisclosureHost);
        const host = fixture.componentInstance;
        host.controlled.set(true);
        host.duration.set('1s');
        await fixture.whenStable();
        host.controlled.set(false);
        await fixture.whenStable();
        const panel = findNode(fixture, 'ui-collapsible-content');
        expect(panel.hasAttribute('hidden')).toBe(true);
        expect(panel.hasAttribute('data-ending-style')).toBe(false);
    });
});

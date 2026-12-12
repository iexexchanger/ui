import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiTraceComponent,
    UiTraceStepComponent,
    UiTraceTriggerDirective,
    UiTraceDetailsComponent,
} from '@ui/components/trace';

/** Render independent controlled and standalone steps with native buttons. */
@Component({
    imports: [
        UiTraceComponent,
        UiTraceStepComponent,
        UiTraceTriggerDirective,
        UiTraceDetailsComponent,
    ],
    template: `
        <ol
            uiTrace
            dir="rtl"
            orientation="horizontal"
            (click)="cancelAtParent ? $event.preventDefault() : null"
        >
            <li uiTraceStep [disabled]="disabled()">
                <button uiTraceTrigger (click)="cancelAtTarget ? $event.preventDefault() : null">
                    Подробности
                </button>
                <ui-trace-details><input aria-label="Деталь" /></ui-trace-details>
            </li>
            <li uiTraceStep [open]="controlled()" (openChange)="requested = $event">
                <button uiTraceTrigger>Контролируемый</button>
                <ui-trace-details><input aria-label="Контролируемая деталь" /></ui-trace-details>
            </li>
        </ol>
    `,
})
class TraceHost {
    readonly disabled = signal(false);
    readonly controlled = signal(false);
    requested: boolean | null = null;
    cancelAtTarget = false;
    cancelAtParent = false;
}

/**
 * Check focus restoration when the first registered button is unavailable.
 */
@Component({
    imports: [UiTraceStepComponent, UiTraceTriggerDirective, UiTraceDetailsComponent],
    template: `
        <ui-trace-step [open]="open()">
            <button uiTraceTrigger>Первая кнопка</button>
            <button uiTraceTrigger>Вторая кнопка</button>
            <ui-trace-details><input aria-label="Деталь для фокуса" /></ui-trace-details>
        </ui-trace-step>
    `,
})
class TraceFocusHost {
    readonly open = signal(true);
}

describe('Trace semantics and disclosure', () => {
    it('tries the next button when the browser cannot focus the first', async () => {
        const fixture = TestBed.createComponent(TraceFocusHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const first = root.querySelectorAll('button')[0];
        const second = root.querySelectorAll('button')[1];
        const input = root.querySelector('input');
        if (!first || !second || !input) throw new Error('Missing focus targets.');
        // Browsers silently ignore focus on buttons hidden by responsive styles.
        vi.spyOn(first, 'focus').mockImplementation(() => {});
        input.focus();
        fixture.componentInstance.open.set(false);
        await fixture.whenStable();
        expect(document.activeElement).toBe(second);
    });

    it('stays closed when the template or an ancestor cancels the click', async () => {
        const fixture = TestBed.createComponent(TraceHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const trigger = root.querySelector('button');
        if (!trigger) throw new Error('Missing Trace button.');
        fixture.componentInstance.cancelAtTarget = true;
        trigger.click();
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        fixture.componentInstance.cancelAtTarget = false;
        fixture.componentInstance.cancelAtParent = true;
        trigger.click();
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        fixture.componentInstance.cancelAtParent = false;
        trigger.click();
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('true');
    });

    it('links unique ARIA IDs and keeps content mounted on close', async () => {
        const fixture = TestBed.createComponent(TraceHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const buttons = root.querySelectorAll('button');
        const panels = root.querySelectorAll<HTMLElement>('ui-trace-details');
        const button = buttons[0];
        const panel = panels[0];
        const otherPanel = panels[1];
        if (!button || !panel || !otherPanel) throw new Error('Missing Trace component.');
        expect(root.querySelector('ol')?.getAttribute('role')).toBe('list');
        expect(root.querySelector('ol')?.getAttribute('data-orientation')).toBe('horizontal');
        expect(button.type).toBe('button');
        expect(button.getAttribute('aria-controls')).toBe(panel.id);
        expect(panel.id).not.toBe(otherPanel.id);
        expect(panel.hidden).toBe(true);
        expect(panel.style.display).toBe('none');
        expect(panel.hasAttribute('inert')).toBe(true);
        button.click();
        await fixture.whenStable();
        expect(button.getAttribute('aria-expanded')).toBe('true');
        expect(panel.hidden).toBe(false);
        const input = panel.querySelector('input');
        input?.focus();
        button.click();
        await fixture.whenStable();
        expect(panel.hidden).toBe(true);
        expect(panel.querySelector('input')).toBe(input);
        expect(document.activeElement).toBe(button);
    });

    it('defers controlled decisions to the owner and blocks disabled or canceled requests', async () => {
        const fixture = TestBed.createComponent(TraceHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const buttons = root.querySelectorAll('button');
        const first = buttons[0];
        const controlled = buttons[1];
        if (!first || !controlled) throw new Error('Missing control buttons.');
        controlled.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.requested).toBe(true);
        expect(controlled.getAttribute('aria-expanded')).toBe('false');
        fixture.componentInstance.controlled.set(true);
        await fixture.whenStable();
        expect(controlled.getAttribute('aria-expanded')).toBe('true');
        const panel = root.querySelectorAll('ui-trace-details')[1];
        const detailInput = panel?.querySelector('input');
        detailInput?.focus();
        fixture.componentInstance.controlled.set(false);
        await fixture.whenStable();
        expect(document.activeElement).toBe(controlled);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        expect(first.disabled).toBe(true);
        fixture.componentInstance.disabled.set(false);
        await fixture.whenStable();
        const cancelled = new MouseEvent('click', { bubbles: true, cancelable: true });
        cancelled.preventDefault();
        first.dispatchEvent(cancelled);
        await fixture.whenStable();
        expect(first.getAttribute('aria-expanded')).toBe('false');
    });
});

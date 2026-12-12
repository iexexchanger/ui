import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { UiCascadeSelectComponent } from '@ui/components/cascade-select';
import {
    UiPopoverComponent,
    UiPopoverContentComponent,
    UiPopoverTriggerDirective,
} from '@ui/components/popover';

/**
 * Place CascadeSelect inside a nonmodal Popover with outside dismissal. The child layer must own
 * portal focus before the parent reacts.
 */
@Component({
    imports: [
        UiCascadeSelectComponent,
        UiPopoverComponent,
        UiPopoverContentComponent,
        UiPopoverTriggerDirective,
    ],
    template: `
        <ui-popover defaultOpen>
            <button uiPopoverTrigger>Родитель</button>
            <ui-popover-content [autoFocus]="false">
                <ui-cascade-select [items]="items" />
            </ui-popover-content>
        </ui-popover>
    `,
})
class NestedCascadeHost {
    readonly items = [
        { value: 'country', label: 'Страна', children: [{ value: 'city', label: 'Город' }] },
    ];
}

afterEach(() => vi.restoreAllMocks());

describe('CascadeSelect outside clipping containers', () => {
    it('mounts an accessible panel in the shared portal and removes it on destruction', async () => {
        const fixture = TestBed.createComponent(UiCascadeSelectComponent);
        fixture.componentRef.setInput('items', [
            { value: 'country', label: 'Страна', children: [{ value: 'city', label: 'Город' }] },
        ]);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const clip = document.createElement('div');
        clip.style.overflow = 'hidden';
        clip.style.height = '100px';
        host.before(clip);
        clip.append(host);
        try {
            const trigger = host.querySelector<HTMLButtonElement>('button[aria-controls]');
            expect(trigger).not.toBeNull();
            trigger?.click();
            await fixture.whenStable();
            const panelId = trigger?.getAttribute('aria-controls');
            expect(panelId).toBeTruthy();
            const panel = document.getElementById(panelId ?? '');
            expect(panel).not.toBeNull();
            expect(clip.contains(panel)).toBe(false);
            expect(panel?.closest('.cdk-overlay-container')).not.toBeNull();
            expect(panel?.contains(document.activeElement)).toBe(true);

            panel?.querySelector<HTMLButtonElement>('[role="option"]')?.click();
            await fixture.whenStable();
            expect(trigger?.getAttribute('aria-expanded')).toBe('true');
            expect(panel?.textContent).toContain('Город');

            fixture.destroy();
            expect(document.getElementById(panelId ?? '')).toBeNull();
        } finally {
            clip.remove();
        }
    });

    it('keeps the parent Popover open when the child portal receives initial focus', async () => {
        const fixture = TestBed.createComponent(NestedCascadeHost);
        await fixture.whenStable();
        const parent = fixture.debugElement
            .query(By.directive(UiPopoverComponent))
            .injector.get(UiPopoverComponent);
        const trigger = document.querySelector<HTMLButtonElement>(
            'ui-cascade-select button[aria-controls]',
        );
        expect(trigger).not.toBeNull();
        trigger?.click();
        await fixture.whenStable();
        expect(parent.isOpen()).toBe(true);
        const panelId = trigger?.getAttribute('aria-controls');
        const panel = panelId ? document.getElementById(panelId) : null;
        expect(panel?.contains(document.activeElement)).toBe(true);
    });

    it('returns Tab to document order next to the trigger at both panel boundaries', async () => {
        const bounds = new DOMRect(0, 0, 100, 30);
        vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue(
            Object.assign([bounds], {
                item: (index: number): DOMRect | null => (index === 0 ? bounds : null),
            }),
        );
        const fixture = TestBed.createComponent(UiCascadeSelectComponent);
        fixture.componentRef.setInput('items', [
            { value: 'country', label: 'Страна', children: [{ value: 'city', label: 'Город' }] },
        ]);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const next = document.createElement('button');
        next.textContent = 'Следующее поле';
        host.after(next);
        const trigger = host.querySelector<HTMLButtonElement>('button[aria-controls]');
        try {
            expect(trigger).not.toBeNull();
            trigger?.click();
            await fixture.whenStable();
            const panelId = trigger?.getAttribute('aria-controls');
            const panel = panelId ? document.getElementById(panelId) : null;
            const first = panel?.querySelector<HTMLButtonElement>('button');
            first?.focus();
            const backward = new KeyboardEvent('keydown', {
                key: 'Tab',
                shiftKey: true,
                bubbles: true,
                cancelable: true,
            });
            first?.dispatchEvent(backward);
            await fixture.whenStable();
            expect(backward.defaultPrevented).toBe(true);
            expect(document.activeElement).toBe(trigger);

            trigger?.click();
            await fixture.whenStable();
            const last = panel?.querySelector<HTMLButtonElement>('[role="option"]');
            last?.focus();
            const forward = new KeyboardEvent('keydown', {
                key: 'Tab',
                bubbles: true,
                cancelable: true,
            });
            last?.dispatchEvent(forward);
            await fixture.whenStable();
            expect(forward.defaultPrevented).toBe(true);
            expect(document.activeElement).toBe(next);
            expect(trigger?.getAttribute('aria-expanded')).toBe('false');
        } finally {
            next.remove();
        }
    });
});

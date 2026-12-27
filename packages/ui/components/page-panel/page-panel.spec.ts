import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideUiLayout } from '@ui/core/behavior/layout';
import { UiPagePanelComponent } from '@ui/components/page-panel';

/**
 * Keeps an uncontrolled field in the consumer view to catch accidental re-creation.
 */
@Component({
    imports: [UiPagePanelComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ui-page-panel [kind]="kind()" [(open)]="open" title="Documents">
            <input aria-label="Search" />
            @if (open()) {
                <button data-apply type="button" (click)="open.set(false)">Apply</button>
            }
        </ui-page-panel>
    `,
})
class PanelHost {
    readonly kind = signal<'filters' | 'details'>('details');
    readonly open = signal(false);
}

describe('Page panel', () => {
    beforeEach(() => {
        vi.stubGlobal('ResizeObserver', undefined);
        vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
    });

    afterEach(() => {
        TestBed.resetTestingModule();
        vi.useRealTimers();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('moves the same editor between inline, side sheet and fullscreen presentations', async () => {
        const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1100);
        const fixture = TestBed.createComponent(PanelHost);
        const root: HTMLElement = fixture.nativeElement;
        await fixture.whenStable();
        const panel = root.querySelector('ui-page-panel');
        expect(panel?.getAttribute('data-presentation')).toBe('inline');
        const field = root.querySelector('input');
        if (!field) {
            throw new Error('Missing inline editor.');
        }
        field.value = 'Draft';
        field.focus();
        width.mockReturnValue(768);
        window.dispatchEvent(new Event('resize'));
        await fixture.whenStable();
        expect(panel?.getAttribute('data-presentation')).toBe('sheet');
        expect(document.activeElement).toBe(root.querySelector('button'));
        root.querySelector('button')?.click();
        await fixture.whenStable();
        vi.advanceTimersToNextFrame();
        vi.advanceTimersToNextFrame();
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(true);
        const dialog = document.querySelector('[role="dialog"]');
        expect(dialog?.querySelector('input')).toBe(field);
        expect(dialog?.textContent).toContain('Documents');
        field.focus();
        width.mockReturnValue(320);
        window.dispatchEvent(new Event('resize'));
        await fixture.whenStable();
        expect(panel?.getAttribute('data-presentation')).toBe('fullscreen');
        expect(document.querySelector('[role="dialog"] input')).toBe(field);
        width.mockReturnValue(1100);
        window.dispatchEvent(new Event('resize'));
        await fixture.whenStable();
        expect(root.querySelector('input')).toBe(field);
        expect(field.value).toBe('Draft');
        expect(document.activeElement).toBe(field);
        expect(document.querySelector('[role="dialog"]')).toBeNull();
        width.mockReturnValue(320);
        window.dispatchEvent(new Event('resize'));
        await fixture.whenStable();
        vi.advanceTimersToNextFrame();
        vi.advanceTimersToNextFrame();
        await fixture.whenStable();
        expect(document.activeElement).toBe(field);
    });

    it('keeps filters inline until the mobile boundary and releases a live drawer', async () => {
        const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(640);
        const fixture = TestBed.createComponent(PanelHost);
        const root: HTMLElement = fixture.nativeElement;
        fixture.componentInstance.kind.set('filters');
        await fixture.whenStable();
        const panel = root.querySelector('ui-page-panel');
        expect(panel?.getAttribute('data-presentation')).toBe('inline');
        width.mockReturnValue(639);
        window.dispatchEvent(new Event('resize'));
        await fixture.whenStable();
        expect(panel?.getAttribute('data-presentation')).toBe('drawer');
        fixture.componentInstance.open.set(true);
        await fixture.whenStable();
        expect(document.querySelector('[role="dialog"] input')).not.toBeNull();
        fixture.destroy();
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });

    it('honors local thresholds and preserves the field across Escape and immediate reopen', async () => {
        TestBed.configureTestingModule({
            providers: [provideUiLayout({ mobile: 320, desktop: 500 })],
        });
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(320);
        const fixture = TestBed.createComponent(PanelHost);
        const root: HTMLElement = fixture.nativeElement;
        fixture.componentInstance.open.set(true);
        await fixture.whenStable();
        const panel = root.querySelector('ui-page-panel');
        expect(panel?.getAttribute('data-presentation')).toBe('sheet');
        const field = document.querySelector<HTMLInputElement>('[role="dialog"] input');
        if (!field) {
            throw new Error('Missing compact editor.');
        }
        field.value = 'Pending';
        field.focus();
        field.dispatchEvent(
            new KeyboardEvent('keydown', {
                key: 'Escape',
                bubbles: true,
                cancelable: true,
                isComposing: true,
            }),
        );
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(true);
        field.dispatchEvent(
            new KeyboardEvent('keydown', {
                key: 'Escape',
                bubbles: true,
                cancelable: true,
            }),
        );
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(false);
        fixture.componentInstance.open.set(true);
        await fixture.whenStable();
        expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
        expect(document.querySelector('[role="dialog"] input')).toBe(field);
        expect(field.value).toBe('Pending');
    });

    it('forgets a removed Apply button so a later resize leaves sibling editors alone', async () => {
        const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(320);
        const fixture = TestBed.createComponent(PanelHost);
        const root: HTMLElement = fixture.nativeElement;
        fixture.componentInstance.open.set(true);
        await fixture.whenStable();
        const apply = document.querySelector<HTMLButtonElement>('[role="dialog"] [data-apply]');
        if (!apply) {
            throw new Error('Missing Apply button.');
        }
        apply.focus();
        apply.click();
        await fixture.whenStable();
        width.mockReturnValue(1100);
        window.dispatchEvent(new Event('resize'));
        await fixture.whenStable();
        width.mockReturnValue(320);
        window.dispatchEvent(new Event('resize'));
        await fixture.whenStable();
        expect(document.activeElement).not.toBe(root.querySelector('button'));
    });
});

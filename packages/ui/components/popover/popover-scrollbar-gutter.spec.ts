import {Component, signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective} from '@ui/components/popover';

/**
 * Check CDK portal anchoring with a stable scrollbar-gutter and RTL. Locking scroll for a child
 * select expands clientWidth while the portal's containing block keeps its width.
 */
@Component({
    imports: [UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective],
    template: `
        <ui-popover [attr.dir]="direction()" [lockOutsideScroll]="false">
            <button id="gutter-trigger" uiPopoverTrigger>Добавить</button>
            <ui-popover-content align="end" [avoidCollisions]="collisions()" [autoFocus]="false">
                <button>Выбрать банк</button>
            </ui-popover-content>
        </ui-popover>
    `,
})
class ScrollbarGutterPopoverHost {
    readonly collisions = signal(true);
    readonly direction = signal<'ltr' | 'rtl'>('ltr');
}

describe('Popover stable scrollbar gutter', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it.each([
        {clientWidth: 1269, collisions: true, direction: 'ltr', hostLeft: 0},
        {clientWidth: 1280, collisions: true, direction: 'ltr', hostLeft: 0},
        {clientWidth: 1269, collisions: false, direction: 'ltr', hostLeft: 0},
        {clientWidth: 1280, collisions: false, direction: 'ltr', hostLeft: 0},
        {clientWidth: 1269, collisions: true, direction: 'rtl', hostLeft: 0},
        {clientWidth: 1280, collisions: true, direction: 'rtl', hostLeft: 0},
        {clientWidth: 1280, collisions: false, direction: 'rtl', hostLeft: 0},
        {clientWidth: 1280, collisions: true, direction: 'rtl', hostLeft: 11},
    ] as const)('preserves anchoring with clientWidth=$clientWidth, direction=$direction, hostLeft=$hostLeft, and collisions=$collisions', async ({clientWidth, collisions, direction, hostLeft}) => {
        vi.stubGlobal('innerWidth', 1280);
        vi.stubGlobal('innerHeight', 800);
        let currentClientWidth: number = clientWidth;
        vi.spyOn(document.documentElement, 'clientWidth', 'get').mockImplementation(() => currentClientWidth);
        vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800);
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement): DOMRect {
            if (this.id === 'gutter-trigger') return new DOMRect(direction === 'rtl' ? 69 : 1076, 591, 124, 48);
            if (this.classList.contains('cdk-overlay-pane')) {
                const right = Number.parseFloat(this.style.right) || 0;
                const translation = Number.parseFloat(this.style.translate) || 0;
                const left = this.style.left
                    ? hostLeft + Number.parseFloat(this.style.left)
                    : hostLeft + 1269 - right - 340;
                return new DOMRect(left + translation, 380, 340, 203);
            }
            if (this.matches('.cdk-overlay-container, .cdk-overlay-connected-position-bounding-box')) {
                return new DOMRect(hostLeft, 0, 1269, 800);
            }
            return new DOMRect(0, 0, 340, 203);
        });
        const fixture = TestBed.createComponent(ScrollbarGutterPopoverHost);
        fixture.componentInstance.collisions.set(collisions);
        fixture.componentInstance.direction.set(direction);
        await fixture.whenStable();
        const trigger = fixture.nativeElement.querySelector('#gutter-trigger') as HTMLButtonElement;
        trigger.click();
        await fixture.whenStable();

        const pane = document.querySelector<HTMLElement>('.cdk-overlay-pane');
        if (!pane) throw new Error('Missing Popover portal.');
        const edge = direction === 'rtl' ? 'left' : 'right';
        expect(pane.getBoundingClientRect()[edge]).toBe(trigger.getBoundingClientRect()[edge]);

        currentClientWidth = clientWidth === 1280 ? 1269 : 1280;
        fixture.componentInstance.collisions.set(!collisions);
        await fixture.whenStable();
        expect(pane.getBoundingClientRect()[edge]).toBe(trigger.getBoundingClientRect()[edge]);

        currentClientWidth = clientWidth;
        fixture.componentInstance.collisions.set(collisions);
        await fixture.whenStable();
        expect(pane.getBoundingClientRect()[edge]).toBe(trigger.getBoundingClientRect()[edge]);
        fixture.destroy();
    });
});

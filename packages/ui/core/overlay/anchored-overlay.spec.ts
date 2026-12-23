import { Component, ElementRef, TemplateRef, ViewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiAnchoredOverlay } from '@ui/core/overlay/anchored-overlay';

/**
 * A mutable EventTarget simulates native resize and scroll events without an on-screen keyboard.
 */
class VisualViewportProbe extends EventTarget {
    width = 500;
    height = 400;
    offsetLeft = 0;
    offsetTop = 0;
    scale = 1;
}

/**
 * Mounts a CDK portal and records events seen by the owner. Two instances let the test check
 * dispatch order in one document.
 */
@Component({
    template: `
        <button #anchor>Якорь</button>
        <ng-template #content><div class="ui-anchored-overlay"><input /></div></ng-template>
    `,
})
class AnchoredViewportHost {
    @ViewChild('anchor', { static: true }) anchor!: ElementRef<HTMLElement>;
    @ViewChild('content', { static: true }) content!: TemplateRef<unknown>;
    readonly floating = new UiAnchoredOverlay();
    overlapAnchor = true;
    modal = false;
    readonly outside = vi.fn<(event: MouseEvent) => void>();

    ngAfterViewInit(): void {
        this.synchronize(true);
    }

    /**
     * Applies anchor and modality settings without replacing the portal template.
     * @param open Whether to display the panel.
     */
    synchronize(open: boolean): void {
        this.floating.synchronize({
            open, anchor: this.anchor.nativeElement, template: this.content,
            side: 'bottom', align: 'start', sideOffset: 4, alignOffset: 0, collisionPadding: 8,
            overlapAnchor: this.overlapAnchor,
            modal: this.modal,
            onOutside: this.outside, onKeydown: () => undefined, onDetach: () => undefined,
        });
    }
}

describe('UiAnchoredOverlay visualViewport updates and cleanup', () => {
    let previousViewport: PropertyDescriptor | undefined;
    let viewport: VisualViewportProbe;

    beforeEach(() => {
        previousViewport = Object.getOwnPropertyDescriptor(window, 'visualViewport');
        viewport = new VisualViewportProbe();
        Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
        vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000);
        vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800);
    });

    afterEach(() => {
        if (previousViewport) {
            Object.defineProperty(window, 'visualViewport', previousViewport);
        } else {
            Reflect.deleteProperty(window, 'visualViewport');
        }
        vi.restoreAllMocks();
    });

    it('shares viewport geometry across three nested panels and cancels a closing sibling', async () => {
        const fixtures = Array.from({ length: 4 }, () =>
            TestBed.createComponent(AnchoredViewportHost),
        );
        await Promise.all(fixtures.map((fixture) => fixture.whenStable()));
        const panels = fixtures.map((fixture) => fixture.componentInstance);
        for (const index of [1, 2]) {
            const parent = panels[index - 1].floating.getPanel();
            if (!parent) throw new Error('Missing parent panel.');
            parent.append(panels[index].anchor.nativeElement);
            panels[index].synchronize(true);
        }
        await Promise.all(fixtures.map((fixture) => fixture.whenStable()));
        const previous = panels[2].anchor.nativeElement;
        previous.focus();
        expect(document.activeElement).toBe(previous);
        const reads = vi.fn(() => 340);
        Object.defineProperty(viewport, 'width', { get: reads });
        const cancelled = vi.spyOn(panels[3].anchor.nativeElement, 'getBoundingClientRect');
        viewport.dispatchEvent(new Event('resize'));
        viewport.dispatchEvent(new Event('scroll'));
        panels[3].synchronize(false);
        await new Promise<void>((done) => window.requestAnimationFrame(() => done()));
        expect(cancelled).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(previous);
        for (const host of panels.slice(0, 3)) {
            const pane = host.floating.getPanel()?.closest<HTMLElement>('.cdk-overlay-pane');
            expect(pane?.style.getPropertyValue('--available-width')).toBe('324px');
        }
        expect(reads).toHaveBeenCalledTimes(1);
    });

    it('refreshes the snapshot when successive frames report the same rounded timestamp', async () => {
        const fixture = TestBed.createComponent(AnchoredViewportHost);
        await fixture.whenStable();
        const pane = fixture.componentInstance.floating
            .getPanel()
            ?.closest<HTMLElement>('.cdk-overlay-pane');
        const schedule = window.requestAnimationFrame.bind(window);
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) =>
            schedule(() => callback(42)),
        );
        for (const width of [358, 310]) {
            viewport.width = width;
            viewport.dispatchEvent(new Event('resize'));
            await new Promise<void>((done) => schedule(() => done()));
            await fixture.whenStable();
            expect(pane?.style.getPropertyValue('--available-width')).toBe(width - 16 + 'px');
        }
    });

    it('delivers a backdrop click once and only to the top panel', async () => {
        const parent = TestBed.createComponent(AnchoredViewportHost);
        parent.componentInstance.modal = true;
        await parent.whenStable();
        const backdrop = document.querySelector<HTMLElement>('.cdk-overlay-backdrop');
        if (!backdrop) throw new Error('The modal panel has no backdrop.');
        backdrop.click();
        await parent.whenStable();
        expect(parent.componentInstance.outside).toHaveBeenCalledTimes(1);

        const child = TestBed.createComponent(AnchoredViewportHost);
        await child.whenStable();
        backdrop.click();
        await child.whenStable();
        expect(child.componentInstance.outside).toHaveBeenCalledTimes(1);
        expect(parent.componentInstance.outside).toHaveBeenCalledTimes(1);
    });

    it('updates CSS constraints on viewport shrink and pan without recreating the portal', async () => {
        const fixture = TestBed.createComponent(AnchoredViewportHost);
        await fixture.whenStable();
        const panel = fixture.componentInstance.floating.getPanel();
        const pane = panel?.closest<HTMLElement>('.cdk-overlay-pane');
        expect(pane?.style.getPropertyValue('--available-width')).toBe('484px');
        expect(pane?.style.getPropertyValue('--available-height')).toBe('384px');
        viewport.width = 320;
        viewport.height = 260;
        viewport.offsetLeft = 40;
        viewport.offsetTop = 80;
        viewport.scale = 2;
        viewport.dispatchEvent(new Event('resize'));
        viewport.dispatchEvent(new Event('scroll'));
        await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
        expect(fixture.componentInstance.floating.getPanel()).toBe(panel);
        expect(pane?.style.getPropertyValue('--available-width')).toBe('304px');
        expect(pane?.style.getPropertyValue('--available-height')).toBe('244px');
    });

    it('removes resize and scroll listeners on close and destroy after a quick reopen', async () => {
        const add = vi.spyOn(viewport, 'addEventListener');
        const remove = vi.spyOn(viewport, 'removeEventListener');
        const fixture = TestBed.createComponent(AnchoredViewportHost);
        await fixture.whenStable();
        expect(add.mock.calls.map(([name]) => name)).toEqual(['resize', 'scroll']);
        fixture.componentInstance.synchronize(false);
        expect(remove.mock.calls.map(([name]) => name)).toEqual(['resize', 'scroll']);
        fixture.componentInstance.synchronize(true);
        await fixture.whenStable();
        expect(add.mock.calls).toHaveLength(4);
        fixture.destroy();
        expect(remove.mock.calls).toHaveLength(4);
    });

    it('synchronizes local dir, lang, and theme without recreating the active portal', async () => {
        const fixture = TestBed.createComponent(AnchoredViewportHost);
        await fixture.whenStable();
        const anchor = fixture.componentInstance.anchor.nativeElement;
        const panel = fixture.componentInstance.floating.getPanel()!;
        const pane = panel.closest<HTMLElement>('.cdk-overlay-pane')!;
        anchor.className = 'light';
        anchor.dir = 'rtl';
        anchor.lang = 'ar';
        anchor.style.setProperty('--accent', 'coral');
        await Promise.resolve();
        await Promise.resolve();
        expect(pane.dir).toBe('rtl');
        expect(pane.lang).toBe('ar');
        expect(pane.classList.contains('light')).toBe(true);
        expect(pane.style.getPropertyValue('--accent')).toBe('coral');
        expect(fixture.componentInstance.floating.getPanel()).toBe(panel);
        expect(pane.style.getPropertyValue('--available-height')).toBe('384px');
        fixture.componentInstance.synchronize(false);
        anchor.lang = 'ru';
        await Promise.resolve();
        await Promise.resolve();
        expect(pane.lang).toBe('ar');
    });

    it('keeps the panel within the visible viewport when the anchor moves outside it', async () => {
        const fixture = TestBed.createComponent(AnchoredViewportHost);
        await fixture.whenStable();
        fixture.componentInstance.overlapAnchor = false;
        vi.spyOn(fixture.componentInstance.anchor.nativeElement, 'getBoundingClientRect')
            .mockReturnValue(new DOMRect(100, 1000, 80, 40));
        fixture.componentInstance.synchronize(true);
        await fixture.whenStable();
        const pane = fixture.componentInstance.floating.getPanel()?.closest<HTMLElement>('.cdk-overlay-pane');
        const height = Number.parseFloat(pane?.style.getPropertyValue('--available-height') ?? 'NaN');
        expect(height).toBeGreaterThanOrEqual(0);
        expect(height).toBeLessThanOrEqual(viewport.height - 16);
    });

    it('converts physical dimensions to panel CSS pixels under CSS zoom', async () => {
        const fixture = TestBed.createComponent(AnchoredViewportHost);
        await fixture.whenStable();
        const anchor = fixture.componentInstance.anchor.nativeElement;
        const pane = fixture.componentInstance.floating.getPanel()?.closest<HTMLElement>('.cdk-overlay-pane');
        if (!pane) throw new Error('The open panel was not created.');
        Object.defineProperty(pane, 'currentCSSZoom', { configurable: true, value: 1.25 });
        vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 40, 250, 50));

        fixture.componentInstance.synchronize(true);
        await fixture.whenStable();

        expect(pane.style.getPropertyValue('--anchor-width')).toBe('200px');
        expect(pane.style.getPropertyValue('--available-width')).toBe('387.2px');
        expect(pane.style.getPropertyValue('--available-height')).toBe('307.2px');
    });

    it('applies the collision offset once under CSS zoom', async () => {
        const fixture = TestBed.createComponent(AnchoredViewportHost);
        await fixture.whenStable();
        const pane = fixture.componentInstance.floating.getPanel()?.closest<HTMLElement>('.cdk-overlay-pane');
        if (!pane) throw new Error('The open panel was not created.');
        Object.defineProperty(pane, 'currentCSSZoom', { configurable: true, value: 1.25 });
        vi.spyOn(pane, 'getBoundingClientRect').mockReturnValue(new DOMRect(480, 350, 100, 100));

        fixture.componentInstance.synchronize(true);
        await fixture.whenStable();

        expect(pane.style.translate).toBe('-70.4px -46.4px');
    });
});

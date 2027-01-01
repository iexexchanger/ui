import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiDrawerComponent, UiDrawerContentComponent } from '@ui/components/drawer';
import { observeDomListeners } from '../../../../tools/testing/dom-resources';

/**
 * Place the panel in a local theme distinct from the outer dark region. Set tokens on the portal
 * source because jsdom cannot compute CSS variable inheritance.
 */
@Component({
    imports: [UiDrawerComponent, UiDrawerContentComponent],
    template: `
        <div class="dark">
            <section [class.light]="light()" [class.dark]="!light()"
                [attr.dir]="direction()" [attr.lang]="language()"
                [attr.data-ui-density]="compact() ? 'compact' : 'comfortable'">
                <ui-drawer [(open)]="opened">
                    <ui-drawer-content [keepMounted]="keepMounted()" aria-label="Локальная панель"
                        style="--popover: coral; font-family: PortalFont"
                        data-context-source>
                        <button>Действие панели</button>
                    </ui-drawer-content>
                </ui-drawer>
            </section>
        </div>
    `,
    styles: [
        `[data-ui-density="comfortable"] ui-drawer-content { --control-height: 2rem; }
         [data-ui-density="compact"] ui-drawer-content { --control-height: 1.75rem; }`,
    ],
})
class DrawerPortalContextHost {
    readonly opened = signal<boolean | null>(true);
    readonly keepMounted = signal(false);
    readonly light = signal(true);
    readonly compact = signal(false);
    readonly direction = signal('rtl');
    readonly language = signal('ar');
}

/**
 * Find a required portal element without a non-null assertion.
 *
 * @param container Document or node containing the expected part.
 * @param selector Selector for the required HTML element.
 * @returns The matching element for checking observable DOM behavior.
 * @throws If the portal did not create the expected element.
 */
function requiredElement(container: ParentNode, selector: string): HTMLElement {
    const element = container.querySelector(selector);
    if (!(element instanceof HTMLElement)) {
        throw new Error(`No Drawer portal element matches ${selector}.`);
    }
    return element;
}

/**
 * Flush MutationObserver notifications and the resulting context update. Wait for microtasks so
 * Angular receives notifications without forced change detection.
 */
async function flushContextMutations(): Promise<void> {
    await Promise.resolve();
    await Promise.resolve();
}

describe('Drawer local portal context', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
    });

    afterEach(() => {
        TestBed.resetTestingModule();
        vi.useRealTimers();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('moves the static label to the portalled dialog', async () => {
        const fixture = TestBed.createComponent(DrawerPortalContextHost);
        await fixture.whenStable();

        const panel = requiredElement(document, '[role="dialog"]');
        const host = requiredElement(document, 'ui-drawer-content');
        expect(panel.getAttribute('aria-label')).toBe('Локальная панель');
        expect(host.hasAttribute('aria-label')).toBe(false);
    });

    it.each([false, true])(
        'preserves and updates tokens, font, theme, dir, and lang with document backdrop=%s',
        async (documentBackdrop) => {
            vi.stubGlobal('CSS', {
                supports: (property: string): boolean =>
                    documentBackdrop && property === '-webkit-touch-callout',
            });
            const fixture = TestBed.createComponent(DrawerPortalContextHost);
            await fixture.whenStable();
            const source = requiredElement(fixture.nativeElement as HTMLElement, '[data-context-source]');
            const host = requiredElement(document, '.cdk-global-overlay-wrapper');
            const backdropHost = requiredElement(document, '[data-slot="drawer-backdrop-portal"]');
            const contextTargets = documentBackdrop ? [host, backdropHost] : [host];

            for (const target of contextTargets) {
                expect(target.classList.contains('light')).toBe(true);
                expect(target.classList.contains('dark')).toBe(false);
                expect(target.dir).toBe('rtl');
                expect(target.lang).toBe('ar');
                expect(target.style.fontFamily).toBe('PortalFont');
                expect(target.style.getPropertyValue('--popover')).toBe('coral');
                expect(target.style.getPropertyValue('--control-height')).toBe('2rem');
            }

            fixture.componentInstance.light.set(false);
            fixture.componentInstance.direction.set('ltr');
            fixture.componentInstance.language.set('ru');
            source.style.setProperty('--popover', 'blue');
            source.style.fontFamily = 'UpdatedPortalFont';
            await fixture.whenStable();
            await flushContextMutations();

            expect(document.querySelector('.cdk-global-overlay-wrapper')).toBe(host);
            expect(document.querySelector('[data-slot="drawer-backdrop-portal"]')).toBe(backdropHost);
            for (const target of contextTargets) {
                expect(target.classList.contains('dark')).toBe(true);
                expect(target.classList.contains('light')).toBe(false);
                expect(target.dir).toBe('ltr');
                expect(target.lang).toBe('ru');
                expect(target.style.fontFamily).toBe('UpdatedPortalFont');
                expect(target.style.getPropertyValue('--popover')).toBe('blue');
            }
        },
    );

    it('updates the open panel\'s density when only data-ui-density changes', async () => {
        const fixture = TestBed.createComponent(DrawerPortalContextHost);
        await fixture.whenStable();
        const host = requiredElement(document, '.cdk-global-overlay-wrapper');
        expect(host.style.getPropertyValue('--control-height')).toBe('2rem');

        fixture.componentInstance.compact.set(true);
        await fixture.whenStable();
        await flushContextMutations();

        expect(host.style.getPropertyValue('--control-height')).toBe('1.75rem');
    });

    it.each([false, true])('stops observing a keepMounted portal with document backdrop=%s', async (documentBackdrop) => {
        vi.stubGlobal('CSS', {
            supports: (property: string): boolean =>
                documentBackdrop && property === '-webkit-touch-callout',
        });
        const media = new EventTarget();
        vi.stubGlobal('matchMedia', vi.fn(() => media));
        const listeners = observeDomListeners(media, ['change']);
        try {
            const fixture = TestBed.createComponent(DrawerPortalContextHost);
            fixture.componentInstance.keepMounted.set(true);
            await fixture.whenStable();
            const source = requiredElement(fixture.nativeElement as HTMLElement, '[data-context-source]');
            const host = requiredElement(document, '.cdk-global-overlay-wrapper');
            const backdropHost = requiredElement(document, '[data-slot="drawer-backdrop-portal"]');
            const contextTargets = documentBackdrop ? [host, backdropHost] : [host];
            for (const target of contextTargets) {
                expect(target.style.getPropertyValue('--popover')).toBe('coral');
            }
            expect(listeners.remaining().length).toBeGreaterThan(0);

            fixture.componentInstance.opened.set(false);
            await fixture.whenStable();
            source.style.setProperty('--popover', 'blue');
            fixture.componentInstance.light.set(false);
            await fixture.whenStable();
            await flushContextMutations();
            expect(listeners.remaining()).toEqual([]);
            for (const target of contextTargets) {
                expect(target.style.getPropertyValue('--popover')).toBe('coral');
                expect(target.classList.contains('light')).toBe(true);
            }

            fixture.componentInstance.opened.set(true);
            await fixture.whenStable();
            expect(document.querySelector('.cdk-global-overlay-wrapper')).toBe(host);
            for (const target of contextTargets) {
                expect(target.style.getPropertyValue('--popover')).toBe('blue');
                expect(target.classList.contains('dark')).toBe(true);
            }
            expect(listeners.remaining().length).toBeGreaterThan(0);

            fixture.destroy();
            source.style.setProperty('--popover', 'green');
            media.dispatchEvent(new Event('change'));
            await flushContextMutations();
            expect(listeners.remaining()).toEqual([]);
            for (const target of contextTargets) {
                expect(target.isConnected).toBe(false);
                expect(target.style.getPropertyValue('--popover')).toBe('blue');
            }
        } finally {
            listeners.restore();
        }
    });
});

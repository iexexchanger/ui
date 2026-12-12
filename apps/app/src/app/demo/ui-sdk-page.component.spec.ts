import { readFile } from 'node:fs/promises';
import { afterEveryRender } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { UiSdkPageComponent } from '@demo/ui-sdk-page.component';
import { provideUiSdkTypeahead } from '@ui/integrations/ui-sdk/typeahead';

/**
 * Finds an element used in the test or reports which part of the page is missing.
 *
 * @param root Rendered page with isolated example state.
 * @param selector Selector for a public control or visible result.
 * @returns Matching native element.
 */
function requireElement<ElementType extends HTMLElement>(
    root: HTMLElement,
    selector: string,
): ElementType {
    const element = root.querySelector<ElementType>(selector);
    if (element === null) {
        throw new Error(`Showcase element not found: ${selector}`);
    }
    return element;
}

/**
 * Serves actual public JSON files through the test fetch implementation.
 *
 * @param resource Relative URL the demo would request in a browser.
 * @returns HTTP response with the JSON shipped in production assets.
 */
async function serveCityPage(resource: RequestInfo | URL): Promise<Response> {
    const path = String(resource);
    if (!/^demo-data\/cities\/[1-4]\.json$/.test(path)) {
        return new Response(null, { status: 404 });
    }
    const data = await readFile(new URL('../../../public/' + path, import.meta.url), 'utf8');
    return new Response(data, { headers: { 'Content-Type': 'application/json' } });
}

/**
 * Waits for Angular to render the result of an external operation. SDK and fetch promises can
 * resolve after the first whenStable(). Stop observing when the result appears or the page is
 * destroyed.
 *
 * @param fixture Page with local search and the city loader example.
 * @param ready Checks whether the response is visible without forcing change detection.
 */
async function waitForResult(
    fixture: ComponentFixture<UiSdkPageComponent>,
    ready: () => boolean,
): Promise<void> {
    await fixture.whenStable();
    if (ready()) return;

    await new Promise<void>((resolve) => {
        const observer = afterEveryRender(
            {
                read: () => {
                    if (!ready()) return;
                    observer.destroy();
                    resolve();
                },
            },
            { injector: fixture.componentRef.injector },
        );
    });
    await fixture.whenStable();
}

/**
 * Waits for the SDK request and the subsequent zoneless Angular portal update.
 *
 * @param fixture Page with an open Combobox.
 * @param city Value of the option the user should see.
 */
async function waitForCity(
    fixture: ComponentFixture<UiSdkPageComponent>,
    city: string,
): Promise<void> {
    const selector = `[role="option"] [data-city="${city}"]`;
    await waitForResult(fixture, () => document.querySelector(selector) !== null);
    expect(document.querySelector(selector)).not.toBeNull();
}

describe('UI SDK showcase', (): void => {
    /**
     * Each test gets its own router and prefix search factory.
     */
    beforeEach((): void => {
        TestBed.configureTestingModule({
            providers: [provideRouter([]), provideUiSdkTypeahead()],
        });
    });

    /**
     * Release keyboard handlers and close portals between tests.
     */
    afterEach((): void => {
        TestBed.resetTestingModule();
    });

    /**
     * One query illustrates how the SDK filter differs from substring search.
     */
    it('shows fuzzy matches while preserving the default filter', async (): Promise<void> => {
        const fixture = TestBed.createComponent(UiSdkPageComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const search = requireElement<HTMLInputElement>(root, '[data-sdk-fuzzy] input');

        search.value = 'opst';
        search.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();

        const fuzzy = requireElement<HTMLElement>(root, '[data-sdk-fuzzy]');
        const native = requireElement<HTMLElement>(root, '[data-sdk-native]');
        expect(
            requireElement<HTMLElement>(fuzzy, '[data-value="Open settings"]').style.display,
        ).not.toBe('none');
        expect(
            requireElement<HTMLElement>(native, '[data-value="Open settings"]').style.display,
        ).toBe('none');
        expect(fuzzy.querySelectorAll('mark').length).toBeGreaterThan(0);
        expect(
            requireElement<HTMLElement>(
                fuzzy,
                '[data-value="Open settings"] span',
            ).textContent?.trim(),
        ).toBe('Open settings');
        expect(fuzzy.querySelectorAll('script')).toHaveLength(0);
    });

    /**
     * Load the next page of cities over HTTP and keep the selected value in Angular. Requests
     * start when the field opens and use the supplied AbortSignal.
     */
    it('loads a second HTTP page and selects a city from it', async (): Promise<void> => {
        const fetchPage = vi.fn<typeof fetch>(serveCityPage);
        vi.stubGlobal('fetch', fetchPage);
        try {
            const fixture = TestBed.createComponent(UiSdkPageComponent);
            await fixture.whenStable();
            const root: HTMLElement = fixture.nativeElement;
            const demo = requireElement<HTMLElement>(root, '[data-remote-cities]');
            expect(fetchPage).not.toHaveBeenCalled();
            requireElement<HTMLInputElement>(demo, 'input[role="combobox"]').click();
            await waitForCity(fixture, 'athens');
            requireElement<HTMLButtonElement>(document.body, '[data-load-cities]').click();
            await waitForCity(fixture, 'berlin');
            requireElement<HTMLElement>(
                document.body,
                '[role="option"] [data-city="berlin"]',
            ).click();
            await fixture.whenStable();
            expect(requireElement(demo, 'output').textContent).toContain('Berlin');
            expect(fetchPage.mock.calls.map(([url]) => String(url))).toEqual([
                'demo-data/cities/1.json',
                'demo-data/cities/2.json',
            ]);
            expect(
                fetchPage.mock.calls.every(([, init]) => init?.signal instanceof AbortSignal),
            ).toBe(true);
        } finally {
            vi.unstubAllGlobals();
        }
    });

    /**
     * Retry the same page after a network error. Entering a prefix should load only the
     * matching range and preserve a valid selection.
     */
    it('retries a failed city page and searches a prefix', async (): Promise<void> => {
        const fetchPage = vi
            .fn<typeof fetch>(serveCityPage)
            .mockResolvedValueOnce(new Response(null, { status: 503 }));
        vi.stubGlobal('fetch', fetchPage);
        try {
            const fixture = TestBed.createComponent(UiSdkPageComponent);
            await fixture.whenStable();
            const root: HTMLElement = fixture.nativeElement;
            const demo = requireElement<HTMLElement>(root, '[data-remote-cities]');
            const input = requireElement<HTMLInputElement>(demo, 'input[role="combobox"]');
            expect(input.labels?.item(0)?.textContent?.trim()).toBe('City');
            input.click();
            const alert = '[data-ui-combobox-overlay] [role=alert]';
            await waitForResult(fixture, () => document.querySelector(alert) !== null);
            expect(document.querySelector(alert)?.textContent).toContain('Could not load cities');
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true }));
            await waitForCity(fixture, 'athens');
            input.value = 'Brus';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            await waitForCity(fixture, 'brussels');
            expect(document.querySelector('[data-city="budapest"]')).toBeNull();
            expect(document.querySelector('[data-load-cities]')).toBeNull();
            input.value = 'zzz';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            const status = '[data-ui-combobox-overlay] [role=status]';
            await waitForResult(
                fixture,
                () =>
                    document.querySelector(status)?.textContent?.includes('No matching cities') ===
                    true,
            );
            expect(document.querySelector(status)?.textContent).toContain('No matching cities');
            expect(fetchPage.mock.calls.map(([url]) => String(url))).toEqual([
                'demo-data/cities/1.json',
                'demo-data/cities/1.json',
                'demo-data/cities/3.json',
            ]);
        } finally {
            vi.unstubAllGlobals();
        }
    });

    /**
     * Check keyboard selection in a closed list, focus retention, and Angular Forms updates
     * from ordinary input events.
     */
    it('selects a region by prefix and applies the edited form', async (): Promise<void> => {
        const fixture = TestBed.createComponent(UiSdkPageComponent);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const panel = requireElement<HTMLElement>(root, '#sdk-typeahead');
        const name = requireElement<HTMLInputElement>(panel, 'input[name="project"]');
        const trigger = requireElement<HTMLButtonElement>(panel, 'button[role="combobox"]');
        name.value = 'Atlas';
        name.dispatchEvent(new Event('input', { bubbles: true }));
        requireElement<HTMLInputElement>(panel, 'input[role="switch"]').click();
        trigger.focus();
        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true }));
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(trigger);
        expect(trigger.textContent).toContain('Europe');
        requireElement<HTMLButtonElement>(panel, 'button[data-sdk-apply]').click();
        await fixture.whenStable();
        expect(requireElement(panel, '[data-sdk-model]').textContent).toContain(
            'Atlas | true | europe',
        );
        expect(requireElement(panel, '[data-sdk-applied]').textContent).toContain('1');
        expect(requireElement(panel, '[data-sdk-dirty]').textContent).toContain('true | true');
        expect(requireElement(panel, '[data-sdk-result]').textContent).toContain(
            'Workspace applied.',
        );
    });

    /**
     * Reject a restricted region before changing the form value. Show the warning without
     * opening another panel.
     */
    it('keeps the selected region when the component cancels a change', async (): Promise<void> => {
        const fixture = TestBed.createComponent(UiSdkPageComponent);
        await fixture.whenStable();
        const panel = requireElement<HTMLElement>(fixture.nativeElement, '#sdk-typeahead');
        const trigger = requireElement<HTMLButtonElement>(panel, 'button[role="combobox"]');
        trigger.focus();
        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', bubbles: true }));
        await fixture.whenStable();
        expect(requireElement(panel, '[data-sdk-model]').textContent).toContain(
            'Apollo | false | asia',
        );
        expect(requireElement(panel, '[data-sdk-dirty]').textContent).toContain('false | false');
        expect(requireElement(panel, '[data-sdk-result]').textContent).toContain(
            'Restricted region is unavailable.',
        );
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(trigger);
    });
});

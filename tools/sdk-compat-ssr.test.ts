import '@angular/compiler';
import '@angular/localize/init';
import { ChangeDetectionStrategy, Component, InjectionToken, inject } from '@angular/core';
import { bootstrapApplication, provideClientHydration } from '@angular/platform-browser';
import { provideServerRendering, renderApplication } from '@angular/platform-server';
import { provideUiSdk, UiSdkMatchPipe } from '@ui/integrations/ui-sdk';
import { createUiSdkAsyncOptions } from '@ui/integrations/ui-sdk/async-options';
import { createUiSdkResize } from '@ui/integrations/ui-sdk/resize';
import { UI_TYPEAHEAD_FACTORY } from '@ui/utils/typeahead';
import { expect, it } from 'vitest';

const requestLabel = new InjectionToken<string>('Current request label');

/**
 * Exercise typeahead, highlighting, and geometry in Node. Neither loading options nor starting a
 * search is valid before hydration.
 */
@Component({
    selector: 'iex-sdk-smoke',
    imports: [UiSdkMatchPipe],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <input [attr.aria-label]="label" />
        <output
            [attr.data-search-active]="typeahead.active()"
            [attr.data-query]="remote.status()"
            [attr.data-width]="resize.box().width"
        >
            @for (part of label | uiSdkMatch: ''; track $index) {
                <span [textContent]="part.text"></span>
            }
        </output>
    `,
})
class SdkServerComponent {
    readonly label = inject(requestLabel);
    readonly typeahead = inject(UI_TYPEAHEAD_FACTORY)();
    readonly resize = createUiSdkResize({
        box: () => ({ x: 0, y: 0, width: 120, height: 60 }),
        label: () => this.label,
        change: () => false,
    });
    readonly remote = createUiSdkAsyncOptions({
        open: () => true,
        query: () => '',
        /**
         * Load options only after the first browser render.
         */
        load: async () => {
            throw new Error('Unexpected network request during SSR.');
        },
    });
}

/**
 * Creates independent platform and application injectors for each SSR request.
 * @param label Unique marker for this request.
 * @returns Angular HTML ready for hydration.
 */
function renderRequest(label: string): Promise<string> {
    return renderApplication(
        (context) =>
            bootstrapApplication(
                SdkServerComponent,
                {
                    providers: [
                        provideServerRendering(),
                        provideClientHydration(),
                        provideUiSdk(),
                        { provide: requestLabel, useValue: label },
                    ],
                },
                context,
            ),
        {
            document:
                '<!doctype html><html><head></head><body><iex-sdk-smoke></iex-sdk-smoke></body></html>',
            url: 'http://localhost/',
            allowedHosts: ['localhost'],
        },
    );
}

/**
 * Two requests in one process must retain their own labels, initial geometry, loading state, and
 * typeahead session.
 */
it('isolates SSR requests and defers search and loading until the browser runs', async () => {
    expect(typeof window).toBe('undefined');
    const first = await renderRequest('first-request');
    const second = await renderRequest('second-request');
    for (const [html, label, foreign] of [
        [first, 'first-request', 'second-request'],
        [second, 'second-request', 'first-request'],
    ]) {
        expect(html).toContain('ngh=');
        expect(html).toContain('data-search-active="false"');
        expect(html).toContain('data-query="idle"');
        expect(html).toContain('data-width="120"');
        expect(html).toContain('aria-label="' + label + '"');
        expect(html).toContain('<span>' + label + '</span>');
        expect(html).not.toContain(foreign);
    }
});

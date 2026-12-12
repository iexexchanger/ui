import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import {
    UiSdkMatchPipe,
    uiSdkComboboxFilter,
    uiSdkCommandFilter,
} from '@ui/integrations/ui-sdk/text';

/**
 * Renders matches with textContent. Signals exercise pure pipe updates without manual change
 * detection.
 */
@Component({
    imports: [UiSdkMatchPipe],
    template: `
        <span data-match-label>
            @for (segment of text() | uiSdkMatch: query(); track $index) {
                @if (segment.match) {
                    <mark [textContent]="segment.text"></mark>
                } @else {
                    <span [textContent]="segment.text"></span>
                }
            }
        </span>
    `,
})
class MatchHost {
    readonly text = signal('Settings');
    readonly query = signal('set');
}

describe('Optional UI SDK search filters', () => {
    it('matches nonconsecutive letters and includes Command keywords', () => {
        expect(uiSdkCommandFilter('Git push', 'gp', [])).toBeGreaterThan(0);
        expect(uiSdkCommandFilter('Настройки', 'cfg', ['Configuration'])).toBeGreaterThan(0);
        expect(uiSdkCommandFilter('Настройки', 'xyz', ['Configuration'])).toBe(0);
    });

    it('keeps all items for an empty query, including items with empty labels', () => {
        expect(uiSdkCommandFilter('', '  ', [])).toBe(1);
        expect(uiSdkComboboxFilter('', '')).toBe(true);
    });

    it('matches equivalent accents in Combobox under the English test locale', () => {
        expect(uiSdkComboboxFilter('Résumé', 'resume')).toBe(true);
        expect(uiSdkComboboxFilter('Git push', ' GP ')).toBe(true);
        expect(uiSdkComboboxFilter('Git push', 'pg')).toBe(false);
    });

    it('returns positive scores no greater than one', () => {
        const exact = uiSdkCommandFilter('Settings', 'Settings', []);
        const prefix = uiSdkCommandFilter('Settings', 'set', []);
        const scattered = uiSdkCommandFilter('Settings', 'stg', []);
        expect(exact).toBe(1);
        expect(prefix).toBeGreaterThan(scattered);
        expect(scattered).toBeGreaterThan(0);
    });

    it.each([
        ['en-US', true],
        ['sv-SE', false],
    ] as const)('respects the rules of locale %s without overriding SDK settings globally', (locale, matches) => {
        const entry = pathToFileURL(`${process.cwd()}/dist/test-ui/integrations/ui-sdk/text.js`).href;
        // Set the browser language before importing the SDK in a separate process to keep the
        // locale cache and globals isolated from other tests.
        const script = `
            Object.defineProperty(globalThis, 'navigator', {
                value: { language: ${JSON.stringify(locale)}, languages: [${JSON.stringify(locale)}] },
                configurable: true,
            });
            const { UiSdkMatchPipe, uiSdkCommandFilter, uiSdkComboboxFilter } = await import(${JSON.stringify(entry)});
            console.log(JSON.stringify({
                visible: uiSdkComboboxFilter('Älg', 'alg'),
                commandVisible: uiSdkCommandFilter('Älg', 'alg', []) > 0,
                marked: new UiSdkMatchPipe().transform('Älg', 'alg').some((segment) => segment.match),
                emptyQueryVisible: uiSdkComboboxFilter('Älg', ''),
                emptyQueryMarked: new UiSdkMatchPipe().transform('Älg', '').some((segment) => segment.match),
            }));
        `;
        const result: unknown = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '--eval', script], {
            encoding: 'utf8',
        }));
        expect(result).toEqual({
            visible: matches,
            commandVisible: matches,
            marked: matches,
            emptyQueryVisible: true,
            emptyQueryMarked: false,
        });
    });
});

describe('Safe UI SDK highlighting', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('highlights fuzzy matches without changing the original characters', () => {
        const segments = new UiSdkMatchPipe().transform('Git push', 'gp');
        expect(segments.filter((segment) => segment.match).map((segment) => segment.text).join('')).toBe('Gp');
        expect(segments.map((segment) => segment.text).join('')).toBe('Git push');
    });

    it('supports startsWith and contains without highlighting unrelated text', () => {
        const pipe = new UiSdkMatchPipe();
        expect(pipe.transform('Open settings', 'set', 'startsWith')).toEqual([
            { text: 'Open settings', match: false },
        ]);
        expect(pipe.transform('Open settings', 'set', 'contains')).toEqual([
            { text: 'Open ', match: false },
            { text: 'set', match: true },
            { text: 'tings', match: false },
        ]);
    });

    it('preserves accents, Cyrillic, and emoji when splitting text', () => {
        const pipe = new UiSdkMatchPipe();
        expect(pipe.transform('🧑‍💻 Résumé — Настройки', 'resume')).toEqual([
            { text: '🧑‍💻 ', match: false },
            { text: 'Résumé', match: true },
            { text: ' — Настройки', match: false },
        ]);
        expect(pipe.transform('💻 Настройки', 'нстр').filter((segment) => segment.match).map((segment) => segment.text).join('')).toBe('Нстр');
    });

    it('keeps surrogate pairs intact when highlighting emoji', () => {
        expect(new UiSdkMatchPipe().transform('💻 Настройки', '💻')).toEqual([
            { text: '💻', match: true },
            { text: ' Настройки', match: false },
        ]);
    });

    it('preserves an empty label for both empty and nonempty queries', () => {
        const pipe = new UiSdkMatchPipe();
        for (const query of ['', 'missing']) {
            expect(pipe.transform('', query).map((segment) => segment.text).join('')).toBe('');
            expect(pipe.transform('', query).some((segment) => segment.match)).toBe(false);
        }
    });

    it.each(['', '  ', 'missing'])('preserves the original text without mark elements for query %j', (query) => {
        expect(new UiSdkMatchPipe().transform('Settings', query)).toEqual([
            { text: 'Settings', match: false },
        ]);
    });

    it('updates highlighting reactively and treats user labels as plain text', async () => {
        const fixture = TestBed.createComponent(MatchHost);
        await fixture.whenStable();
        expect(fixture.nativeElement.querySelector('mark')?.textContent).toBe('Set');

        fixture.componentInstance.text.set('<img src=x onerror="alert(1)">');
        fixture.componentInstance.query.set('img');
        await fixture.whenStable();
        expect(fixture.nativeElement.querySelector('img')).toBeNull();
        expect(fixture.nativeElement.querySelector('span')?.textContent).toBe('<img src=x onerror="alert(1)">');
        expect(fixture.nativeElement.querySelector('mark')?.textContent).toBe('img');

        fixture.componentInstance.query.set('missing');
        await fixture.whenStable();
        expect(fixture.nativeElement.querySelector('mark')).toBeNull();
    });

    it('preserves exact label textContent across template line breaks', async () => {
        const fixture = TestBed.createComponent(MatchHost);
        fixture.componentInstance.text.set('Open settings');
        fixture.componentInstance.query.set('os');
        await fixture.whenStable();

        expect(fixture.nativeElement.querySelector('[data-match-label]')?.textContent).toBe('Open settings');
    });
});

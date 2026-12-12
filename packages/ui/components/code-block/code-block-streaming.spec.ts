import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiCodeBlockComponent,
    type UiCodeBlockIncrementalHighlighter,
    type UiCodeBlockToken,
} from '@ui/components/code-block';

/**
 * Check adapter state type inference in a strict Angular template.
 */
@Component({
    imports: [UiCodeBlockComponent],
    template: '<ui-code-block code="typed" [incrementalHighlighter]="highlighter" />',
})
class TypedIncrementalCodeHost {
    /**
     * Use the completed line count as a simple immutable grammar state.
     */
    readonly highlighter: UiCodeBlockIncrementalHighlighter<number> = (code, _language, state) => ({
        tokens: [{ text: code, kind: 'keyword' }],
        state: (state ?? 0) + code.split('\n').length - 1,
    });
}

/**
 * Find the required code region through the public DOM.
 */
function codeElement(root: HTMLElement): HTMLElement {
    const code = root.querySelector<HTMLElement>('pre code');
    if (!code) throw new Error('Missing Code Block content.');
    return code;
}

describe('Incremental Code Block highlighting', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('tokenizes only new lines and the incomplete tail across ten appends to 5,000 lines', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent<number>);
        let source = Array.from({ length: 5000 }, (_, index) => `line ${index}`).join('\n');
        const initialLength = source.length;
        let processedCharacters = 0;
        const highlighter = vi.fn<UiCodeBlockIncrementalHighlighter<number>>(
            (code, _language, state) => {
                processedCharacters += code.length;
                return { tokens: [{ text: code, kind: 'keyword' }], state: (state ?? 0) + 1 };
            },
        );
        fixture.componentRef.setInput('code', source);
        fixture.componentRef.setInput('incrementalHighlighter', highlighter);
        await fixture.whenStable();
        const code = codeElement(fixture.nativeElement);
        const firstLine = code.querySelector('[data-line="1"]');
        expect(highlighter).toHaveBeenCalled();
        expect(code.querySelector('[data-token="keyword"]')).not.toBeNull();
        for (let index = 0; index < 10; index += 1) {
            source += `\nnext ${index}`;
            fixture.componentRef.setInput('code', source);
            await fixture.whenStable();
            expect(code.textContent).toBe(source);
            expect(code.querySelector('[data-line="1"]')).toBe(firstLine);
        }
        expect(processedCharacters).toBeLessThan(initialLength + 300);
        const calls = highlighter.mock.calls.length;
        fixture.componentRef.setInput('highlightedLines', [2]);
        await fixture.whenStable();
        expect(highlighter).toHaveBeenCalledTimes(calls);
    });

    it('preserves the concrete state type in Angular templates', async () => {
        const fixture = TestBed.createComponent(TypedIncrementalCodeHost);
        await fixture.whenStable();
        expect(
            codeElement(fixture.nativeElement).querySelector('[data-token="keyword"]')?.textContent,
        ).toBe('typed');
    });

    it('resumes multiline grammar from the last complete snapshot', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent<boolean>);
        const highlighter: UiCodeBlockIncrementalHighlighter<boolean> = (
            code,
            _language,
            state,
        ) => ({
            tokens: [{ text: code, kind: state || code.includes('open') ? 'string' : 'plain' }],
            state: !code.includes('close') && (state === true || code.includes('open')),
        });
        fixture.componentRef.setInput('code', 'open\ninside');
        fixture.componentRef.setInput('incrementalHighlighter', highlighter);
        await fixture.whenStable();
        fixture.componentRef.setInput('code', 'open\ninside\nclose\nplain');
        await fixture.whenStable();
        const code = codeElement(fixture.nativeElement);
        expect(code.querySelector('[data-line="2"] [data-token="string"]')?.textContent).toBe(
            'inside\n',
        );
        expect(code.querySelector('[data-line="4"] [data-token="plain"]')?.textContent).toBe(
            'plain',
        );
        expect(code.textContent).toBe('open\ninside\nclose\nplain');
    });

    it('resets incremental state on prefix changes, truncation, language changes, or adapter replacement', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent<number>);
        const highlighter = vi.fn<UiCodeBlockIncrementalHighlighter<number>>(
            (code, _language, state) => ({
                tokens: [{ text: code, kind: 'keyword' }],
                state: (state ?? 0) + 1,
            }),
        );
        fixture.componentRef.setInput('code', 'first\nold tail');
        fixture.componentRef.setInput('incrementalHighlighter', highlighter);
        await fixture.whenStable();
        fixture.componentRef.setInput('code', 'edited\nnew tail');
        await fixture.whenStable();
        expect(highlighter).toHaveBeenCalledWith('edited\n', 'text', undefined);
        fixture.componentRef.setInput('code', 'short');
        await fixture.whenStable();
        expect(highlighter).toHaveBeenCalledWith('short', 'text', undefined);
        fixture.componentRef.setInput('language', 'typescript');
        await fixture.whenStable();
        expect(highlighter).toHaveBeenCalledWith('short', 'typescript', undefined);
        const replacement = vi.fn<UiCodeBlockIncrementalHighlighter<number>>((code) => ({
            tokens: [{ text: code, kind: 'string' }],
            state: 100,
        }));
        fixture.componentRef.setInput('incrementalHighlighter', replacement);
        await fixture.whenStable();
        expect(replacement).toHaveBeenCalledExactlyOnceWith('short', 'typescript', undefined);
        expect(codeElement(fixture.nativeElement).textContent).toBe('short');
    });

    it.each(['throws', 'loses-text', 'sparse'] as const)(
        'falls back to plain text for the entire partial result and recovers after %s',
        async (failure) => {
            const fixture = TestBed.createComponent(UiCodeBlockComponent<number>);
            let fail = false;
            const highlighter = vi.fn<UiCodeBlockIncrementalHighlighter<number>>(
                (code, _language, state) => {
                    if (fail && code.includes('bad')) {
                        if (failure === 'throws') throw new Error('Grammar failed');
                        if (failure === 'loses-text')
                            return { tokens: [{ text: 'changed', kind: 'keyword' }] };
                        const sparse = new Array<UiCodeBlockToken>(1);
                        sparse.push({ text: code, kind: 'keyword' });
                        return { tokens: sparse };
                    }
                    return { tokens: [{ text: code, kind: 'keyword' }], state: (state ?? 0) + 1 };
                },
            );
            fixture.componentRef.setInput('code', 'prefix\ntail');
            fixture.componentRef.setInput('incrementalHighlighter', highlighter);
            await fixture.whenStable();
            fail = true;
            fixture.componentRef.setInput('code', 'prefix\ntail\nbad');
            await fixture.whenStable();
            const code = codeElement(fixture.nativeElement);
            expect(code.textContent).toBe('prefix\ntail\nbad');
            expect(code.querySelector('[data-token="keyword"]')).toBeNull();
            fail = false;
            fixture.componentRef.setInput('code', 'prefix\ntail\nbad\nrecovered');
            await fixture.whenStable();
            expect(highlighter).toHaveBeenCalledWith('prefix\ntail\nbad\n', 'text', undefined);
            expect(code.querySelector('[data-token="keyword"]')).not.toBeNull();
            expect(code.textContent).toBe('prefix\ntail\nbad\nrecovered');
        },
    );

    it('defers a trailing CR until LF arrives', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent<number>);
        const highlighter = vi.fn<UiCodeBlockIncrementalHighlighter<number>>(
            (code, _language, state) => ({
                tokens: [{ text: code, kind: 'plain' }],
                state: (state ?? 0) + (code.match(/\r\n/g)?.length ?? 0),
            }),
        );
        fixture.componentRef.setInput('code', 'first\r');
        fixture.componentRef.setInput('incrementalHighlighter', highlighter);
        await fixture.whenStable();
        fixture.componentRef.setInput('code', 'first\r\nsecond');
        await fixture.whenStable();
        expect(highlighter).toHaveBeenCalledWith('first\r\n', 'text', undefined);
        expect(highlighter).toHaveBeenLastCalledWith('second', 'text', 1);
        fixture.componentRef.setInput('code', 'first\r\nsecond\r\n');
        await fixture.whenStable();
        const code = codeElement(fixture.nativeElement);
        expect(code.textContent).toBe('first\r\nsecond\r\n');
        expect(code.querySelectorAll('[data-slot="code-block-line"]')).toHaveLength(3);
    });

    it('keeps published tokens stable if the adapter mutates an earlier array', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent);
        const returned: UiCodeBlockToken[][] = [];
        const highlighter: UiCodeBlockIncrementalHighlighter = (code) => {
            const tokens: UiCodeBlockToken[] = [{ text: code, kind: 'keyword' }];
            returned.push(tokens);
            return { tokens };
        };
        fixture.componentRef.setInput('code', 'prefix\ntail');
        fixture.componentRef.setInput('incrementalHighlighter', highlighter);
        await fixture.whenStable();
        for (const tokens of returned) tokens[0] = { text: 'corrupted', kind: 'number' };
        fixture.componentRef.setInput('code', 'prefix\ntail\nnext');
        await fixture.whenStable();
        const code = codeElement(fixture.nativeElement);
        expect(code.textContent).toBe('prefix\ntail\nnext');
        expect(code.querySelector('[data-line="1"] [data-token="keyword"]')?.textContent).toBe(
            'prefix\n',
        );
    });

    it('restores the full-source highlighter when incremental highlighting is disabled', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent);
        const legacy = vi.fn((code: string) => [{ text: code, kind: 'string' as const }]);
        const incremental: UiCodeBlockIncrementalHighlighter = (code) => ({
            tokens: [{ text: code, kind: 'keyword' }],
        });
        fixture.componentRef.setInput('code', 'one\ntwo');
        fixture.componentRef.setInput('highlighter', legacy);
        fixture.componentRef.setInput('incrementalHighlighter', incremental);
        await fixture.whenStable();
        expect(legacy).not.toHaveBeenCalled();
        fixture.componentRef.setInput('incrementalHighlighter', null);
        await fixture.whenStable();
        expect(legacy).toHaveBeenCalledExactlyOnceWith('one\ntwo', 'text');
        expect(
            codeElement(fixture.nativeElement).querySelector('[data-token="string"]'),
        ).not.toBeNull();
    });

    it('preserves source text when toggling plain mode, line numbers, and folding', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent);
        const source = 'first\n\nlast\n';
        fixture.componentRef.setInput('code', source);
        await fixture.whenStable();
        expect(codeElement(fixture.nativeElement).children).toHaveLength(0);
        fixture.componentRef.setInput('lineNumbers', true);
        await fixture.whenStable();
        expect(
            codeElement(fixture.nativeElement).querySelectorAll('[data-slot="code-block-line"]'),
        ).toHaveLength(4);
        expect(codeElement(fixture.nativeElement).textContent).toBe(source);
        fixture.componentRef.setInput('lineNumbers', false);
        await fixture.whenStable();
        expect(codeElement(fixture.nativeElement).children).toHaveLength(0);
        expect(codeElement(fixture.nativeElement).textContent).toBe(source);
    });

    it('highlights incrementally during SSR without browser APIs', async () => {
        TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
        const fixture = TestBed.createComponent(TypedIncrementalCodeHost);
        await fixture.whenStable();
        expect(codeElement(fixture.nativeElement).textContent).toBe('typed');
        expect(
            codeElement(fixture.nativeElement).querySelector('[data-token="keyword"]'),
        ).not.toBeNull();
    });
});

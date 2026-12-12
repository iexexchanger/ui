import { TestBed } from '@angular/core/testing';
import { Component, PLATFORM_ID, signal } from '@angular/core';
import { Clipboard } from '@angular/cdk/clipboard';
import {
    UiCodeBlockComponent,
    UiCodeBlockHeaderDirective,
    UiCodeBlockActionsDirective,
    UiCodeBlockFooterDirective,
    type UiCodeBlockHighlighter,
    type UiCodeBlockToken,
} from '@ui/components/code-block';

/**
 * Compose public parts with native links and an external model.
 */
@Component({
    imports: [
        UiCodeBlockComponent,
        UiCodeBlockHeaderDirective,
        UiCodeBlockActionsDirective,
        UiCodeBlockFooterDirective,
    ],
    template: `
        <ui-code-block
            code="first&#10;second"
            filename="hidden.ts"
            [showCopy]="false"
            collapsible
            [collapsedLines]="1"
            [(expanded)]="expanded"
        >
            <strong uiCodeBlockHeader>Пользовательская подпись</strong>
            <div uiCodeBlockActions><a href="/download">Скачать</a></div>
            <p uiCodeBlockFooter>Это пример без исполнения.</p>
        </ui-code-block>
    `,
})
class CodeBlockCompositionHost {
    /**
     * Exercise both directions of the public expanded binding through an external model.
     */
    readonly expanded = signal(false);
}

/**
 * Find the required Code Block part or report a composition error.
 */
function element<T extends Element>(root: HTMLElement, selector: string): T {
    const result = root.querySelector<T>(selector);
    if (!result) {
        throw new Error(`No Code Block element matches ${selector}.`);
    }
    return result;
}

describe('Safe Code Block text rendering', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('renders HTML and Angular markup as text while preserving spaces and line breaks', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent);
        const source = '<img src=x onerror="alert(1)">\n  {{ dangerous() }}\n';
        fixture.componentRef.setInput('code', source);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(element(host, 'pre code').textContent).toBe(source);
        expect(host.querySelector('img')).toBeNull();
    });

    it('updates text via a signal input without manual change detection', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent);
        fixture.componentRef.setInput('code', 'const old = true;');
        await fixture.whenStable();
        fixture.componentRef.setInput('code', 'const next = false;');
        await fixture.whenStable();
        expect(element(fixture.nativeElement, 'pre code').textContent).toBe('const next = false;');
    });

    it('keeps 5,000 plain lines in one text node during streaming appends', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent);
        let source = Array.from({ length: 5000 }, (_, index) => `line ${index}`).join('\n');
        fixture.componentRef.setInput('code', source);
        await fixture.whenStable();
        const code = element(fixture.nativeElement, 'pre code');
        const originalNode = code.firstChild;
        expect(code.children).toHaveLength(0);
        expect(code.childNodes).toHaveLength(1);
        for (let index = 0; index < 10; index += 1) {
            source += `\nnext ${index}`;
            fixture.componentRef.setInput('code', source);
            await fixture.whenStable();
            expect(code.childNodes).toHaveLength(1);
            expect(code.firstChild).toBe(originalNode);
            expect(code.textContent).toBe(source);
        }
    });

    it('shows the language, file, and an accessible scroll region', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent);
        fixture.componentRef.setInput('code', 'const value = 1;');
        fixture.componentRef.setInput('language', 'typescript');
        fixture.componentRef.setInput('filename', 'example.ts');
        fixture.componentRef.setInput('ariaLabel', 'Пример подключения');
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(element(host, '[data-slot="code-block-filename"]').textContent).toBe('example.ts');
        expect(element(host, '[data-slot="code-block-language"]').textContent).toBe('typescript');
        expect(element(host, 'pre').getAttribute('aria-label')).toBe('Пример подключения');
        expect(element(host, 'pre').getAttribute('tabindex')).toBe('0');
        expect(element(host, 'pre').getAttribute('role')).toBe('region');
    });

    it('marks lines and diffs without changing source text', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent);
        const source = 'first\r\nsecond\nthird';
        fixture.componentRef.setInput('code', source);
        fixture.componentRef.setInput('startLine', 10);
        fixture.componentRef.setInput('lineNumbers', true);
        fixture.componentRef.setInput('highlightedLines', [11]);
        fixture.componentRef.setInput('addedLines', [10, 12]);
        fixture.componentRef.setInput('removedLines', [12]);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const lines = host.querySelectorAll('[data-slot="code-block-line"]');
        expect(lines).toHaveLength(3);
        expect(lines[0]?.getAttribute('data-line')).toBe('10');
        expect(lines[0]?.getAttribute('data-diff')).toBe('added');
        expect(lines[0]?.getAttribute('role')).toBe('insertion');
        expect(lines[1]?.hasAttribute('data-highlighted')).toBe(true);
        expect(lines[2]?.getAttribute('data-diff')).toBe('removed');
        expect(lines[2]?.getAttribute('role')).toBe('deletion');
        expect(element(host, 'pre code').textContent).toBe(source);
    });

    it('folds lines, links the button to the code, and copies the full source', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent);
        const source = 'one\ntwo\nthree\nfour';
        const copy = vi.spyOn(TestBed.inject(Clipboard), 'copy').mockReturnValue(true);
        const copied = vi.fn();
        const expanded = vi.fn();
        const copiedSubscription = fixture.componentInstance.copied.subscribe(copied);
        const expandedSubscription = fixture.componentInstance.expanded.subscribe(expanded);
        fixture.componentRef.onDestroy(() => {
            copiedSubscription.unsubscribe();
            expandedSubscription.unsubscribe();
        });
        fixture.componentRef.setInput('code', source);
        fixture.componentRef.setInput('collapsible', true);
        fixture.componentRef.setInput('collapsedLines', 2);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const toggle = element<HTMLButtonElement>(host, '[data-slot="code-block-toggle"]');
        expect(host.querySelectorAll('[data-slot="code-block-line"]')).toHaveLength(2);
        expect(toggle.getAttribute('aria-controls')).toBe(element(host, 'pre').id);
        expect(toggle.getAttribute('aria-expanded')).toBe('false');
        element<HTMLButtonElement>(host, 'ui-clipboard button').click();
        await fixture.whenStable();
        expect(copy).toHaveBeenCalledExactlyOnceWith(source);
        expect(copied).toHaveBeenCalledExactlyOnceWith({ value: source, copied: true });
        toggle.click();
        await fixture.whenStable();
        expect(host.querySelectorAll('[data-slot="code-block-line"]')).toHaveLength(4);
        expect(toggle.getAttribute('aria-expanded')).toBe('true');
        expect(expanded).toHaveBeenCalledExactlyOnceWith(true);
    });

    it('accepts safe tokens and reruns the adapter only when source or language changes', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent);
        const highlighter = vi.fn<UiCodeBlockHighlighter>((code) => [
            { text: code.slice(0, 5), kind: 'keyword' },
            { text: code.slice(5), kind: 'plain' },
        ]);
        fixture.componentRef.setInput('code', 'const text = "<img>";\nnext();');
        fixture.componentRef.setInput('language', 'typescript');
        fixture.componentRef.setInput('highlighter', highlighter);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(element(host, '[data-token="keyword"]').textContent).toBe('const');
        expect(host.querySelector('img')).toBeNull();
        fixture.componentRef.setInput('highlightedLines', [1]);
        await fixture.whenStable();
        expect(highlighter).toHaveBeenCalledTimes(1);
        fixture.componentRef.setInput('language', 'javascript');
        await fixture.whenStable();
        expect(highlighter).toHaveBeenCalledTimes(2);
    });

    it.each(['throws', 'loses-text'] as const)(
        'preserves source text for invalid adapter output (%s)',
        async (failure) => {
            const fixture = TestBed.createComponent(UiCodeBlockComponent);
            const highlighter: UiCodeBlockHighlighter = () => {
                if (failure === 'throws') {
                    throw new Error('Unsupported language');
                }
                return [{ text: '<b>changed</b>', kind: 'tag' }];
            };
            fixture.componentRef.setInput('code', '<script>original</script>');
            fixture.componentRef.setInput('highlighter', highlighter);
            await fixture.whenStable();
            expect(element(fixture.nativeElement, 'pre code').textContent).toBe(
                '<script>original</script>',
            );
            expect(fixture.nativeElement.querySelector('script')).toBeNull();
            expect(element(fixture.nativeElement, '[data-token="plain"]').textContent).toBe(
                '<script>original</script>',
            );
        },
    );

    it('preserves composed parts, native actions, and external expansion control', async () => {
        const fixture = TestBed.createComponent(CodeBlockCompositionHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(element(host, '[data-slot="code-block-header-content"]').textContent).toContain(
            'Пользовательская подпись',
        );
        expect(host.querySelector('[data-slot="code-block-filename"]')).toBeNull();
        expect(element(host, '[data-slot="code-block-actions"] a').getAttribute('href')).toBe(
            '/download',
        );
        expect(element(host, '[data-slot="code-block-footer"]').textContent).toContain(
            'без исполнения',
        );
        expect(host.querySelector('ui-clipboard')).toBeNull();
        element<HTMLButtonElement>(host, '[data-slot="code-block-toggle"]').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.expanded()).toBe(true);
        fixture.componentInstance.expanded.set(false);
        await fixture.whenStable();
        expect(host.querySelectorAll('[data-slot="code-block-line"]')).toHaveLength(1);
    });

    it('retains CRLF across tokens, trailing empty lines, and empty source', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent);
        const highlighter: UiCodeBlockHighlighter = (code) =>
            Array.from(code, (text) => ({ text, kind: 'plain' }));
        fixture.componentRef.setInput('code', 'a\r\nb\r\nc\r');
        fixture.componentRef.setInput('highlighter', highlighter);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.querySelectorAll('[data-slot="code-block-line"]')).toHaveLength(4);
        expect(element(host, 'pre code').textContent).toBe('a\r\nb\r\nc\r');
        fixture.componentRef.setInput('code', '');
        await fixture.whenStable();
        expect(host.querySelectorAll('[data-slot="code-block-line"]')).toHaveLength(1);
        expect(element(host, 'pre code').textContent).toBe('');
        expect(element<HTMLButtonElement>(host, 'ui-clipboard button').disabled).toBe(true);
    });

    it('updates wrapping and height limits and normalizes numeric options', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent);
        fixture.componentRef.setInput('code', 'one\ntwo\nthree');
        fixture.componentRef.setInput('wrap', '');
        fixture.componentRef.setInput('maxHeight', '10rem');
        fixture.componentRef.setInput('startLine', Infinity);
        fixture.componentRef.setInput('collapsible', true);
        fixture.componentRef.setInput('collapsedLines', 1.9);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.hasAttribute('data-wrap')).toBe(true);
        expect(element<HTMLElement>(host, 'pre').style.maxHeight).toBe('10rem');
        expect(element(host, '[data-slot="code-block-line"]').getAttribute('data-line')).toBe('1');
        expect(host.querySelectorAll('[data-slot="code-block-line"]')).toHaveLength(1);
        fixture.componentRef.setInput('wrap', false);
        fixture.componentRef.setInput('maxHeight', null);
        fixture.componentRef.setInput('collapsedLines', NaN);
        await fixture.whenStable();
        expect(host.hasAttribute('data-wrap')).toBe(false);
        expect(element<HTMLElement>(host, 'pre').style.maxHeight).toBe('');
        expect(host.querySelectorAll('[data-slot="code-block-line"]')).toHaveLength(3);
        expect(host.querySelector('[data-slot="code-block-toggle"]')).toBeNull();
    });

    it('assigns distinct stable expansion relationships to adjacent blocks', async () => {
        const first = TestBed.createComponent(UiCodeBlockComponent);
        const second = TestBed.createComponent(UiCodeBlockComponent);
        for (const fixture of [first, second]) {
            fixture.componentRef.setInput('code', 'a\nb');
            fixture.componentRef.setInput('collapsible', true);
            fixture.componentRef.setInput('collapsedLines', 1);
        }
        await first.whenStable();
        await second.whenStable();
        const firstId = element(first.nativeElement, 'pre').id;
        const secondId = element(second.nativeElement, 'pre').id;
        expect(firstId).not.toBe(secondId);
        first.componentRef.setInput('code', 'updated\nsource');
        await first.whenStable();
        expect(element(first.nativeElement, 'pre').id).toBe(firstId);
        expect(
            element(first.nativeElement, '[data-slot="code-block-toggle"]').getAttribute(
                'aria-controls',
            ),
        ).toBe(firstId);
    });

    it('avoids Clipboard access before user interaction under the server PLATFORM_ID', async () => {
        TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
        const copy = vi.spyOn(TestBed.inject(Clipboard), 'copy');
        const fixture = TestBed.createComponent(UiCodeBlockComponent);
        fixture.componentRef.setInput('code', '<b>server code</b>');
        fixture.componentRef.setInput('collapsible', true);
        fixture.componentRef.setInput('collapsedLines', 1);
        await fixture.whenStable();
        expect(element(fixture.nativeElement, 'pre code').textContent).toBe('<b>server code</b>');
        expect(copy).not.toHaveBeenCalled();
    });

    it('bounds DOM size for long collapsed source text', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent);
        const source = Array.from({ length: 10000 }, (_, index) => `line ${index}`).join('\n');
        fixture.componentRef.setInput('code', source);
        fixture.componentRef.setInput('collapsible', true);
        fixture.componentRef.setInput('collapsedLines', 8);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.querySelectorAll('[data-slot="code-block-line"]')).toHaveLength(8);
        expect(host.querySelectorAll('[data-token]')).toHaveLength(8);
        expect(element(host, 'pre code').textContent).toBe(
            Array.from({ length: 8 }, (_, index) => `line ${index}\n`).join(''),
        );
    });

    it('removes an empty header when labels and copying are disabled', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent);
        fixture.componentRef.setInput('code', 'plain text');
        fixture.componentRef.setInput('language', '');
        fixture.componentRef.setInput('showCopy', false);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.querySelector('[data-slot="code-block-header"]')).toBeNull();
        expect(element(host, 'pre code').textContent).toBe('plain text');
    });

    it('preserves exact line numbers when startLine exceeds the safe integer range', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent);
        fixture.componentRef.setInput('code', 'a\nb\nc');
        fixture.componentRef.setInput('startLine', Number.MAX_SAFE_INTEGER);
        fixture.componentRef.setInput('lineNumbers', true);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(
            Array.from(host.querySelectorAll('[data-slot="code-block-line"]'), (line) =>
                line.getAttribute('data-line'),
            ),
        ).toEqual(['1', '2', '3']);
    });

    it('preserves source text for sparse token arrays', async () => {
        const fixture = TestBed.createComponent(UiCodeBlockComponent);
        const highlighter: UiCodeBlockHighlighter = (code) => {
            const tokens = new Array<UiCodeBlockToken>(1);
            tokens.push({ text: code, kind: 'plain' });
            return tokens;
        };
        fixture.componentRef.setInput('code', 'original\nnext');
        fixture.componentRef.setInput('highlighter', highlighter);
        await fixture.whenStable();
        expect(element(fixture.nativeElement, 'pre code').textContent).toBe('original\nnext');
    });
});

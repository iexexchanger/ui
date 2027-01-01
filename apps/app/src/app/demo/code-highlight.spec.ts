import { highlight } from './code-highlight';

/**
 * Checks the text readers see and copy, along with token boundaries. Layout and colors can vary
 * independently.
 */
describe('Syntax highlighting for examples', () => {
    it('distinguishes markup and control flow from text and comments', () => {
        const source = [
            '@if (visible()) {',
            '  <!-- <span (click)="ignore()"> -->',
            '  @for (item of items; track item.id) {',
            '    <ui-link *ngIf="ok" [icon]="check" (click)="save(item)" disabled>Here’s a link</ui-link>',
            '  }',
            '}',
        ].join('\r\n');
        const tokens = highlight(source, 'html');
        expect(tokens.map((token) => token.text).join('')).toBe(source);
        expect(
            tokens.filter((token) => token.kind === 'attribute').map((token) => token.text),
        ).toEqual(['*ngIf', '[icon]', '(click)', 'disabled']);
        expect(tokens).toContainEqual({ kind: 'tag', text: '<ui-link' });
        expect(tokens).toContainEqual({ kind: 'string', text: '"save(item)"' });
        expect(tokens).toContainEqual({ kind: 'keyword', text: '@if' });
        expect(tokens).toContainEqual({ kind: 'keyword', text: '@for' });
        expect(tokens).toContainEqual({
            kind: 'comment',
            text: '<!-- <span (click)="ignore()"> -->',
        });
    });

    it('distinguishes TypeScript decorators, types, function calls, numbers, and strings', () => {
        const source = [
            '@Component({selector: "app-demo"})',
            'export class Preview {',
            '  /* init */ readonly width = signal(2.5);',
            '  save(id: number): void { this.log("https://example.org", id); }',
            '}',
        ].join('\n');
        const tokens = highlight(source, 'typescript');
        expect(tokens.map((token) => token.text).join('')).toBe(source);
        expect(tokens).toContainEqual({ kind: 'keyword', text: '@Component' });
        expect(tokens).toContainEqual({ kind: 'type', text: 'Preview' });
        expect(tokens).toContainEqual({ kind: 'type', text: 'number' });
        expect(tokens).toContainEqual({ kind: 'function', text: 'signal' });
        expect(tokens).toContainEqual({ kind: 'function', text: 'log' });
        expect(tokens).toContainEqual({ kind: 'number', text: '2.5' });
        expect(tokens).toContainEqual({ kind: 'string', text: '"https://example.org"' });
        expect(tokens).toContainEqual({ kind: 'comment', text: '/* init */' });
    });

    it('keeps an unfinished string or comment in one token while typing', () => {
        const comment = '<!--'.repeat(3000);
        const unfinished = '"' + 'test\\'.repeat(20000);
        expect(highlight(unfinished, 'typescript')).toEqual([{ kind: 'string', text: unfinished }]);
        expect(highlight(comment, 'html')).toEqual([{ kind: 'comment', text: comment }]);
        expect(highlight('🦊'.repeat(4000), 'html')).toHaveLength(1);
    });

    it('preserves argument boundaries within a command and line breaks between commands', () => {
        const command = 'pnpm  run cli --cwd ../app';
        const tokens = highlight(command, 'terminal');
        expect(tokens.map((token) => token.text).join('')).toBe(command);
        expect(tokens).toContainEqual({ kind: 'argument', text: '--cwd' });
        const script = command + '\npnpm run dev';
        expect(highlight(script, 'terminal')).toEqual([{ kind: 'plain', text: script }]);
    });

    it('keeps flags intact in wrapped setup steps and preserves every line for copying', () => {
        const script = 'npx @iexexchanger/ui-cli@latest add button --save-base\nnpm install';
        const tokens = highlight(script, 'terminal', true);
        expect(tokens).toContainEqual({ kind: 'argument', text: '--save-base' });
        expect(tokens.map((token) => token.text).join('')).toBe(script);
    });

    /**
     * Large pastes should limit the number of DOM nodes while keeping every character
     * accessible through the last line.
     */
    it.each([
        ['html', '<div class="box">Text</div>'],
        ['typescript', 'const value = 42;\n'],
        ['terminal', 'run code '],
    ])('caps the number of %s tokens without truncating the source', (language, example) => {
        const source = example.repeat(5000) + 'end';
        const tokens = highlight(source, language);
        expect(tokens.length).toBeLessThanOrEqual(4096);
        expect(tokens[0]?.kind).not.toBe('plain');
        expect(tokens.at(-1)?.kind).toBe('plain');
        expect(tokens.map((token) => token.text).join('')).toBe(source);
    });
});

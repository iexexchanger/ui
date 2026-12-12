import { describe, expect, it } from 'vitest';
import { formatExample } from './format-example';

/**
 * Uses Prettier's browser plugins to check the code users see and copy from the editor.
 */
describe('Formatting documentation examples', () => {
    /**
     * Parse directives, bindings, and interpolations as Angular syntax, including attribute
     * expressions and nested control flow.
     */
    it('formats Angular control flow and expressions', async () => {
        const source =
            '@if(active&&ready){<p *ngIf="a&&b" (click)="save(id,flag)">{{name|uppercase}}</p>}';
        const result = await formatExample(source, 'html');
        expect(result).toContain('@if (active && ready) {\n    <p');
        expect(result).toContain('*ngIf="a && b"');
        expect(result).toContain('(click)="save(id, flag)"');
        expect(result).toContain('{{ name | uppercase }}');
        expect(result).toMatch(/\n}$/);
        expect(await formatExample(result, 'html')).toBe(result);
    });

    /**
     * Spaces between inline elements and indentation inside pre affect the visible text.
     * Preserve both when trimming the final newline.
     */
    it('preserves the difference between spaced and adjacent HTML text', async () => {
        const source = '<p><b>One</b> <i>two</i><span>!</span></p><pre>  a   b  </pre>';
        const result = await formatExample(source, 'html');
        expect(result).toContain('<b>One</b> <i>two</i><span>!</span>');
        expect(result).toContain('<pre>  a   b  </pre>');
    });

    /**
     * Normalize line breaks and indentation in code while preserving string contents, including
     * trailing spaces.
     */
    it('formats TypeScript with four-space indentation and no trailing blank line', async () => {
        const source =
            'export function welcome(name:string):string{\r\nreturn "Hi  "+name}\r\n\r\n';
        const result = await formatExample(source, 'typescript');
        expect(result).toBe(
            "export function welcome(name: string): string {\n    return 'Hi  ' + name;\n}",
        );
        expect(await formatExample(result, 'typescript')).toBe(result);
    });

    /**
     * In a narrow editor, long object literals can wrap between properties while keeping a
     * string value on one line.
     */
    it('wraps a long object literal at property boundaries', async () => {
        const source =
            'const release={channel:"stable",version:"1.2",notes:"Keyboard navigation and shortcut labels"}';
        const result = await formatExample(source, 'typescript');
        expect(result).toContain("const release = {\n    channel: 'stable',");
        expect(result).toContain("\n    notes: 'Keyboard navigation and shortcut labels',\n};");
    });

    /**
     * Single-file examples require parsing the template inside the decorator. Ordinary
     * TypeScript strings remain data.
     */
    it('parses expressions in an inline Angular component template', async () => {
        const source =
            '@Component({template:`<button [disabled]="busy||offline">{{title()}}</button>`}) class Panel { readonly text = "a||b"; }';
        const result = await formatExample(source, 'typescript');
        expect(result).toContain('[disabled]="busy || offline"');
        expect(result).toContain('{{ title() }}');
        expect(result).toContain("readonly text = 'a||b';");
    });

    /**
     * Reject the promise on errors so the editor can keep the original source. Empty input is a
     * valid result.
     */
    it('returns an empty string for empty input and propagates syntax errors to the caller', async () => {
        await expect(formatExample('  \n ', 'html')).resolves.toBe('');
        await expect(formatExample('const missing = ;', 'typescript')).rejects.toThrow();
        await expect(formatExample('<div><span></div>', 'html')).rejects.toThrow();
    });
});

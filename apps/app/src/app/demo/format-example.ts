import type { Plugin } from 'prettier';

/**
 * Formats source on request. The browser loads Prettier and the required parsers the first time
 * the user formats each language.
 *
 * @param source Editable example with its original whitespace.
 * @param language Source language. HTML uses Angular template syntax.
 * @returns Formatted code without the final newline Prettier adds.
 * @throws The promise rejects on load or parse failure so the editor can keep the input.
 */
export async function formatExample(
    source: string,
    language: 'html' | 'typescript',
): Promise<string> {
    if (!source.trim()) return '';

    // ESTree prints both TypeScript and expressions in Angular bindings.
    const pluginImports: Promise<Plugin>[] = [import('prettier/plugins/estree')];
    if (language === 'typescript') {
        pluginImports.push(import('prettier/plugins/typescript'));
    }
    // Component examples embed HTML in the decorator's template field. Other TypeScript
    // snippets can skip markup parsing.
    if (language === 'html' || /\btemplate\s*:\s*`/.test(source)) {
        pluginImports.push(import('prettier/plugins/html'), import('prettier/plugins/angular'));
    }

    const [{ format }, plugins] = await Promise.all([
        import('prettier/standalone'),
        Promise.all(pluginImports),
    ]);
    const formatted = await format(source, {
        parser: language === 'html' ? 'angular' : 'typescript',
        plugins,
        tabWidth: 4,
        printWidth: 88,
        singleQuote: true,
        endOfLine: 'lf',
        htmlWhitespaceSensitivity: 'css',
    });
    return formatted.replace(/\n$/, '');
}

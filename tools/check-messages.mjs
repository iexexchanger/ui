// @ts-check
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Keep the delimiters so an empty literal stays distinct from an omitted argument.
const literal = /(?:'(?:\\.|[^'\\\r\n])*'|"(?:\\.|[^"\\\r\n])*")/u.source;
const localized = /\$localize`:@@[\w.-]+:[^`]*`/u.source;
const labelCall = new RegExp(
    String.raw`(?:\buiLabel\(\s*[\w.]+,\s*|\[uiAriaMessage\]\s*=\s*["']\[\s*)` +
        String.raw`['"]([\w.-]+)['"],\s*(${literal})(?:,\s*(${literal}))?`,
    'gu',
);
const textCall = new RegExp(
    String.raw`\b(?:text|translateUi)\(\s*['"]([\w.-]+)['"],\s*` +
        String.raw`(?:${localized}|(${literal})),\s*(${literal})(?:,\s*(${literal}))?`,
    'gu',
);

/**
 * Collect literal translation pairs in components, external templates and behavior code.
 * Shared IDs are legal only when both languages agree. Dynamic dictionaries continue
 * to use their own runtime tests.
 * @param {string[]} sources Source snippets in registry order.
 */
export function checkMessages(sources) {
    /** @type {Map<string,string>} */
    const original = new Map();
    /** @type {Map<string,{id:string,en:string,ru:string}>} */
    const messages = new Map();
    /** @type {string[]} */
    const errors = [];
    /**
     * Preserve repeated uses of the same phrase without permitting conflicting IDs.
     * @param {string} id Angular translation identifier.
     * @param {string} ru Source string in the untranslated build.
     */
    function record(id, ru) {
        if (original.has(id) && original.get(id) !== ru)
            errors.push('Conflicting source for ' + id);
        original.set(id, ru);
    }
    /**
     * Resolve the original string after reading the complete source tree.
     * @param {string} id Locale map key.
     * @param {string} en English fallback.
     * @param {string} [ru] Explicit Russian fallback.
     */
    function add(id, en, ru) {
        const names = Array.from(en.matchAll(/\{(\w+)\}/gu), (m) => m[1]);
        let index = 0;
        const source = (ru ?? original.get(id) ?? '').replace(
            /\$\{[^}]+\}(?::(\w+):)?/gu,
            (_, alias) => '{' + (alias ?? names[index++] ?? 'unknown') + '}',
        );
        const translated = Array.from(source.matchAll(/\{(\w+)\}/gu), (m) => m[1]);
        if (names.sort().join('|') !== translated.sort().join('|'))
            errors.push('Placeholder mismatch for ' + id);
        if (!source.trim() || !en.trim()) errors.push('Empty translation for ' + id);
        const previous = messages.get(id);
        if (previous && (previous.en !== en || previous.ru !== source))
            errors.push('Conflicting messages for ' + id);
        messages.set(id, { id, en, ru: source });
    }
    for (const source of sources) {
        for (const match of source.matchAll(/\$localize`:@@([\w.-]+):([^`]*)`/gu))
            record(match[1], match[2]);
        for (const match of source.matchAll(
            /uiLocalizedAria\s*=\s*(?:"([^"]*)"|'([^']*)')\s+i18n-uiLocalizedAria\s*=\s*["']@@([\w.-]+)["']/gu,
        ))
            record(match[3], match[1] ?? match[2]);
        for (const match of source.matchAll(
            /<[\w-]+[^>]*\saria-label\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>/gu,
        )) {
            if (!/\si18n-aria-label(?=[\s=>])/u.test(match[0]))
                errors.push('Untranslated aria-label ' + (match[1] ?? match[2]));
        }
    }
    for (const source of sources) {
        for (const [, id, en, ru] of source.matchAll(labelCall)) {
            add(id, en.slice(1, -1), ru?.slice(1, -1));
        }
        for (const [, id, fallback, en, ru] of source.matchAll(textCall)) {
            add(id, en.slice(1, -1), (ru ?? fallback)?.slice(1, -1));
        }
    }
    for (const id of original.keys())
        if (!messages.has(id)) errors.push('Missing runtime translation for ' + id);
    return {
        messages: [...messages.values()].sort((a, b) => a.id.localeCompare(b.id, 'en')),
        errors,
    };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const paths = readdirSync('packages/ui', { recursive: true, encoding: 'utf8' }).filter(
        (name) =>
            /\.(ts|html)$/u.test(name) &&
            !name.endsWith('.spec.ts') &&
            !name.startsWith('integrations/'),
    );
    const report = checkMessages(
        paths.sort().map((name) => readFileSync(join('packages/ui', name), 'utf8')),
    );
    if (process.argv.includes('--report')) {
        mkdirSync('dist/verification', { recursive: true });
        writeFileSync('dist/verification/messages.json', JSON.stringify(report, null, 2) + '\n');
    }
    console.log('Checked', report.messages.length, 'runtime message IDs.');
    for (const error of report.errors) console.error(error);
    if (report.errors.length) process.exitCode = 1;
}

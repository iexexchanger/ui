// @ts-check
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { emitGeneratedFile, requireObject } from './generation.mjs';

/** @typedef {Readonly<Record<string, string>>} TokenMap */
/**
 * @typedef {object} Tokens
 * @property {TokenMap} light Light palette and shared values.
 * @property {TokenMap} dark Dark palette overrides.
 * @property {TokenMap} tailwind Tailwind utilities mapped to shared variables.
 * @property {Readonly<Record<string, TokenMap>>} density Named sizing scales.
 * @property {TokenMap} reducedMotion Durations for reduced motion.
 */

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const checkOnly = process.argv.includes('--check');
const TOKEN_NAME_PATTERN = /^--[a-z][a-z0-9-]*$/;
const DENSITY_NAME_PATTERN = /^[a-z][a-z0-9-]*$/;

/**
 * Validate values before generating CSS so a string cannot close a declaration or introduce a
 * selector. Build the typed result from checked fields.
 * @param {unknown} value Map from the source JSON.
 * @param {string} label Section name.
 * @returns {TokenMap}
 */
function readTokenMap(value, label) {
    /** @type {Array<[string, string]>} */
    const entries = Object.entries(requireObject(value, label)).map(([name, token]) => {
        if (!TOKEN_NAME_PATTERN.test(name) || typeof token !== 'string'
            || token.trim().length === 0 || /[;{}\r\n]/.test(token)) {
            throw new Error(`Invalid token ${label}.${name}.`);
        }

        return [name, token];
    });

    return Object.fromEntries(entries);
}

/**
 * Validates the version and each palette before generating selectors or declarations.
 * @param {unknown} raw Raw file contents before validation.
 * @returns {Tokens}
 */
function readTokens(raw) {
    const manifest = requireObject(raw, 'tokens.json');
    if (manifest['schemaVersion'] !== 1) {
        throw new Error('Unsupported token schema version.');
    }

    /** @type {Array<[string, TokenMap]>} */
    const density = Object.entries(requireObject(manifest['density'], 'density')).map(([name, values]) => {
        if (!DENSITY_NAME_PATTERN.test(name)) {
            throw new Error(`Invalid density scale name ${name}.`);
        }

        return [name, readTokenMap(values, `density.${name}`)];
    });

    return {
        light: readTokenMap(manifest['light'], 'light'),
        dark: readTokenMap(manifest['dark'], 'dark'),
        tailwind: readTokenMap(manifest['tailwind'], 'tailwind'),
        density: Object.fromEntries(density),
        reducedMotion: readTokenMap(manifest['reducedMotion'], 'reducedMotion'),
    };
}

/**
 * Preserve key order to keep output comparisons predictable.
 * @param {string} selector CSS selector or directive.
 * @param {TokenMap} values Validated variables.
 * @param {string | null} colorScheme Color scheme for native browser controls.
 * @returns {string}
 */
function renderBlock(selector, values, colorScheme = null) {
    const declarations = Object.entries(values).map(([name, value]) => `  ${name}: ${value};`);
    if (colorScheme !== null) {
        declarations.unshift(`  color-scheme: ${colorScheme};`);
    }

    return `${selector} {\n${declarations.join('\n')}\n}`;
}

/**
 * Reuses the existing density scales for task presets. Repeating the default scale lets an
 * account panel restore its normal spacing inside a compact workspace. Explicit density on
 * the same element is emitted last so callers can still override each sizing scale.
 *
 * @param {Tokens} tokens Validated source palettes and sizing scales.
 * @returns {string[]} Scoped sizing rules with no changes to standalone controls.
 */
function renderTasks(tokens) {
    const compact = tokens.density['compact'];
    const comfortable = tokens.density['comfortable'];
    if (!compact || !comfortable) {
        throw new Error('Task presets require compact and comfortable scales.');
    }
    const defaults = Object.keys(compact).map((name) => {
        if (!Object.hasOwn(tokens.light, name) || !Object.hasOwn(comfortable, name)) {
            throw new Error(`Incomplete control scale for ${name}.`);
        }
        return [name, tokens.light[name]];
    });
    return [
        renderBlock('[data-ui-task="operator"]', compact),
        renderBlock('[data-ui-task="account"]', Object.fromEntries(defaults)),
        renderBlock('[data-ui-task="touch"]', comfortable),
    ];
}

const raw = /** @type {unknown} */ (JSON.parse(readFileSync(join(root, 'packages/ui/styles/tokens.json'), 'utf8')));
const tokens = readTokens(raw);
const reducedMotion = renderBlock(':root', tokens.reducedMotion)
    .split('\n')
    .map((line) => `  ${line}`)
    .join('\n');
const contents =
    [
        '/* Generated from tokens.json and foundation-states.css. Run pnpm run tokens:check to detect manual edits. */',
        '@custom-variant dark (&:where(.dark, .dark *));',
        renderBlock('@theme inline', tokens.tailwind),
        renderBlock(':root', tokens.light, 'light'),
        renderBlock('.dark', tokens.dark, 'dark'),
        ...renderTasks(tokens),
        ...Object.entries(tokens.density).map(([name, values]) =>
            renderBlock(`[data-ui-density="${name}"]`, values),
        ),
        renderBlock('[data-ui-motion="reduced"]', tokens.reducedMotion),
        `@media (prefers-reduced-motion: reduce) {\n${reducedMotion}\n}`,
        readFileSync(join(root, 'tools/foundation-states.css'), 'utf8').trim(),
    ].join('\n\n') + '\n';

emitGeneratedFile(join(root, 'packages/ui/styles/foundation.css'), contents, checkOnly, 'pnpm run tokens:build');
process.stdout.write(
    `${checkOnly ? 'Verified' : 'Generated'} tokens for `
    + `${Object.keys(tokens.light).length} light and ${Object.keys(tokens.dark).length} dark values.\n`,
);

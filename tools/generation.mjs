// @ts-check
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * Share one write policy across generators. Check mode never writes. Skip identical files during
 * generation so watchers stay idle.
 * @param {string} targetPath Absolute output path.
 * @param {string} contents Expected text.
 * @param {boolean} checkOnly Compare without writing.
 * @param {string} rebuildCommand Command to regenerate stale output.
 * @returns {void}
 */
export function emitGeneratedFile(targetPath, contents, checkOnly, rebuildCommand) {
    const current = existsSync(targetPath) ? readFileSync(targetPath, 'utf8') : null;
    if (current === contents) {
        return;
    }
    if (checkOnly) {
        throw new Error(`Generated file ${targetPath} is out of date. Run ${rebuildCommand}.`);
    }

    mkdirSync(dirname(targetPath), { recursive: true });
    writeFileSync(targetPath, contents);
}

/**
 * Checks an external JSON object before reading its fields.
 * @param {unknown} value Parsed JSON.
 * @param {string} label Section name for diagnostics.
 * @returns {Record<string, unknown>}
 */
export function requireObject(value, label) {
    if (!isObject(value)) {
        throw new Error(`Expected an object for ${label}.`);
    }

    return value;
}

/**
 * @param {unknown} value Value to check.
 * @returns {value is Record<string, unknown>}
 */
function isObject(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

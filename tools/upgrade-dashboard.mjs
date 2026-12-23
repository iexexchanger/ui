// @ts-check
import { readFileSync, statSync } from 'node:fs';

/**
 * A consumer chooses an application alias and exports aggregate counts and public identifiers.
 * Paths, check logs and source text are deliberately outside this contract.
 * @typedef {{app:string, revision:string, conflicts:number, deprecated:string[], bundleDelta:number, failedChecks:string[]}} Report
 */

const keys = ['app', 'revision', 'conflicts', 'deprecated', 'bundleDelta', 'failedChecks'];
const label = /^[A-Za-z][A-Za-z0-9_.-]{0,95}$/;

/**
 * Allows lists of public API members or check names only. Duplicates would exaggerate priority.
 * @param {unknown} value Decoded metadata.
 * @returns {value is string[]} Whether all labels are distinct machine identifiers.
 */
function identifiers(value) {
    return (
        Array.isArray(value) &&
        value.every((item) => typeof item === 'string' && label.test(item)) &&
        value.length === new Set(value).size
    );
}

/**
 * Validates each field before it can enter a table or JSON export.
 * @param {unknown} value Untrusted JSON.
 * @returns {value is Report} Whether the object exactly matches the public report schema.
 */
function isReport(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    return (
        Object.keys(value).every((key) => keys.includes(key)) &&
        'app' in value &&
        typeof value.app === 'string' &&
        label.test(value.app) &&
        'revision' in value &&
        typeof value.revision === 'string' &&
        /^[a-f0-9]{7,64}$/i.test(value.revision) &&
        'conflicts' in value &&
        typeof value.conflicts === 'number' &&
        Number.isSafeInteger(value.conflicts) &&
        value.conflicts >= 0 &&
        'bundleDelta' in value &&
        Number.isSafeInteger(value.bundleDelta) &&
        'deprecated' in value &&
        identifiers(value.deprecated) &&
        'failedChecks' in value &&
        identifiers(value.failedChecks)
    );
}

/**
 * Reads one explicitly supplied metadata file. Do not include file paths, parse errors or
 * submitted values in diagnostics since these can contain private project information.
 * @param {string} path Path supplied by the report owner.
 * @param {number} index Zero-based argument index.
 * @returns {Report} A complete report ready for display.
 */
function readReport(path, index) {
    try {
        const file = statSync(path);
        if (file.isFile() && file.size <= 65536) {
            /** @type {unknown} */
            const value = JSON.parse(readFileSync(path, 'utf8'));
            if (isReport(value)) return value;
        }
    } catch {
        // Use the same diagnostic for malformed JSON and inaccessible files.
    }
    throw new Error('Check the schema, file type and 64 KiB limit for report ' + (index + 1) + '.');
}

/**
 * Prioritizes broken checks, then conflicts, retired API use and the largest bundle growth.
 * @param {Report} a First application.
 * @param {Report} b Second application.
 * @returns {number} Sort order with a deterministic application alias tie-breaker.
 */
function byPriority(a, b) {
    return (
        b.failedChecks.length - a.failedChecks.length ||
        b.conflicts - a.conflicts ||
        b.deprecated.length - a.deprecated.length ||
        b.bundleDelta - a.bundleDelta ||
        a.app.localeCompare(b.app, 'en')
    );
}

/**
 * Returns a portable local Markdown table without embedding uploaded source or diagnostics.
 * @param {Report[]} rows Reports in review order.
 * @returns {string} One line per application.
 */
function table(rows) {
    return [
        '| Application | Pinned revision | Conflicts | Deprecated APIs | Gzip change (bytes) | Failed checks |',
        '| --- | --- | ---: | --- | ---: | --- |',
        ...rows.map(
            (row) =>
                '| ' +
                [
                    row.app,
                    row.revision,
                    row.conflicts,
                    row.deprecated.join(', ') || '—',
                    row.bundleDelta,
                    row.failedChecks.join(', ') || '—',
                ].join(' | ') +
                ' |',
        ),
    ].join('\n');
}

/**
 * Returns all rows together so malformed inputs cannot leave a partial upgrade report.
 * @param {string[]} args Explicit local metadata paths with an optional leading JSON flag.
 * @returns {string} Printable Markdown or structured JSON.
 */
function dashboard(args) {
    const json = args[0] === '--json';
    const paths = json ? args.slice(1) : args;
    if (!paths.length) throw new Error('Supply [--json] report.json [report.json ...].');
    const rows = paths.map(readReport).sort(byPriority);
    if (new Set(rows.map((row) => row.app)).size !== rows.length) {
        throw new Error('Supply one report per application alias.');
    }
    return json ? JSON.stringify(rows, null, 2) : table(rows);
}

try {
    process.stdout.write(dashboard(process.argv.slice(2)) + '\n');
} catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid input.';
    process.stderr.write('Upgrade dashboard — ' + message + '\n');
    process.exitCode = 1;
}

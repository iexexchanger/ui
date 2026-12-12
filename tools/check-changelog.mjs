// @ts-check
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { requireObject } from './generation.mjs';

const statuses = new Set(['unreleased', 'published']);
const categories = new Set(['feature', 'improvement', 'fix', 'breaking']);
const root = dirname(dirname(fileURLToPath(import.meta.url)));
// Load navigation as source. Vite turns a relative new URL into an HTTP asset URL, which Node's
// module loader cannot open.
const navigation = pathToFileURL(join(root, 'apps/app/src/app/demo/navigation.ts'));
/** @type {typeof import('../apps/app/src/app/demo/navigation')} */
const { MAIN_LINKS, DOC_LINKS, DESIGN_LINKS, DEMO_SECTIONS } = await import(navigation.href);
const pages = new Set([
    ...[...MAIN_LINKS, ...DOC_LINKS, ...DESIGN_LINKS].map((link) => link.path),
    ...DEMO_SECTIONS.map((section) => '/' + section.path),
]);

/**
 * Distinguishes a missing field from a valid empty array.
 * @param {unknown} value Field value.
 * @param {string} path Location in the changelog or registry for diagnostics.
 * @returns {readonly unknown[]} Entries whose structure still needs checking.
 */
function list(value, path) {
    if (!Array.isArray(value)) throw new Error(`${path} must be an array.`);
    return value;
}

/**
 * Checks required text and optional uniqueness within the list.
 * @param {unknown} value Field value.
 * @param {string} path Location in the source data.
 * @param {Set<string>} [seen] Previously seen values in this list.
 * @returns {string} Original text, preserving typos in links and keys for diagnostics.
 */
function text(value, path, seen) {
    if (typeof value !== 'string' || !value.trim()) {
        throw new Error(`${path} must be a nonempty string.`);
    }
    if (seen?.has(value.trim())) throw new Error(`${path} duplicates "${value}".`);
    seen?.add(value.trim());
    return value;
}

/**
 * Validate paths before URL normalization can hide parent segments. Build a stable key to compare
 * links in the same entry.
 * @param {string} value Changelog link with query and fragment.
 * @param {string} path Location in the source entry.
 * @param {ReadonlySet<string>} names Components available in the registry.
 * @returns {string} Canonical URL with sorted query parameters and no empty delimiters.
 */
function linkTarget(value, path, names) {
    if (!value.startsWith('/') || value.startsWith('//') || /[\\\s]/.test(value)) {
        throw new Error(`${path} must link to a local showcase page.`);
    }
    try {
        decodeURIComponent(value);
    } catch {
        throw new Error(`${path} contains invalid URL encoding.`);
    }
    // app.routes.ts redirects two old URLs. Count each old and current pair as a single
    // destination.
    const pathname = value.split(/[?#]/, 1)[0].replace(/\/$/, '') || '/';
    const route =
        pathname === '/docs'
            ? '/docs/introduction'
            : pathname.replace(/^\/reference\//, '/components/');
    const component = /^\/components\/([^/]+)$/.exec(route)?.[1];
    if (component) {
        if (!names.has(component)) {
            throw new Error(`${path} references an unknown component "${component}".`);
        }
    } else if (!pages.has(route)) {
        throw new Error(`${path} references an unknown route "${route}".`);
    }
    const url = new URL(value, 'https://local.invalid');
    url.searchParams.sort();
    return JSON.stringify([
        route,
        url.searchParams.toString(),
        decodeURIComponent(url.hash.slice(1)),
    ]);
}

/**
 * Validate links against the same names used for the entry's components. Exclude external URLs,
 * including protocol-relative links.
 * @param {unknown} links Contents of the links field.
 * @param {string} path Field path within the changelog.
 * @param {ReadonlySet<string>} names Valid component names from the registry.
 * @returns {void}
 */
function checkLinks(links, path, names) {
    /** @type {Set<string>} */
    const seen = new Set();
    for (const [index, item] of list(links, path).entries()) {
        const key = `${path}[${index}]`;
        const link = requireObject(item, key);
        text(link['title'], `${key}.title`);
        const field = `${key}.path`;
        const target = linkTarget(text(link['path'], field), field, names);
        if (seen.has(target)) throw new Error(`${field} duplicates a link in this entry.`);
        seen.add(target);
    }
}

/**
 * Round-trip the date through UTC because Date rolls invalid days such as April 31 into the next
 * month. The result is independent of today's date.
 * @param {string} date Calendar date to check.
 * @returns {boolean} Whether the value is a real date in YYYY-MM-DD format.
 */
function isCalendarDate(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const parsed = new Date(`${date}T00:00:00Z`);
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

/**
 * Checks identifiers, copy, and links. Validate chronology separately for each status so drafts
 * cannot affect published order.
 * @param {unknown} source Imported CHANGELOG data.
 * @param {ReadonlySet<string>} names Registry component names.
 * @returns {void}
 * @throws {Error} Identifies the first invalid field and its source path.
 */
export function checkChangelog(source, names) {
    /** @type {Set<string>} */
    const ids = new Set();
    /** @type {Map<string, string>} */
    const dates = new Map();
    for (const [index, entry] of list(source, 'CHANGELOG').entries()) {
        const key = `CHANGELOG[${index}]`;
        const row = requireObject(entry, key);
        const id = text(row['id'], `${key}.id`, ids);
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
            throw new Error(`${key}.id must use lowercase ASCII letters, digits, and hyphens.`);
        }
        const status = text(row['status'], `${key}.status`);
        const category = text(row['category'], `${key}.category`);
        if (!statuses.has(status)) throw new Error(`${key}.status contains the unrecognized value "${status}".`);
        if (!categories.has(category)) throw new Error(`${key}.category contains the unrecognized value "${category}".`);

        const date = text(row['date'], `${key}.date`);
        if (!isCalendarDate(date)) {
            throw new Error(`${key}.date must be a valid calendar date in YYYY-MM-DD format.`);
        }
        const previous = dates.get(status);
        if (previous && date > previous) {
            throw new Error(`${key}.date (${date}) must precede ${previous} in the ${status} group.`);
        }
        dates.set(status, date);

        text(row['title'], `${key}.title`);
        text(row['description'], `${key}.description`);
        if (category === 'breaking' || Object.hasOwn(row, 'migration')) {
            text(row['migration'], `${key}.migration`);
        }
        for (const field of ['details', 'components']) {
            /** @type {Set<string>} */
            const seen = new Set();
            const path = `${key}.${field}`;
            for (const [i, value] of list(row[field], path).entries()) {
                const item = text(value, `${path}[${i}]`, seen);
                if (field === 'components' && !names.has(item)) {
                    throw new Error(`${path}[${i}] references an unknown component "${item}".`);
                }
            }
        }
        checkLinks(row['links'], `${key}.links`, names);
    }
}

/**
 * Reads names from the existing registry without triggering generation.
 * @returns {ReadonlySet<string>} Component families available for links.
 */
function componentNames() {
    const file = new URL('../registry/components.json', import.meta.url);
    const registry = requireObject(
        JSON.parse(readFileSync(file, 'utf8')),
        'registry/components.json',
    );
    /** @type {Set<string>} */
    const names = new Set();
    for (const [index, item] of list(registry['items'], 'registry.items').entries()) {
        const key = `registry.items[${index}]`;
        text(requireObject(item, key)['name'], `${key}.name`, names);
    }
    return names;
}

/**
 * Identifies sources that may affect users. Generated references and changelog files must never
 * prompt another entry.
 * @param {string} file Git path relative to the project root.
 * @returns {string | null} Review category, or null to skip this file.
 */
function reviewGroup(file) {
    if (!/\.(?:[cm]?[jt]s|s?css|html|json)$/.test(file)) return null;
    if (/\.(spec|test|stories|generated)\./.test(file)) return null;
    if (/\/(?:__tests__|tests|testing|dist|node_modules|changelog)\//.test(file)) return null;
    if (file === 'packages/ui/styles/foundation.css') return null;
    const family = /^packages\/ui\/components\/([^/]+)\//.exec(file)?.[1];
    if (family) return `Component ${family}`;
    if (file.startsWith('packages/ui/')) return 'UI library';
    if (file.startsWith('packages/cli/') || file.startsWith('templates/')) return 'CLI';
    if (
        file === 'apps/app/src/app/demo/catalog.ts' ||
        file === 'apps/app/src/app/app.routes.ts' ||
        file.startsWith('packages/schema/') ||
        file.startsWith('registry/schema/') ||
        file === 'registry/registry.types.ts' ||
        /^tools\/(catalog-metadata|build-registry|build-docs|component-api|component-keyboard|demo-documentation)\.mjs$/.test(
            file,
        )
    )
        return 'Catalog';
    if (file.startsWith('apps/app/src/')) return 'Showcase';
    return null;
}

/**
 * Runs read-only Git commands without a shell or an index refresh.
 * @param {string[]} args Git command and arguments.
 * @returns {string} Output with file names preserved.
 */
function readGit(...args) {
    return execFileSync('git', ['--no-optional-locks', ...args], { cwd: root, encoding: 'utf8' });
}

/**
 * Reads a source for comparison without following symlinks.
 * @param {string} file Name from git diff.
 * @returns {string | null} Contents of the regular file, if present.
 */
function readSource(file) {
    const path = join(root, file);
    return lstatSync(path, { throwIfNoEntry: false })?.isFile() ? readFileSync(path, 'utf8') : null;
}

/**
 * Formats both versions with the same parser, preserving meaningful whitespace. Leave incomplete
 * or unparseable files for manual review.
 * @param {string} filepath Path used to choose a Prettier parser.
 * @param {string} before Source from Git.
 * @param {string | null} after Working copy.
 * @returns {Promise<boolean>} Whether only formatting changed.
 */
async function onlyFormatting(filepath, before, after) {
    if (after === null) return false;
    if (before.trim() === after.trim()) return true;
    const { format } = await import('prettier');
    try {
        return (await format(before, { filepath })) === (await format(after, { filepath }));
    } catch {
        return false;
    }
}

/**
 * Compares the working tree with a revision and includes new sources.
 * @param {string} ref Reference revision.
 * @param {(...args: string[]) => string} [git] Reads Git data.
 * @param {(file: string) => string | null} [read] Reads working files.
 * @returns {Promise<Map<string, string[]>>} Changes grouped for manual review.
 */
export async function reviewChangelog(ref = 'HEAD', git = readGit, read = readSource) {
    const tree = git('rev-parse', '--verify', '--end-of-options', `${ref}^{tree}`).trim();
    const diff = git(
        'diff',
        '--name-status',
        '--no-renames',
        '--no-ext-diff',
        '--no-textconv',
        '-z',
        tree,
        '--',
    ).split('\0');
    /** @type {Map<string, string>} */
    const changes = new Map();
    // Disable rename detection so each status maps to a single path.
    for (let i = 0; i + 1 < diff.length; i += 2) changes.set(diff[i + 1], diff[i]);
    for (const path of git('ls-files', '--others', '--exclude-standard', '-z').split('\0')) {
        if (path) changes.set(path, '?');
    }
    /** @type {Map<string, string[]>} */
    const groups = new Map();
    for (const path of [...changes.keys()].sort()) {
        const group = reviewGroup(path);
        if (!group) continue;
        if (changes.get(path) === 'M') {
            const before = git('cat-file', 'blob', `${tree}:${path}`);
            if (await onlyFormatting(path, before, read(path))) continue;
        }
        const files = groups.get(group) ?? [];
        files.push(path);
        groups.set(group, files);
    }
    return groups;
}

if (import.meta.main) {
    try {
        const args = process.argv.slice(2);
        if (args[0] === '--') args.shift();
        if (args.length > 2 || (args.length && args[0] !== '--review')) {
            throw new Error('Usage: node tools/check-changelog.mjs [--review [git-ref]]');
        }
        const source = new URL('../apps/app/src/app/demo/changelog/entries.ts', import.meta.url);
        /** @type {typeof import('../apps/app/src/app/demo/changelog/entries')} */
        const { CHANGELOG } = await import(source.href);
        checkChangelog(CHANGELOG, componentNames());
        console.log(`Changelog validation passed for ${CHANGELOG.length} entries.`);
        if (args[0] === '--review') {
            const groups = await reviewChangelog(args[1]);
            const base = args[1] ?? 'HEAD';
            console.log(
                groups.size
                    ? `Review the changes relative to ${base} before updating the changelog.`
                    : `No changes since ${base} require manual review.`,
            );
            for (const [group, files] of groups) {
                console.log(`\n${group}\n  ${files.join('\n  ')}`);
            }
        }
    } catch (error) {
        console.error(error instanceof Error ? error.message : error);
        process.exitCode = 1;
    }
}

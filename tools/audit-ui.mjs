// @ts-check

import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    isLocalWorkspaceInstruction,
    listSourceDirectories,
    listSourceFiles as listFiles,
} from './source-files.mjs';

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const uiRootDir = join(rootDir, 'packages/ui');
const componentsDir = join(uiRootDir, 'components');
const ignoredSourceFileNames = new Set(['pnpm-lock.yaml', 'package-lock.json']);
const auditableTextExtensions = new Set([
    '.css',
    '.html',
    '.js',
    '.json',
    '.md',
    '.mjs',
    '.scss',
    '.ts',
    '.yaml',
    '.yml',
]);
/** @type {string[]} */
const failures = [];
/** @type {string[]} */
const warnings = [];

/**
 * Uses POSIX separators for consistent audit output across platforms.
 * @param {string} path File system path.
 * @returns {string}
 */
function toPosix(path) {
    return path.split('\\').join('/');
}

/**
 * Makes paths relative to the repository root.
 * @param {string} path Absolute path.
 * @returns {string}
 */
function rel(path) {
    return toPosix(relative(rootDir, path));
}

/**
 * Reads a file as UTF-8.
 * @param {string} path Absolute path.
 * @returns {string}
 */
function read(path) {
    return readFileSync(path, 'utf8');
}

/**
 * Checks whether a file can be inspected as text.
 * @param {string} path Absolute path.
 * @returns {boolean}
 */
function isAuditableTextFile(path) {
    return (
        auditableTextExtensions.has(extname(path)) &&
        !ignoredSourceFileNames.has(basename(path)) &&
        !isLocalWorkspaceInstruction(rootDir, path)
    );
}

/**
 * Strips comments before the regular expression checks. These checks catch obvious architectural
 * violations without parsing a full TypeScript syntax tree.
 * @param {string} source Source text.
 * @returns {string}
 */
function stripComments(source) {
    return source
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/**
 * Records an audit error.
 * @param {string} path File or directory.
 * @param {string} message Error details.
 */
function fail(path, message) {
    failures.push(`${rel(path)}: ${message}`);
}

/**
 * Records an audit warning.
 * @param {string} path Affected file.
 * @param {string} message Warning details.
 */
function warn(path, message) {
    warnings.push(`${rel(path)}: ${message}`);
}

/**
 * Checks that every component exposes a public entry point.
 */
function assertComponentEntryPoints() {
    for (const dir of listSourceDirectories(componentsDir)) {
        const indexPath = join(dir, 'index.ts');
        const publicApiPath = join(dir, 'public-api.ts');

        if (!existsSync(indexPath)) {
            fail(dir, 'missing index.ts');
            continue;
        }

        if (!existsSync(publicApiPath)) {
            fail(dir, 'missing public-api.ts');
            continue;
        }

        const indexSource = read(indexPath).trim();

        if (indexSource !== "export * from './public-api';") {
            fail(indexPath, "index.ts must only re-export './public-api'");
        }

        const publicApiSource = read(publicApiPath);

        if (!/export\s+\*/.test(publicApiSource)) {
            fail(publicApiPath, 'public-api.ts has no exports');
        }

        const exportLines = publicApiSource
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean);

        for (const line of exportLines) {
            const exportMatch = line.match(/^export\s+\*\s+from\s+['"](.+)['"];?$/);

            if (!exportMatch) {
                fail(publicApiPath, `public-api.ts must contain only re-export lines: ${line}`);
                continue;
            }

            const specifier = exportMatch[1];

            if (!specifier.startsWith('./')) {
                fail(publicApiPath, `public export must stay inside its component folder: ${specifier}`);
                continue;
            }

            const exportedFilePath = join(dir, `${specifier.slice(2)}.ts`);

            if (!existsSync(exportedFilePath)) {
                fail(publicApiPath, `public export target does not exist: ${specifier}`);
            }
        }
    }
}

/**
 * Checks Angular components against the library's conventions.
 * @param {string[]} files All UI source files.
 */
function assertAngularComponentStandards(files) {
    for (const file of files.filter((path) => path.endsWith('.component.ts'))) {
        const source = read(file);
        const code = stripComments(source);

        if (!code.includes('@Component')) {
            continue;
        }

        if (!code.includes('ChangeDetectionStrategy.OnPush')) {
            fail(file, 'component must use ChangeDetectionStrategy.OnPush');
        }

        const selector = code.match(/selector:\s*['"`]([^'"`]+)['"`]/)?.[1];

        if (!selector) {
            fail(file, 'component is missing an explicit selector');
        } else if (!selector.split(',').every((part) => part.trim().startsWith('ui-') || part.includes('[ui'))) {
            fail(file, `selector should use the UI prefix: ${selector}`);
        }
    }
}

/**
 * Checks that directive selectors use the shared attribute prefix.
 * @param {string[]} files All UI source files.
 */
function assertDirectiveStandards(files) {
    for (const file of files.filter((path) => path.endsWith('.directive.ts'))) {
        const source = stripComments(read(file));
        const selector = source.match(/selector:\s*['"`]([^'"`]+)['"`]/)?.[1];

        if (!selector) {
            fail(file, 'directive is missing an explicit selector');
        } else if (!selector.includes('[ui')) {
            fail(file, `directive selector should use the UI attribute prefix: ${selector}`);
        }
    }
}

/**
 * Checks that components use signal-based APIs.
 * @param {string[]} files All UI source files.
 */
function assertSignalApiDiscipline(files) {
    /** @type {Array<readonly [RegExp, string]>} */
    const legacyPatterns = [
        [/@Input\s*\(/, '@Input()'],
        [/@Output\s*\(/, '@Output()'],
        [/\bEventEmitter\b/, 'EventEmitter'],
    ];

    for (const file of files.filter((path) => path.endsWith('.ts'))) {
        const source = stripComments(read(file));
        const found = legacyPatterns
            .filter(([pattern]) => pattern.test(source))
            .map(([, label]) => label);

        if (found.length > 0) {
            fail(file, `uses legacy Angular IO (${found.join(', ')}); use input(), model() and output()`);
        }
    }
}

/**
 * Checks that the library stays independent of the host application.
 * @param {string[]} files All UI source files.
 */
function assertProductBoundaryDiscipline(files) {
    const forbiddenImportPattern =
        /from\s+['"](@app\/|@core\/|@layouts\/|@modules\/|@shared\/|@stores\/|@assets\/|#types\/)/;

    for (const file of files.filter((path) => path.endsWith('.ts'))) {
        const source = stripComments(read(file));

        if (forbiddenImportPattern.test(source)) {
            fail(file, 'UI source package must not import product application layers');
        }
    }
}

/**
 * Checks for leftover generation markers and external references.
 * @param {string[]} files All UI source files.
 */
function assertSourceHygiene(files) {
    // Keep attribution in component licenses and documentation. Gallery examples use local photos.
    // Exempt only source credits. Keep checking Angular conventions, package boundaries, resource
    // cleanup, and internal markers.
    const attributionFiles = new Set([
        // The notices file must credit the authors of third-party materials.
        'THIRD_PARTY_NOTICES.md',
        'packages/ui/components/attachment/LICENSE.upstream.md',
        'packages/ui/components/trace/LICENSE.upstream.md',
        'packages/ui/components/sonner/README.md',
        'packages/ui/components/typography/LICENSE.upstream.md',
        'packages/ui/components/typography/README.md',
        'packages/ui/components/separator/LICENSE.upstream.md',
        'packages/ui/components/separator/README.md',
        'packages/ui/components/message/LICENSE.upstream.md',
        'packages/ui/components/message/README.md',
        'packages/ui/components/bubble/LICENSE.upstream.md',
        'packages/ui/components/bubble/README.md',
        'packages/ui/components/message-scroller/LICENSE.upstream.md',
        'packages/ui/components/message-scroller/README.md',

        'packages/ui/components/calendar/LICENSE.upstream.md',
        'packages/ui/components/calendar/README.md',
        'packages/ui/components/combobox/LICENSE.upstream.md',
        'packages/ui/components/combobox/README.md',
        'packages/ui/components/combobox/combobox.spec.ts',
        'apps/app/src/app/pages/combobox-examples.component.ts',
        'packages/ui/components/date-picker/LICENSE.upstream.md',
        'packages/ui/components/date-picker/README.md',
        'packages/ui/components/questionnaire/LICENSE.upstream.md',
        'packages/ui/components/questionnaire/README.md',
        'packages/ui/components/alert/LICENSE.upstream.md',
        'packages/ui/components/alert/README.md',

        'packages/ui/components/select/LICENSE.upstream.md',
        'packages/ui/components/select/README.md',
        'packages/ui/components/alert-dialog/LICENSE.upstream.md',
        'packages/ui/components/alert-dialog/README.md',
        'packages/ui/components/avatar/LICENSE.upstream.md',
        'packages/ui/components/avatar/README.md',
        'packages/ui/components/badge/LICENSE.upstream.md',
        'packages/ui/components/badge/README.md',
        'packages/ui/components/button/LICENSE.upstream.md',
        'packages/ui/components/button/README.md',
        'packages/ui/components/button-group/LICENSE.upstream.md',
        'packages/ui/components/button-group/README.md',
        'packages/ui/components/input-group/LICENSE.upstream.md',
        'packages/ui/components/input-group/README.md',
        'packages/ui/components/input/LICENSE.upstream.md',
        'packages/ui/components/input/README.md',
        'packages/ui/components/checkbox/LICENSE.upstream.md',
        'packages/ui/components/checkbox/README.md',
        'packages/ui/components/radio-group/LICENSE.upstream.md',
        'packages/ui/components/radio-group/README.md',
        'packages/ui/components/switch/LICENSE.upstream.md',
        'packages/ui/components/switch/README.md',
        'packages/ui/components/field/LICENSE.upstream.md',
        'packages/ui/components/field/README.md',
        'packages/ui/components/popover/LICENSE.upstream.md',
        'packages/ui/components/popover/README.md',
        'packages/ui/components/scroll-area/LICENSE.upstream.md',
        'packages/ui/components/scroll-area/README.md',
        'packages/ui/components/skeleton/LICENSE.upstream.md',
        'packages/ui/components/skeleton/README.md',
        'packages/ui/components/empty/README.md',
        'packages/ui/components/empty/LICENSE.upstream.md',
        'packages/ui/components/dropdown-menu/README.md',
        'packages/ui/components/dropdown-menu/LICENSE.upstream.md',
        'packages/ui/components/tooltip/README.md',
        'packages/ui/components/tooltip/LICENSE.upstream.md',
        'packages/ui/components/toggle/README.md',
        'packages/ui/components/toggle-group/README.md',
        'packages/ui/components/toggle-group/LICENSE.upstream.md',
        'packages/ui/components/toggle/LICENSE.upstream.md',
        'packages/ui/components/spinner/README.md',
        'packages/ui/components/spinner/LICENSE.upstream.md',
        'packages/ui/components/hover-card/README.md',
        'packages/ui/components/hover-card/LICENSE.upstream.md',
        'packages/ui/components/pagination/README.md',
        'packages/ui/components/pagination/LICENSE.upstream.md',
        'packages/ui/components/card/LICENSE.upstream.md',
        'packages/ui/components/card/README.md',
        'packages/ui/components/tabs/LICENSE.upstream.md',
        'packages/ui/components/tabs/README.md',
        'packages/ui/components/collapsible/LICENSE.upstream.md',
        'packages/ui/components/collapsible/README.md',
        'packages/ui/components/drawer/LICENSE.upstream.md',
        'packages/ui/components/drawer/README.md',
        'packages/ui/components/label/LICENSE.upstream.md',
        'packages/ui/components/label/README.md',
        'packages/ui/components/marker/LICENSE.upstream.md',
        'packages/ui/components/marker/README.md',
        'apps/app/src/app/pages/foundations-page.component.ts',
    ]);
    const artifactMarkers = [
        ['o', 'a', 'i', '_', 'c', 'i', 't', 'a', 't', 'i', 'o', 'n'].join(''),
        ['u', 't', 'm', '_', 's', 'o', 'u', 'r', 'c', 'e', '='].join(''),
    ];
    const externalAttributionPatterns = [
        new RegExp(`${['s', 'h', 'a', 'd', 'c', 'n'].join('')}`, 'i'),
        new RegExp(`\\b${['r', 'e', 'a', 'c', 't'].join('')}\\b`, 'i'),
        new RegExp(`${['r', 'e', 'a', 'c', 't'].join('')}[-_/]`, 'i'),
    ];

    for (const file of files) {
        const source = read(file);

        if (artifactMarkers.some((marker) => source.toLowerCase().includes(marker))) {
            fail(file, 'source contains generated citation or tracking artifact');
        }

        // Comparison reports need source citations. Allow them only in audit Markdown files and
        // continue checking internal markers.
        const path = rel(file);
        const auditReport = /^docs\/audits\/[^/]+\.md$/.test(path);
        if (!auditReport && !attributionFiles.has(path) &&
            externalAttributionPatterns.some((pattern) => pattern.test(source))) {
            fail(file, 'source contains a forbidden external attribution marker');
        }
    }
}

/**
 * Checks the format of signal options across components.
 * @param {string[]} files All UI source files.
 */
function assertSignalOptionFormatting(files) {
    const compactOptionPattern = /\{(?:alias|transform):/;

    for (const file of files.filter((path) => path.endsWith('.ts'))) {
        const source = stripComments(read(file));

        if (compactOptionPattern.test(source)) {
            fail(file, 'signal input options must use spaced object syntax: { alias: ... } or { transform: ... }');
        }
    }
}

/**
 * Recognizes subscriptions to Angular outputs that end with the TestBed component. Other
 * observables still require explicit cleanup.
 * @param {string} file Test file next to the component.
 * @param {string} source Test source with comments removed.
 * @returns {boolean} Whether all subscriptions belong to verified outputs or models.
 */
function hasManagedFixtureOutputs(file, source) {
    if (!file.endsWith('.spec.ts')) {
        return false;
    }

    const componentFile = file.replace(/\.spec\.ts$/, '.component.ts');
    if (!existsSync(componentFile)) {
        return false;
    }

    const component = stripComments(read(componentFile));
    const componentName = component.match(/\bexport\s+class\s+(\w+)/)?.[1];
    const factories = [...source.matchAll(/\bconst\s+(\w+)\s*=\s*TestBed\.createComponent\(\s*(\w+)/g)];
    if (!componentName || factories.length === 0 || factories.some((match) => match[2] !== componentName)) {
        return false;
    }

    const coreImports = component.match(/import\s*\{([^}]+)\}\s*from\s*['"]@angular\/core['"]/)?.[1];
    const angularFunctions = new Set(coreImports?.split(',').map((name) => name.trim()));
    const fixtureNames = new Set(factories.map((match) => match[1]));
    const events = new Set();
    for (const [, field, factory] of component.matchAll(/\breadonly\s+(\w+)\s*=\s*(output|model)\s*[<(]/g)) {
        if (angularFunctions.has(factory)) {
            events.add(field);
        }
    }

    const listeners = [...source.matchAll(/\b(\w+)\.componentInstance\.(\w+)\.subscribe\(/g)];
    return (
        listeners.length === source.match(/\.subscribe\(/g)?.length &&
        listeners.every(([, fixture, event]) => fixtureNames.has(fixture) && events.has(event))
    );
}

/**
 * Checks cleanup for subscriptions, timers, and listeners. Apply each Angular exception only to
 * the resource it covers.
 * @param {string[]} files Library sources.
 */
async function assertCleanupDiscipline(files) {
    const cleanupSignals = [
        'takeUntilDestroyed',
        'take(1)',
        'DestroyRef',
        'implements OnDestroy',
        'ngOnDestroy',
        '.unsubscribe()',
        'clearTimeout',
        'clearInterval',
        'removeEventListener',
    ];

    const riskyPatterns = [
        ['.subscribe(', 'subscription'],
        ['setTimeout(', 'timer'],
        ['setInterval(', 'interval'],
        ['addEventListener(', 'event listener'],
        ['fromEvent(', 'event stream'],
        ['renderer.listen(', 'renderer listener'],
    ];

    for (const file of files.filter((path) => path.endsWith('.ts'))) {
        const source = stripComments(read(file));
        const risky = riskyPatterns.filter(([pattern]) => source.includes(pattern));

        if (risky.length === 0) {
            continue;
        }

        const hasCleanup = cleanupSignals.some((signal) => source.includes(signal));

        if (hasCleanup) {
            continue;
        }

        // Skip the TypeScript parser for minimal library copies with no AbortSignal-based
        // listeners.
        let managedListeners = false;
        if (source.includes('addEventListener(') && source.includes('afterRenderEffect')) {
            const { hasManagedRenderListeners } = await import('./ui-render-listeners.mjs');
            managedListeners = hasManagedRenderListeners(source);
        }

        const unmanaged = risky.filter(([pattern]) => {
            if (pattern === '.subscribe(') {
                return !hasManagedFixtureOutputs(file, source);
            }
            if (pattern === 'addEventListener(') {
                return !managedListeners;
            }
            return true;
        });
        if (unmanaged.length > 0) {
            fail(file, `uses ${unmanaged.map(([, label]) => label).join(', ')} without an obvious cleanup pattern`);
        }
    }
}

/**
 * Flags direct access to window or document.
 * @param {string[]} files All UI source files.
 */
function assertBrowserGlobalDiscipline(files) {
    const allowedFiles = new Set([
        'packages/ui/core/theme/theme.utils.ts',
    ]);

    for (const file of files.filter((path) => (
        path.endsWith('.ts') && !path.endsWith('.spec.ts')
    ))) {
        const relativePath = rel(file);

        if (allowedFiles.has(relativePath)) {
            continue;
        }

        const source = stripComments(read(file));
        const hasDirectWindow = /(^|[^\w$.])window\./m.test(source);
        const hasDirectDocument = /(^|[^\w$.])document\./m.test(source);

        if (hasDirectWindow || hasDirectDocument) {
            warn(file, 'direct browser global usage found; prefer DOCUMENT, CDK abstractions, or platform guards for SSR-safe code');
        }
    }
}


const files = listFiles(uiRootDir);
const sourceHygieneFiles = listFiles(rootDir).filter(isAuditableTextFile);

assertComponentEntryPoints();
assertAngularComponentStandards(files);
assertDirectiveStandards(files);
assertSignalApiDiscipline(files);
assertProductBoundaryDiscipline(files);
assertSourceHygiene(sourceHygieneFiles);
assertSignalOptionFormatting(files);
await assertCleanupDiscipline(files);
assertBrowserGlobalDiscipline(files);

for (const message of warnings) {
    console.warn(`WARN ${message}`);
}

if (failures.length > 0) {
    for (const message of failures) {
        console.error(`FAIL ${message}`);
    }

    process.exitCode = 1;
} else {
    console.log(`UI audit passed: ${files.length} files checked.`);
}

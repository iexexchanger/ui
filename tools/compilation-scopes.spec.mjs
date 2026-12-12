import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import ts from 'typescript';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

/**
 * Resolves compiler inputs including inherited include and exclude patterns.
 * @param {string} config Workspace-relative configuration path.
 * @returns {ts.ParsedCommandLine} Validated settings and files for one project.
 */
function compilationScope(config) {
    const path = resolve(root, config);
    const loaded = ts.readConfigFile(path, ts.sys.readFile);
    if (loaded.error)
        throw new Error(ts.flattenDiagnosticMessageText(loaded.error.messageText, '\n'));
    const parsed = ts.parseJsonConfigFileContent(loaded.config, ts.sys, dirname(path));
    expect(parsed.errors).toEqual([]);
    return parsed;
}

it('type-checks Angular library sources separately from unit tests', () => {
    const sources = compilationScope('tsconfig.lib.json').fileNames.map((path) =>
        relative(root, path).replaceAll('\\', '/'),
    );
    expect(sources).toContain('packages/ui/components/number-field/number-field.component.ts');
    expect(sources).toContain('packages/ui/components/table/table.directive.ts');
    expect(sources.some((path) => path.endsWith('.spec.ts'))).toBe(false);
});

it('keeps strict CLI compilation separate from tests and checks tests in the shared project', () => {
    const runtime = compilationScope('packages/cli/tsconfig.json');
    const tests = compilationScope('tsconfig.spec.json');
    expect(runtime.options.strict).toBe(true);
    expect(runtime.options.noUncheckedIndexedAccess).toBe(true);
    expect(runtime.fileNames).toContain(resolve(root, 'packages/cli/src/index.ts'));
    expect(runtime.fileNames.some((path) => path.endsWith('.spec.ts'))).toBe(false);
    expect(tests.fileNames).toContain(resolve(root, 'packages/cli/src/index.spec.ts'));
});

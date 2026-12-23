import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { IexUiRegistry } from '@iexexchanger/iex-ui-schema';
import type { CliContext, CommandOptions } from './commands.js';
import { dependencyImpact } from './registry-graph.js';
import { analyzeRegistry, checkCompatibility, registryCycles } from './diagnostics.js';
import { readInstallManifest } from './installation.js';
import { loadRegistry, validateWorkspace, type ValidationIssue } from './registry.js';

/**
 * Check the same sources and hashes whether the user names the local catalog or omits its name.
 * A consumer's configuration errors belong in the project report, not the catalog report.
 * @param context Paths to the checkout and consumer.
 * @param registry Catalog whose dependency graph to check.
 * @returns Item count, cycles and validation failures for the CLI report.
 */
export function checkLocalRegistry(
    context: CliContext,
    registry: IexUiRegistry,
): { checked: number; cycles: string[][]; issues: ValidationIssue[]; healthy: boolean } {
    const cycles = registryCycles(registry.items);
    const issues = validateWorkspace(context.rootDir, context.cwd, true, registry).filter(
        (issue) => issue.scope !== 'config',
    );
    const healthy = cycles.length === 0 && issues.length === 0;
    return { checked: registry.items.length, cycles, issues, healthy };
}

/**
 * Inspects the registry and project without changing files.
 * @param context CLI directories and output streams.
 * @param command Diagnostic command name.
 * @param values Item names or registry operation.
 * @param options Use --json for a single line of machine-readable output.
 * @returns A nonzero exit code on incompatibility or validation failure.
 */
export function inspect(
    context: CliContext,
    command: string,
    values: readonly string[],
    options: CommandOptions,
): number {
    const loaded = loadRegistry(context.rootDir);
    const { registry } = loaded;
    /**
     * Indent terminal reports and keep each JSON response on one line so clients can read one
     * record at a time.
     */
    function report(payload: object): void {
        context.stdout(JSON.stringify(payload, null, options.json ? 0 : 2));
    }
    if (command === 'impact') {
        const [name] = values;
        if (!name || values.length !== 1) throw new Error('Pass exactly one item to impact.');
        report(dependencyImpact(registry.items, name));
        return 0;
    }
    if (command === 'registry') {
        if (values.length !== 1) throw new Error('Use registry list or registry health.');
        if (values[0] === 'list') {
            report({ name: registry.name, version: registry.version, items: registry.items.length });
            return 0;
        }
        if (values[0] !== 'health') throw new Error('Use registry list or registry health.');
        const result = checkLocalRegistry(context, registry);
        report(result);
        return result.healthy ? 0 : 1;
    }
    if (command === 'doctor' || command === 'check-compatibility') {
        const baseline = readInstallManifest(context.cwd);
        const compatibility = checkCompatibility(loaded, context.cwd, values.length ? values : baseline?.items ?? []);
        report({
            ...compatibility,
            configPresent: existsSync(join(context.cwd, 'iex-ui.config.json')),
            angularWorkspace: existsSync(join(context.cwd, 'angular.json')),
            installedItems: baseline?.items ?? [],
            registry: registry.name,
            version: registry.version,
        });
        return compatibility.compatible ? 0 : 1;
    }
    if (command === 'compare' && new Set(values).size < 2) {
        throw new Error('Pass at least two distinct items to compare.');
    }
    if (command === 'explain' && values.length !== 1) {
        throw new Error('Pass exactly one item to explain.');
    }
    const names = values.length ? values : registry.items.map((item) => item.name);
    const analysis = analyzeRegistry(loaded, names);
    if (command === 'size') {
        const items = analysis.items.map(({ name, sourceBytes, gzipSourceBytes, files }) => ({
            name, sourceBytes, gzipSourceBytes, files,
        }));
        report({ items, total: analysis.total });
    } else if (command === 'duplicates') {
        report({ items: analysis.items.map(({ name }) => ({ name })), total: analysis.total });
    } else {
        report(analysis);
    }
    return 0;
}

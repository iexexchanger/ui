import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { installRegistryItems, type CliContext, type CommandOptions } from './commands.js';
import { assertRealPathInsideDirectory, relativePosix, type AtomicWrite } from './fs.js';
import { rewriteInstalledImports } from './imports.js';
import type { InstallationPlan } from './installation.js';
import { loadConfig, resolveRegistrySourcePath, type InstallOperation } from './registry.js';

/**
 * Describes a composition of installable primitives. Both the CLI and the library can read the
 * catalog without loading application handlers.
 */
export interface UiBlock {
    readonly name: string;
    readonly title: string;
    readonly description: string;
    readonly selector: string;
    readonly items: readonly string[];
    readonly source: string;
}

/**
 * Maps a public name to one template and its direct dependencies. Browsing the catalog never
 * executes template code.
 */
function defineBlock(
    name: string,
    title: string,
    description: string,
    items: readonly string[],
): UiBlock {
    return Object.freeze({
        name,
        title,
        description,
        items: Object.freeze(items),
        selector: 'iex-' + name,
        source: 'templates/blocks/' + name + '.component.ts',
    });
}

const catalog: readonly UiBlock[] = Object.freeze([
    defineBlock(
        'search-toolbar',
        'Search Toolbar',
        'A search field with submit and clear actions.',
        ['button', 'input-primitive'],
    ),
    defineBlock('empty-state', 'Empty State', 'An empty state with a button to clear filters.', [
        'empty',
        'button',
    ]),
    defineBlock('summary-card', 'Summary Card', 'A summary card with a value and an optional label.', [
        'card',
        'badge',
    ]),
    defineBlock(
        'settings-panel',
        'Settings Panel',
        'A native form with validation and a way to discard edits.',
        ['field', 'input-primitive', 'button'],
    ),
    defineBlock(
        'documents-table',
        'Documents Table',
        'A sortable document table with a count of selected rows.',
        ['data-table', 'badge'],
    ),
    defineBlock(
        'tree-explorer',
        'Tree Explorer',
        'A section tree with a button to collapse all branches.',
        ['tree', 'button'],
    ),
]);

/**
 * Lists built-in blocks without opening the consumer's project.
 */
export function listBlocks(): readonly UiBlock[] {
    return catalog;
}

/**
 * Looks up a block by name. File paths are not accepted.
 * @throws If the catalog has no block with this name.
 */
export function getBlock(name: string): UiBlock {
    const block = catalog.find((candidate) => candidate.name === name);
    if (!block) {
        throw new Error('Unknown block: ' + name);
    }
    return block;
}

/**
 * Checks the source with the same rules used to read a registry item.
 */
function sourcePath(context: CliContext, block: UiBlock): string {
    return resolveRegistrySourcePath(context.rootDir, {
        path: block.source,
        type: 'registry:component',
        target: 'components/blocks/' + block.name + '.component.ts',
    });
}

/**
 * Places the template alongside the configured components. Checks the source and both destination
 * boundaries before the transaction starts.
 */
function prepareBlock(context: CliContext, block: UiBlock, components: string): InstallOperation {
    const source = sourcePath(context, block);
    const target = resolve(components, 'blocks', block.name + '.component.ts');
    assertRealPathInsideDirectory(context.cwd, target);
    const writePath = assertRealPathInsideDirectory(components, target, 'components');
    return {
        itemName: block.name,
        sourcePath: source,
        targetPath: target,
        writePath,
        contents: readFileSync(source),
        mode: statSync(source).mode,
        exists: existsSync(writePath),
    };
}

/**
 * Rewrites imports to match installed dependencies. Local edits stop the entire installation
 * unless the user explicitly approves replacement. The application owns the resulting block.
 * @param context Directories and CLI output streams.
 * @param operations Snapshots of the selected block files.
 * @param plan Installation plan including all required items.
 * @param options Preview and conflict resolution flags.
 */
function blockWrites(
    context: CliContext,
    operations: readonly InstallOperation[],
    plan: InstallationPlan,
    options: CommandOptions,
): readonly AtomicWrite[] {
    const targets = new Map(
        plan.files.map(({ operation }) => [operation.sourcePath, operation.targetPath]),
    );
    const rewritten = rewriteInstalledImports(operations, context.rootDir, undefined, targets);
    const writes: AtomicWrite[] = [];
    for (const operation of rewritten) {
        const path = relativePosix(context.cwd, operation.targetPath);
        const current = operation.exists ? readFileSync(operation.writePath) : null;
        if (current?.equals(operation.contents)) {
            context.stdout('unchanged ' + path);
            continue;
        }
        if (current && !options.force) {
            context.stdout('conflict ' + path);
            if (!options.dryRun) {
                throw new Error(
                    'Local block conflict in ' + path + '. Review changes or use --force.',
                );
            }
            continue;
        }
        context.stdout((current ? 'update ' : 'create ') + path);
        writes.push({
            targetPath: operation.writePath,
            contents: operation.contents,
            mode: current ? statSync(operation.writePath).mode : operation.mode,
        });
    }
    return writes;
}

/**
 * Displays block sources or passes them to the installer. Blocks, dependencies, package.json, and
 * the installation record are written together.
 * @param context Library root, application directory, and output streams.
 * @param values Subcommand and selected block names.
 * @param options Preview, dry run, and overwrite settings.
 */
export function runBlocks(
    context: CliContext,
    values: readonly string[],
    options: CommandOptions,
): void {
    const [action, ...names] = values;
    if (action === 'list' && !names.length) {
        context.stdout(
            options.json
                ? JSON.stringify(catalog, null, 2)
                : catalog.map((block) => block.name + ' — ' + block.description).join('\n'),
        );
        return;
    }
    if (action === 'view' && names.length === 1 && names[0]) {
        const block = getBlock(names[0]);
        const contents = readFileSync(sourcePath(context, block), 'utf8');
        context.stdout(options.json ? JSON.stringify({ ...block, contents }, null, 2) : contents);
        return;
    }
    if (action !== 'add' || !names.length) {
        throw new Error('Usage: blocks list | view <name> | add <name...>');
    }

    const blocks = [...new Set(names)].map(getBlock);
    const config = loadConfig(context.cwd);
    const components = resolve(context.cwd, config.aliases.components);
    const operations = blocks.map((block) => prepareBlock(context, block, components));
    const items = [...new Set(blocks.flatMap((block) => block.items))];
    const messages: string[] = [];
    const target: CliContext = options.json
        ? {
              ...context,
              stdout: (message: string): void => {
                  messages.push(message);
              },
          }
        : context;
    installRegistryItems(target, items, options, 'add', (plan) =>
        blockWrites(target, operations, plan, options),
    );
    if (options.json) {
        context.stdout(
            JSON.stringify(
                {
                    blocks: blocks.map((block) => block.name),
                    items,
                    dryRun: options.dryRun,
                    paths: operations.map((operation) =>
                        relativePosix(context.cwd, operation.targetPath),
                    ),
                    messages,
                },
                null,
                2,
            ),
        );
    }
}

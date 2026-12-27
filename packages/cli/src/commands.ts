import { existsSync, readFileSync, statSync } from 'node:fs';
import { DEFAULT_IMPORT_PREFIX, type IexUiConfig } from '@iexexchanger/iex-ui-schema';
import { backupUpdate, previewMerges, releaseRecord, reviewHistory, saveBases } from './history.js';
import {
    formatFileDiff,
    hashContents,
    planInstallation,
    readInstallManifest,
    serializeInstallManifest,
    type InstallationMode,
    type InstallationPlan,
} from './installation.js';
import { applicationBuild, createProjectSetup, planImportPaths } from './setup.js';
import {
    assertRealPathInsideDirectory,
    readJsonFile,
    readTextFile,
    relativePosix,
    resolveConfigPath,
    snapshotFile,
    writeFilesAtomically,
    type AtomicWrite,
} from './fs.js';
import {
    assertTemplateExists,
    createPackageJsonUpdate,
    formatItemLine,
    loadConfig,
    loadRegistry,
    resolveRegistrySourcePath,
    resolveTemplateConfigPath,
    searchItems,
    validateWorkspace,
    type LoadedRegistry,
} from './registry.js';

export interface CliContext {
    readonly rootDir: string;
    readonly cwd: string;
    readonly stdout: (message: string) => void;
    readonly stderr: (message: string) => void;
}

/**
 * Shared installation and inspection flags. Commands with reviewable content remain read-only
 * until an explicit apply flag is supplied.
 */
export interface CommandOptions {
    /**
     * Bind a staged CLI and its bundled catalog to one exact release without editing the checkout.
     */
    readonly packageVersion?: string;
    /**
     * Apply a named palette in the same transaction as the initial Angular setup.
     */
    readonly preset?: string;
    /**
     * Restrict codemod to moving imports from this prefix into the configured namespace.
     */
    readonly fromPrefix?: string;
    readonly apply?: boolean;
    readonly merge?: boolean;
    readonly backup?: boolean;
    readonly release?: boolean;
    readonly saveBase?: boolean;
    readonly snapshot?: string;
    readonly pin?: string;
    readonly json: boolean;
    readonly dryRun: boolean;
    readonly force: boolean;
    readonly template: string;
    readonly project?: string;
}

/**
 * Report the installed baseline separately from the publisher's current catalog. Only expose
 * settings needed to compose Angular imports and controls. A configured registry URL or an
 * entire file manifest is unnecessary for project discovery.
 * @param context Project paths and output streams.
 * @param options Report options.
 */
export function runInfo(context: CliContext, options: CommandOptions): void {
    const loaded = loadRegistry(context.rootDir);
    const configPath = resolveConfigPath(context.cwd);
    const config = existsSync(configPath) ? loadConfig(context.cwd) : undefined;
    const installation = readInstallManifest(context.cwd);
    const payload = {
        name: loaded.registry.name,
        version: loaded.registry.version,
        framework: loaded.registry.framework,
        items: loaded.registry.items.length,
        components: loaded.registry.items.filter((item) => item.type === 'registry:ui').length,
        cwd: context.cwd,
        installedItems: installation?.items.length ?? 0,
        revision: hashContents(JSON.stringify(loaded.registry)),
        config: config ? relativePosix(context.cwd, configPath) : null,
        importPrefix: config?.importPrefix ?? DEFAULT_IMPORT_PREFIX,
    };

    if (options.json) {
        const installed = installation && {
            registry: installation.registry,
            version: installation.version,
            revision: installation.revision,
            items: installation.items,
        };
        const build = applicationBuild(context.cwd, options.project);
        const typeScriptPaths = build?.tsConfigPaths ?? [];
        const settings = {
            ...payload,
            installed,
            project: build?.name ?? null,
            tsConfigs: typeScriptPaths.map((path: string): string =>
                relativePosix(context.cwd, path),
            ),
            aliases: config?.aliases ?? null,
            stylesheet: config?.tailwind.css ?? null,
            icons: config?.icons ?? 'lucide',
            naturalDates: config?.naturalDates ?? true,
        };
        context.stdout(JSON.stringify(settings, null, 2));
        return;
    }

    context.stdout(`${payload.name} ${payload.version}`);
    context.stdout(`framework: ${payload.framework}`);
    context.stdout(`items: ${payload.items}`);
    context.stdout(`components: ${payload.components}`);
    context.stdout(`cwd: ${payload.cwd}`);
    context.stdout(`config: ${payload.config ?? 'not found'}`);
    context.stdout(`importPrefix: ${payload.importPrefix}`);
}

/**
 * Lists registry items.
 * @param context Project paths and output streams.
 * @param options Listing options.
 */
export function runList(context: CliContext, options: CommandOptions): void {
    const loaded = loadRegistry(context.rootDir);

    if (options.json) {
        context.stdout(JSON.stringify(loaded.registry.items, null, 2));
        return;
    }

    for (const item of loaded.registry.items) {
        context.stdout(formatItemLine(item));
    }
}

/**
 * Searches the registry.
 * @param context Project paths and output streams.
 * @param query Search terms.
 * @param options Search options.
 */
export function runSearch(context: CliContext, query: string, options: CommandOptions): void {
    const loaded = loadRegistry(context.rootDir);
    const items = searchItems(loaded.registry, query);

    if (options.json) {
        context.stdout(JSON.stringify(items, null, 2));
        return;
    }

    for (const item of items) {
        context.stdout(formatItemLine(item));
    }
}

/**
 * Shows the details of a registry item.
 * @param context Project paths and output streams.
 * @param name Item name.
 * @param options Display options.
 */
export function runView(context: CliContext, name: string, options: CommandOptions): void {
    const loaded = loadRegistry(context.rootDir);
    const item = loaded.itemByName.get(name);

    if (!item) {
        throw new Error(`Unknown registry item: ${name}`);
    }

    if (options.json) {
        context.stdout(JSON.stringify(item, null, 2));
        return;
    }

    context.stdout(formatItemLine(item));
    context.stdout('');
    context.stdout(item.description);
    context.stdout('');
    context.stdout('files:');

    for (const file of item.files) {
        context.stdout(`- ${file.path} -> ${file.target}`);
    }
}

/**
 * Validates the registry, configuration, and files on disk.
 * @param context Project paths and output streams.
 */
export function runValidate(context: CliContext): void {
    const issues = validateWorkspace(context.rootDir, context.cwd);

    if (issues.length === 0) {
        context.stdout('iEX UI validation passed.');
        return;
    }

    for (const issue of issues) {
        context.stderr(`${issue.scope}: ${issue.message}`);
    }

    throw new Error(`iEX UI validation failed with ${issues.length} issue(s).`);
}

/**
 * Prepare project settings and any requested theme together. Check for concurrent edits
 * after presenting the plan so an interrupted setup can be retried safely.
 * @param context Project paths and output streams.
 * @param options Initialization options.
 */
export function runInit(context: CliContext, options: CommandOptions): void {
    assertTemplateExists(context.rootDir, options.template);
    const sourceConfigPath = assertRealPathInsideDirectory(
        context.rootDir,
        resolveTemplateConfigPath(context.rootDir, options.template),
    );
    const writes = createProjectSetup(
        context.rootDir,
        context.cwd,
        readJsonFile(sourceConfigPath),
        options.project,
        options.preset,
    );
    const reviewed = options.dryRun
        ? undefined
        : new Map(writes.map(({ targetPath }) => [targetPath, snapshotFile(targetPath)]));
    for (const write of writes) {
        const action = existsSync(write.targetPath) ? 'configure' : 'create';
        context.stdout(`${action} ${relativePosix(context.cwd, write.targetPath)}`);
    }

    if (reviewed) {
        writeFilesAtomically(writes, [], reviewed);
    }
}

/**
 * Plan the entire transaction before writing. Skip identical files and keep local edits when
 * upstream is unchanged. If both sides changed, review the diff or explicitly pass --force.
 */
export function runAdd(
    context: CliContext,
    names: readonly string[],
    options: CommandOptions,
    mode: InstallationMode = 'add',
): void {
    installRegistryItems(context, names, options, mode);
}

/**
 * Blocks and recipes resolve their own files before entering the shared installer.
 * Keep their catalog and configuration fixed until the last destination is planned.
 */
interface InstallationExtension {
    readonly loaded: LoadedRegistry;
    readonly config: IexUiConfig;
    readonly planWrites: (plan: InstallationPlan) => readonly AtomicWrite[];
}

/**
 * Reports retained files during preview and installation so consumers can review stale imports.
 * Uses one configuration snapshot for sources, dependencies, TypeScript paths and records.
 * Keep application-owned blocks and build settings out of registry checksums. Adoption
 * only records existing files, so it never changes a build configuration.
 * Preserve permissions on existing consumer files even when their contents are merged.
 * @param context Target directory and output streams.
 * @param names Items to check, including dependencies.
 * @param options Planning and conflict resolution flags.
 * @param mode Install, update, or adopt existing files.
 * @param extension Additional application files and the inputs used to prepare them.
 */
export function installRegistryItems(
    context: CliContext,
    names: readonly string[],
    options: CommandOptions,
    mode: InstallationMode,
    extension?: InstallationExtension,
): void {
    if (names.length === 0) {
        throw new Error('Pass at least one registry item name.');
    }
    if (options.backup && !readInstallManifest(context.cwd)) {
        throw new Error('Install components before recording a reversible update.');
    }

    const loaded = extension?.loaded ?? loadRegistry(context.rootDir);
    const config = extension?.config ?? loadConfig(context.cwd);
    const plan = planInstallation(loaded, config, context.cwd, names, mode);
    // Files from a removed item remain available for review. Its previous npm requirements cannot
    // be inferred from a missing manifest.
    const dependencyItems =
        mode === 'update' ? names.filter((name) => loaded.itemByName.has(name)) : names;
    const dependencies = createPackageJsonUpdate(loaded, context.cwd, dependencyItems, config);
    const pathWrites =
        mode === 'migrate' ? [] : planImportPaths(context.cwd, config, options.project);
    const extraWrites = [...pathWrites, ...(extension?.planWrites(plan) ?? [])];
    if (extraWrites.length > 0) {
        const destinations = new Set([
            dependencies.targetPath,
            plan.manifestWrite.targetPath,
            ...plan.files.map((file) => file.operation.writePath),
        ]);
        for (const write of extraWrites) {
            if (destinations.has(write.targetPath)) {
                throw new Error('Duplicate installation target: ' + write.targetPath);
            }
            destinations.add(write.targetPath);
        }
    }

    // Capture only writable targets. Reading all unchanged components again on large
    // installations would make a no-op upgrade unnecessarily expensive.
    const reviewed = reviewHistory(context.cwd, options);
    if (!options.dryRun && (!options.merge || options.apply)) {
        const paths = [
            plan.manifestWrite.targetPath,
            ...plan.files
                .filter(({ action }) => action !== 'unchanged' && action !== 'preserve-local')
                .map(({ operation }) => operation.writePath),
            ...extraWrites.map((write) => write.targetPath),
        ];
        if (dependencies.additions.length > 0 && mode !== 'migrate')
            paths.push(dependencies.targetPath);
        for (const path of paths) reviewed.set(path, snapshotFile(path));
    }
    for (const write of pathWrites) {
        context.stdout(`configure ${relativePosix(context.cwd, write.targetPath)}`);
    }
    for (const file of plan.files) {
        context.stdout(`${file.action} ${file.path} (${file.operation.itemName})`);
    }
    for (const file of plan.obsoleteFiles) {
        context.stdout(`${file.action} ${file.path} (${file.item}; local=${file.localState})`);
    }
    const retainedFiles = plan.obsoleteFiles.filter((file) => file.localState !== 'missing');
    if (retainedFiles.length > 0) {
        context.stdout(
            'The CLI keeps files marked removed-upstream. Review local edits before removing unused files.',
        );
        if (retainedFiles.some((file) => file.path.endsWith('.ts'))) {
            context.stdout(
                'TypeScript can still compile retired sources matched by your tsconfig. ' +
                    'Migrate their imports and move obsolete files outside the compilation paths. See docs/migration.md.',
            );
        }
    }
    for (const dependency of mode === 'migrate' ? [] : dependencies.additions) {
        context.stdout(`add dependency ${dependency.name}@${dependency.version}`);
    }
    const merged = options.merge ? previewMerges(context, plan.files) : new Map<string, Buffer>();
    if (options.dryRun || (options.merge && !options.apply)) {
        return;
    }

    if (
        !options.force &&
        plan.files.some((file) => file.action === 'conflict' && !merged.has(file.path))
    ) {
        if (mode === 'migrate') {
            throw new Error(
                'Migration requires every selected source file to exist and match the registry. Nothing was written; review diff first.',
            );
        }
        throw new Error(
            'Local changes conflict with registry files. Nothing was written. ' +
                'Run diff to review, or use --force to explicitly replace conflicts.',
        );
    }

    const changed = plan.files.filter(
        (file) =>
            file.action === 'create' ||
            file.action === 'update' ||
            (file.action === 'conflict' && (options.force || merged.has(file.path))),
    );
    const files = { ...plan.manifest.files };

    // Merged files keep the publisher revision as their base so the next update can still
    // distinguish the local portion of the merge from fresh upstream edits.
    for (const file of changed) {
        files[file.path] = {
            item: file.operation.itemName,
            hash: hashContents(file.operation.contents),
        };
    }
    const manifestContents = serializeInstallManifest({ ...plan.manifest, files });
    const manifestUnchanged =
        existsSync(plan.manifestWrite.targetPath) &&
        readFileSync(plan.manifestWrite.targetPath, 'utf8') === manifestContents;

    const writes: AtomicWrite[] = [
        ...changed.map(({ operation, path }) => ({
            targetPath: operation.writePath,
            contents: merged.get(path) ?? operation.contents,
            mode: operation.exists ? statSync(operation.writePath).mode : operation.mode,
        })),
        ...(mode !== 'migrate' && dependencies.additions.length > 0 ? [dependencies] : []),
        ...extraWrites,
        ...(manifestUnchanged ? [] : [{ ...plan.manifestWrite, contents: manifestContents }]),
    ];
    if (options.release) {
        const record = releaseRecord(context.cwd, { ...plan.manifest, files });
        if (
            !existsSync(record.targetPath) ||
            readFileSync(record.targetPath, 'utf8') !== record.contents
        ) {
            writes.push(record);
        }
    }
    if (options.backup && writes.length > 0) {
        writes.push(backupUpdate(context.cwd, writes));
    }
    if (options.merge || options.saveBase) {
        writes.push(...saveBases(context.cwd, plan.files));
    }
    writeFilesAtomically(writes, [], reviewed);

    if (mode !== 'migrate' && dependencies.additions.length > 0) {
        context.stdout('Run your package manager install to install added dependencies.');
    }
}

/**
 * Reports differences from the catalog without changing the project.
 * @param view In JSON output, outdated omits matching files. The full status includes unchanged
 *   files and items removed upstream.
 */
export function runInstallationStatus(
    context: CliContext,
    names: readonly string[],
    options: CommandOptions,
    view: 'status' | 'diff' | 'outdated',
): void {
    const selected = names.length > 0 ? names : (readInstallManifest(context.cwd)?.items ?? []);
    if (selected.length === 0) {
        throw new Error('No installed baseline. Run add <items> or migrate <items> first.');
    }

    const loaded = loadRegistry(context.rootDir);
    const plan = planInstallation(loaded, loadConfig(context.cwd), context.cwd, selected, 'update');
    if (options.json) {
        context.stdout(
            JSON.stringify(
                [
                    ...plan.files
                        .filter((file) => view !== 'outdated' || file.action !== 'unchanged')
                        .map(({ path, action }) => ({ path, action })),
                    ...plan.obsoleteFiles.map(({ path, action, localState }) => ({
                        path,
                        action,
                        localState,
                    })),
                ],
                null,
                2,
            ),
        );
        return;
    }
    for (const file of plan.files) {
        if (file.action === 'unchanged') {
            continue;
        }
        context.stdout(`${file.action} ${file.path}`);
        if (view === 'diff') {
            const local = file.operation.exists
                ? readFileSync(file.operation.writePath, 'utf8')
                : '';
            const incoming = Buffer.from(file.operation.contents).toString('utf8');
            context.stdout(formatFileDiff(file.path, local, incoming));
        }
    }
    for (const file of plan.obsoleteFiles) {
        context.stdout(`${file.action} ${file.path} (local=${file.localState})`);
        if (view === 'diff' && file.localState !== 'missing') {
            context.stdout(formatFileDiff(file.path, readFileSync(file.writePath, 'utf8'), ''));
        }
    }
    if (
        plan.obsoleteFiles.length === 0 &&
        plan.files.every((file) => file.action === 'unchanged')
    ) {
        context.stdout('Installed files match the registry.');
    }
}

/** Updates installed components. A file deleted locally counts as a change. */
export function runUpdate(
    context: CliContext,
    names: readonly string[],
    options: CommandOptions,
): void {
    const selected = names.length > 0 ? names : (readInstallManifest(context.cwd)?.items ?? []);
    runAdd(context, selected, options, 'update');
}

/**
 * Migration establishes a verifiable baseline. Adopt files of unknown origin only on an exact
 * match. Report conflicts rather than guessing how a file changed.
 */
export function runMigrate(
    context: CliContext,
    names: readonly string[],
    options: CommandOptions,
): void {
    if (options.force) {
        throw new Error(
            'migrate only adopts matching existing files; --force is unsupported. Review diff and use add or update to replace files.',
        );
    }
    runAdd(context, names, options, 'migrate');
}

/**
 * Displays the source of a registry file.
 * @param context Project paths and output streams.
 * @param name Item name.
 * @param pathInItem Path within the item.
 */
export function runViewFile(context: CliContext, name: string, pathInItem: string): void {
    const loaded = loadRegistry(context.rootDir);
    const item = loaded.itemByName.get(name);

    if (!item) {
        throw new Error(`Unknown registry item: ${name}`);
    }

    const file = item.files.find(
        (candidate) => candidate.path === pathInItem || candidate.target === pathInItem,
    );

    if (!file) {
        throw new Error(`Item "${name}" does not contain file "${pathInItem}".`);
    }

    context.stdout(readTextFile(resolveRegistrySourcePath(context.rootDir, file)));
}

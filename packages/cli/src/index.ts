#!/usr/bin/env node

import { isImportPrefix } from '@iexexchanger/iex-ui-schema';
import { printAssistantSkill } from './assistant-skill.js';
import { hasDistributionSources, stageDistribution } from './distribution.js';
import { runRecipe } from './recipe.js';
import { connectRegistry } from './registry-connect.js';
import { rollbackUpdate, reportRelease } from './history.js';
import { runRegistrySource, verifySnapshot } from './registry-sources.js';
import { inspectUsage, migrateSources } from './application.js';
import { runBlocks } from './blocks.js';
import { runTheme } from './theme.js';
import { inspect } from './inspect.js';
import { loadRegistry, REGISTRY_NAMESPACE } from './registry.js';
import { normalizeCwd, resolveRepositoryRoot } from './fs.js';
import {
    type CliContext,
    type CommandOptions,
    runAdd,
    runInfo,
    runInit,
    runList,
    runSearch,
    runValidate,
    runView,
    runViewFile,
    runInstallationStatus,
    runUpdate,
    runMigrate,
} from './commands.js';

/**
 * A command's validated flags and positional arguments. An explicit snapshot replaces the
 * checkout only for this invocation.
 */
interface ParsedArgs {
    readonly command: string;
    readonly values: readonly string[];
    readonly options: CommandOptions & {
        readonly cwd: string;
    };
}

const DEFAULT_TEMPLATE = 'angular-app';
export type CliOutput = Pick<CliContext, 'stdout' | 'stderr'>;
const DEFAULT_OUTPUT: CliOutput = {
    stdout: (message) => { process.stdout.write(`${message}\n`); },
    stderr: (message) => { process.stderr.write(`${message}\n`); },
};

/** A missing --cwd value must never silently redirect installation into the current directory. */
function optionValue(option: string, value: string | undefined): string {
    if (value === undefined || value.trim().length === 0 || value.startsWith('--')) {
        throw new Error(`Pass a value after ${option}.`);
    }

    return value;
}

/**
 * Parses arguments without external dependencies. A help flag before or after the command name
 * prints usage only, so even init --help leaves project files untouched. Keep import
 * migrations separate from registry names and ordinary template migrations.
 * A standalone version flag reports the catalog version. In a pack command, --version
 * instead consumes the maintainer's requested release version.
 * @param argv Arguments after the Node executable and script path.
 * @returns Parsed command-line arguments.
 */
function parseArgs(argv: readonly string[]): ParsedArgs {
    const values: string[] = [];
    let command = 'help';
    let cwd = '.';
    let json = false;
    let dryRun = false;
    let force = false;
    let template = DEFAULT_TEMPLATE;
    let project: string | undefined;
    let packageVersion: string | undefined;
    let preset: string | undefined;
    let fromPrefix: string | undefined;
    let commandWasSet = false;
    let apply = false;
    let backup = false;
    let merge = false;
    let release = false;
    let saveBase = false;
    let snapshot: string | undefined;
    let pin: string | undefined;

    for (let index = 0; index < argv.length; index += 1) {
        const arg = argv[index];

        switch (arg) {
            case '--help':
            case '-h':
                command = 'help';
                commandWasSet = true;
                break;

            case '--cwd':
                cwd = optionValue(arg, argv[index + 1]);
                index += 1;
                break;

            case '--project':
                project = optionValue(arg, argv[index + 1]);
                index += 1;
                break;

            case '-v':
            case '--version':
                if (argv.length === 1) {
                    command = '--version';
                    break;
                }
                if (arg === '-v') {
                    throw new Error('Use -v on its own to display the installed version.');
                }
                if (packageVersion !== undefined) {
                    throw new Error('Pass a single release version.');
                }
                packageVersion = optionValue(arg, argv[++index]);
                break;

            case '--preset':
                if (preset !== undefined) {
                    throw new Error('Pass a single theme preset.');
                }
                preset = optionValue(arg, argv[++index]);
                break;

            case '--from-prefix':
                fromPrefix = optionValue(arg, argv[++index]);
                break;

            case '--snapshot':
                snapshot = optionValue(arg, argv[++index]);
                break;
            case '--pin':
                pin = optionValue(arg, argv[++index]);
                break;
            case '--apply':
                apply = true;
                break;
            case '--backup':
                backup = true;
                break;
            case '--merge':
                merge = true;
                break;
            case '--save-base':
                saveBase = true;
                break;
            case '--release':
                release = true;
                break;
            case '--json':
                json = true;
                break;

            case '--dry-run':
                dryRun = true;
                break;

            case '--force':
                force = true;
                break;

            case '--template':
                template = optionValue(arg, argv[index + 1]);
                index += 1;
                break;

            default:
                if (arg?.startsWith('--')) {
                    throw new Error(`Unknown option: ${arg}`);
                }
                if (arg === undefined) {
                    continue;
                }
                if (!commandWasSet) {
                    command = arg;
                    commandWasSet = true;
                } else {
                    values.push(arg);
                }
        }
    }

    if (command !== 'help') {
        if (packageVersion !== undefined && command !== 'pack') {
            throw new Error('Use --version on its own or pass a release version to pack.');
        }
        if (preset !== undefined && command !== 'init') {
            throw new Error('Use --preset only with init.');
        }
        if (fromPrefix !== undefined && (command !== 'codemod' || !isImportPrefix(fromPrefix))) {
            throw new Error(
                'Use --from-prefix with codemod and a valid import prefix such as @ui.',
            );
        }
        const install = ['add', 'update', 'migrate'].includes(command);
        if ((snapshot || pin) && (!snapshot || !pin || !install)) {
            throw new Error(
                'Use --snapshot <directory> and --pin <digest> together on add, update or migrate.',
            );
        }
        if ((backup || merge) && command !== 'update') {
            throw new Error('Only update supports --backup and --merge.');
        }
        if ((saveBase || release) && !install) {
            throw new Error('Use --save-base or --release on add, update or migrate.');
        }
        const connect = command === 'registry' && values[0] === 'connect';
        const review = merge || connect || ['rollback', 'codemod', 'recipe'].includes(command);
        if (apply && (dryRun || !review)) {
            throw new Error('Use --apply for a reviewed change without --dry-run.');
        }
        if (force && review) {
            throw new Error('Review commands never accept --force.');
        }
    }

    return {
        command,
        values,
        options: {
            cwd,
            apply,
            merge,
            backup,
            release,
            saveBase,
            ...(snapshot && pin ? { snapshot, pin } : {}),
            json,
            dryRun,
            force,
            template,
            ...(packageVersion === undefined ? {} : { packageVersion }),
            ...(preset === undefined ? {} : { preset }),
            ...(project === undefined ? {} : { project }),
            ...(fromPrefix === undefined ? {} : { fromPrefix }),
        },
    };
}

/**
 * Lists the commands available from this catalog. The installed CLI has no checkout
 * sources to rebuild an archive, even when the user's application is itself a repository.
 * @param rootDir Catalog supplied by the launcher.
 * @param stdout Function that writes help text.
 */
function printHelp(rootDir: string, stdout: (message: string) => void): void {
    const maintainerHelp = hasDistributionSources(rootDir)
        ? '\nMaintainers:\n  iex-ui pack <new-directory> [--version <semver>] [--dry-run]\n'
        : '';
    stdout(`iEX UI CLI

Usage:
  iex-ui --version|-v
  iex-ui info [--cwd .] [--project <name>] [--json]
  iex-ui doctor|check-compatibility [item...] [--cwd .] [--json]
  iex-ui analyze|size|duplicates [item...] [--json]
  iex-ui impact <item> [--json]
  iex-ui inventory [--cwd .] [--json]
  iex-ui release [--cwd .] [--json]
  iex-ui rollback [--cwd .] [--dry-run|--apply]
  iex-ui codemod <file.ts|file.html...> [--from-prefix @ui] [--cwd .] [--dry-run|--apply]
  iex-ui compare <first> <second> [item...] [--json]
  iex-ui explain <item> [--json]
  iex-ui registry list|health [@namespace[@version]] [--json]
  iex-ui registry fetch @namespace[@version] [item ...] [--cwd .] [--dry-run] [--json]
  iex-ui registry connect <registry-url-pattern> [--project <name>] [--dry-run|--apply] [--json]
  iex-ui recipe <file.json> [--cwd .] [--project <name>] [--dry-run|--apply] [--json]
  iex-ui mcp [--cwd .] [--project <name>]
  iex-ui skill [--cwd .]
  iex-ui blocks list|view|add [name...] [--cwd .] [--dry-run]
  iex-ui theme list|show|apply|import|export [theme] [json|css|scss] [path] [--dry-run]
  iex-ui outdated [item...] [--cwd .] [--json]
  iex-ui validate [--cwd .]
  iex-ui list [--json]
  iex-ui search <query> [--json]
  iex-ui view <item> [--json]
  iex-ui view-file <item> <path>
  iex-ui init [--cwd .] [--template angular-app|angular-workspace] [--preset <theme>] [--dry-run]
  iex-ui add <item...> [--cwd .] [--dry-run] [--force]
  iex-ui status|diff [item...] [--cwd .] [--json]
  iex-ui update [item...] [--cwd .] [--dry-run] [--force]
  iex-ui migrate <item...> [--cwd .] [--dry-run]
  add, migrate and update also accept --save-base, --release and --snapshot <directory> --pin <digest>.
  update also accepts --backup and --merge [--apply].
  Set importPrefix in iex-ui.config.json to customize @ui imports.
  init, add, blocks add, update, inventory and rollback accept --project <Angular application name>.
${maintainerHelp}
Examples:
  iex-ui validate --cwd .
  iex-ui search button
  iex-ui add ${REGISTRY_NAMESPACE}/button dialog --cwd ./my-angular-app --dry-run
`);
}

/**
 * Named sources can require network access. Route them through the asynchronous entry point so
 * the source configuration determines which catalog to read. Connecting a static client
 * only prepares local workspace files, even when a malformed URL starts with a namespace.
 */
function isRegistrySourceRequest({ command, values }: ParsedArgs): boolean {
    if (command !== 'registry' || values[0] === 'connect') {
        return false;
    }
    return values[0] === 'fetch' || values[1]?.startsWith('@') === true;
}

/**
 * Resolve only the built-in namespace. Keep foreign names intact so an unknown source cannot
 * silently select a local item with the same short name.
 * @param name Item or block address as entered on the command line.
 * @returns The catalog key used for dependency resolution and the installation record.
 */
function localItemName(name: string): string {
    const prefix = REGISTRY_NAMESPACE + '/';
    return name.startsWith(prefix) && name.length > prefix.length ? name.slice(prefix.length) : name;
}

/**
 * Dispatches local commands. Version output follows the launcher's catalog, independently
 * of application state. For updates from a snapshot, check the requested scope before a
 * missing item can be treated as an upstream removal.
 * @param context Library and project directories and output streams.
 * @param parsed Previously parsed arguments.
 * @returns Local command exit code.
 */
function runLocalCommand(context: CliContext, parsed: ParsedArgs): number {
    const names = parsed.values.map(localItemName);
    const { snapshot, pin } = parsed.options;
    if (snapshot && pin && parsed.command !== 'help') {
        const scope = parsed.command === 'update' ? names : undefined;
        context = { ...context, rootDir: verifySnapshot(context.cwd, snapshot, pin, scope) };
    }
    switch (parsed.command) {
        case '--version':
            context.stdout(loadRegistry(context.rootDir).registry.version);
            return 0;
        case 'skill':
            printAssistantSkill(context, parsed.values);
            return 0;
        case 'recipe':
            runRecipe(context, parsed.values, parsed.options);
            return 0;
        case 'blocks': {
            const [action = ''] = parsed.values;
            runBlocks(context, [action, ...names.slice(1)], parsed.options);
            return 0;
        }
        case 'theme':
            runTheme(context, parsed.values, parsed.options);
            return 0;
        case 'pack':
            stageDistribution(context, parsed.values, parsed.options);
            return 0;
        case 'inventory':
        case 'release':
        case 'rollback':
            if (names.length) throw new Error('Unexpected arguments for ' + parsed.command);
            if (parsed.command === 'inventory') inspectUsage(context, parsed.options);
            if (parsed.command === 'release') reportRelease(context, parsed.options);
            if (parsed.command === 'rollback') rollbackUpdate(context, parsed.options);
            return 0;
        case 'codemod':
            migrateSources(context, parsed.values, parsed.options);
            return 0;
        case 'impact':
        case 'doctor':
        case 'check-compatibility':
        case 'analyze':
        case 'compare':
        case 'size':
        case 'duplicates':
        case 'explain':
            return inspect(context, parsed.command, names, parsed.options);
        case 'registry':
            if (parsed.values[0] === 'connect') {
                connectRegistry(context, parsed.values.slice(1), parsed.options);
                return 0;
            }
            return inspect(context, parsed.command, parsed.values, parsed.options);
        case 'info':
            runInfo(context, parsed.options);
            return 0;

        case 'validate':
            runValidate(context);
            return 0;

        case 'list':
            runList(context, parsed.options);
            return 0;

        case 'search':
            runSearch(context, names.join(' '), parsed.options);
            return 0;

        case 'view':
            runView(context, names[0] ?? '', parsed.options);
            return 0;

        case 'view-file':
            runViewFile(context, names[0] ?? '', parsed.values[1] ?? '');
            return 0;

        case 'init':
            runInit(context, parsed.options);
            return 0;

        case 'add':
            runAdd(context, names, parsed.options);
            return 0;

        case 'outdated':
        case 'status':
        case 'diff':
            runInstallationStatus(context, names, parsed.options, parsed.command);
            return 0;

        case 'update':
            runUpdate(context, names, parsed.options);
            return 0;

        case 'migrate':
            runMigrate(context, names, parsed.options);
            return 0;

        case 'help':
            printHelp(context.rootDir, context.stdout);
            return 0;

        default:
            context.stderr(`Unknown command: ${parsed.command}`);
            printHelp(context.rootDir, context.stderr);
            return 1;
    }
}

/**
 * Runs local commands synchronously. Named sources and streaming requests need the async entry
 * point so callers never receive a premature success while work is pending.
 * @param argv Arguments after the executable and script path.
 * @param rootDir Installed CLI root.
 * @param output Report and error streams.
 * @returns Exit code for the caller.
 */
export function runCli(
    argv: readonly string[],
    rootDir: string,
    output: CliOutput = DEFAULT_OUTPUT,
): number {
    try {
        const parsed = parseArgs(argv);
        if (parsed.command === 'mcp') {
            throw new Error('Use runCliAsync for MCP sessions.');
        }
        if (isRegistrySourceRequest(parsed)) {
            throw new Error('Use runCliAsync for named registry sources.');
        }
        const context = { rootDir, cwd: normalizeCwd(parsed.options.cwd), ...output };
        return runLocalCommand(context, parsed);
    } catch (error) {
        output.stderr(error instanceof Error ? error.message : String(error));
        return 1;
    }
}

/**
 * Handles named registries, local tools and ordinary CLI commands. Load the stdio protocol
 * only for a requested session and keep all ordinary CLI logging off that stream.
 * @param argv Arguments after the executable and script path.
 * @param rootDir Installed CLI root.
 * @param output Report and error streams.
 * @returns Process exit code.
 */
export async function runCliAsync(
    argv: readonly string[],
    rootDir: string,
    output: CliOutput = DEFAULT_OUTPUT,
): Promise<number> {
    try {
        const parsed = parseArgs(argv);
        const context = { rootDir, cwd: normalizeCwd(parsed.options.cwd), ...output };
        if (parsed.command === 'mcp') {
            const { runAssistantServer } = await import('./assistant.js');
            return await runAssistantServer(context, parsed.values, parsed.options);
        }
        if (isRegistrySourceRequest(parsed)) {
            return await runRegistrySource(context, parsed.values, parsed.options);
        }
        return runLocalCommand(context, parsed);
    } catch (error) {
        output.stderr(error instanceof Error ? error.message : String(error));
        return 1;
    }
}

const isDirectRun = process.argv[1]?.endsWith('/packages/cli/dist/index.js') === true
    || process.argv[1]?.endsWith('\\packages\\cli\\dist\\index.js') === true;

if (isDirectRun) {
    process.exitCode = await runCliAsync(process.argv.slice(2), resolveRepositoryRoot(import.meta.url));
}

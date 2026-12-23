#!/usr/bin/env node

import { stageDistribution } from './distribution.js';
import { rollbackUpdate, reportRelease } from './history.js';
import { runRegistrySource, verifySnapshot } from './registry-sources.js';
import { inspectUsage, migrateSources } from './application.js';
import { runBlocks } from './blocks.js';
import { runTheme } from './theme.js';
import { inspect } from './inspect.js';
import { REGISTRY_NAMESPACE } from './registry.js';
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
 * prints usage only, so even init --help leaves project files untouched.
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
        if (apply && (dryRun || !(merge || command === 'rollback' || command === 'codemod'))) {
            throw new Error(
                'Use --apply only to commit a merge, rollback or codemod, without --dry-run.',
            );
        }
        if (force && (merge || command === 'rollback' || command === 'codemod')) {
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
            ...(project === undefined ? {} : { project }),
        },
    };
}

/**
 * Lists supported CLI commands and local installation examples.
 * @param stdout Function that writes help text.
 */
function printHelp(stdout: (message: string) => void): void {
    stdout(`iEX UI CLI

Usage:
  iex-ui info [--cwd .] [--json]
  iex-ui doctor|check-compatibility [item...] [--cwd .] [--json]
  iex-ui analyze|size|duplicates [item...] [--json]
  iex-ui pack <new-directory> [--dry-run]
  iex-ui impact <item> [--json]
  iex-ui inventory [--cwd .] [--json]
  iex-ui release [--cwd .] [--json]
  iex-ui rollback [--cwd .] [--dry-run|--apply]
  iex-ui codemod <file.ts|file.html...> [--cwd .] [--dry-run|--apply]
  iex-ui compare <first> <second> [item...] [--json]
  iex-ui explain <item> [--json]
  iex-ui registry list|health [@namespace[@version]] [--json]
  iex-ui registry fetch @namespace[@version] [--cwd .] [--dry-run]
  iex-ui blocks list|view|add [name...] [--cwd .] [--dry-run]
  iex-ui theme list|show|apply|import|export [theme] [json|css|scss] [path] [--dry-run]
  iex-ui outdated [item...] [--cwd .] [--json]
  iex-ui validate [--cwd .]
  iex-ui list [--json]
  iex-ui search <query> [--json]
  iex-ui view <item> [--json]
  iex-ui view-file <item> <path>
  iex-ui init [--cwd .] [--template angular-app|angular-workspace] [--dry-run]
  iex-ui add <item...> [--cwd .] [--dry-run] [--force]
  iex-ui status|diff [item...] [--cwd .] [--json]
  iex-ui update [item...] [--cwd .] [--dry-run] [--force]
  iex-ui migrate <item...> [--cwd .] [--dry-run]
  add, migrate and update also accept --save-base, --release and --snapshot <directory> --pin <digest>.
  update also accepts --backup and --merge [--apply].
  init also accepts --project <Angular application name>.

Examples:
  iex-ui validate --cwd .
  iex-ui search button
  iex-ui add ${REGISTRY_NAMESPACE}/button dialog --cwd ./my-angular-app --dry-run
`);
}

/**
 * Named sources can require network access. Route them through the asynchronous entry point so
 * the source configuration determines which catalog to read.
 */
function isRegistrySourceRequest({ command, values }: ParsedArgs): boolean {
    return command === 'registry' && (values[0] === 'fetch' || values[1]?.startsWith('@') === true);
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
 * Dispatches a parsed local command. Both entry points share --cwd and --help handling. Reject
 * unknown commands before inspecting the project or writing configuration.
 * @param context Library and project directories and output streams.
 * @param parsed Previously parsed arguments.
 * @returns Local command exit code.
 */
function runLocalCommand(context: CliContext, parsed: ParsedArgs): number {
    const names = parsed.values.map(localItemName);
    const { snapshot, pin } = parsed.options;
    if (snapshot && pin && parsed.command !== 'help') {
        context = { ...context, rootDir: verifySnapshot(context.cwd, snapshot, pin) };
    }
    switch (parsed.command) {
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
            printHelp(context.stdout);
            return 0;

        default:
            context.stderr(`Unknown command: ${parsed.command}`);
            printHelp(context.stderr);
            return 1;
    }
}

/**
 * Runs local commands synchronously. Rejects named sources before opening the catalog because
 * those requests require the asynchronous entry point.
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
 * Handles named registries and ordinary CLI commands. Only explicitly configured HTTPS sources
 * require network access.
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

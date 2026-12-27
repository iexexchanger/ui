import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_IMPORT_PREFIX } from '@iexexchanger/iex-ui-schema';
import { runBlocks } from './blocks.js';
import {
    runAdd,
    runInfo,
    runInstallationStatus,
    type CliContext,
    type CommandOptions,
} from './commands.js';
import { assertRealPathInsideDirectory, readTextFile, resolveConfigPath } from './fs.js';
import { requireJsonObject, requireNonEmptyString, requireStringArray } from './json.js';
import {
    loadConfig,
    loadRegistry,
    REGISTRY_NAMESPACE,
    resolveRegistryItems,
    searchItems,
} from './registry.js';

const itemPattern = /^(?:@iex-ui\/)?[a-z][a-z0-9-]*$/u;
const itemSchema = { type: 'string', pattern: itemPattern.source, maxLength: 128 };
const argumentsByKind = {
    none: {},
    query: { query: { type: 'string', minLength: 1, maxLength: 256 } },
    item: { name: itemSchema },
    items: { items: { type: 'array', minItems: 1, maxItems: 32, items: itemSchema } },
};

/**
 * Each operation accepts a single known argument shape. Paths, installation flags and registry
 * locations are deliberately absent from the protocol and stay under the host's control.
 */
interface AssistantTool {
    readonly name: string;
    readonly description: string;
    readonly kind: keyof typeof argumentsByKind;
}

const tools: readonly AssistantTool[] = [
    {
        name: 'get_project_info',
        description: 'Inspect the active Angular project, import paths and installed catalog.',
        kind: 'none',
    },
    {
        name: 'list_components',
        description: 'List installable Angular component families in the local catalog.',
        kind: 'none',
    },
    {
        name: 'search_components',
        description: 'Find catalog items by name, alias, description or selector.',
        kind: 'query',
    },
    {
        name: 'get_component',
        description: 'Read the Angular API, selectors and keyboard notes for a component.',
        kind: 'item',
    },
    {
        name: 'get_examples',
        description: 'Read the example from the same component reference as the local catalog.',
        kind: 'item',
    },
    {
        name: 'get_dependencies',
        description: 'Resolve local items and package requirements with this project’s options.',
        kind: 'item',
    },
    {
        name: 'list_blocks',
        description: 'List complete layouts and their required iEX UI components.',
        kind: 'none',
    },
    {
        name: 'get_block',
        description: 'Read a block template from the bundled catalog.',
        kind: 'item',
    },
    {
        name: 'preview_install',
        description: 'Preview component files and package changes without writing anything.',
        kind: 'items',
    },
    {
        name: 'preview_blocks',
        description: 'Preview adding application-owned blocks and their component dependencies.',
        kind: 'items',
    },
    {
        name: 'check_updates',
        description:
            'Compare the installed sources with the local catalog without fetching updates.',
        kind: 'none',
    },
];

/**
 * Describe all local operations using strict input schemas. Every tool is read-only, including
 * installation previews. The server never connects to a registry over the network.
 */
export function listAssistantTools(): object[] {
    return tools.map(({ name, description, kind }) => {
        const properties = argumentsByKind[kind];
        return {
            name,
            description,
            annotations: { readOnlyHint: true, openWorldHint: false },
            inputSchema: {
                type: 'object',
                properties,
                required: Object.keys(properties),
                additionalProperties: false,
            },
        };
    });
}

/**
 * Accept short names and fully qualified local item names. A caller cannot choose a path,
 * another registry namespace or a command-line flag.
 */
function itemName(value: string): string {
    if (value.length > itemSchema.maxLength || !itemPattern.test(value)) {
        throw new Error('Expected a local iEX UI catalog item.');
    }
    return value.startsWith(REGISTRY_NAMESPACE + '/')
        ? value.slice(REGISTRY_NAMESPACE.length + 1)
        : value;
}

/**
 * Enforce the advertised shape even for clients that do not validate JSON Schema.
 * @returns Validated positional values for the fixed operation selected by the host.
 */
function toolValues(tool: AssistantTool, input: unknown): string[] {
    const args = requireJsonObject(input, 'Tool arguments');
    const properties = argumentsByKind[tool.kind];
    for (const key of Object.keys(args)) {
        if (!Object.hasOwn(properties, key)) throw new Error('Unexpected tool argument: ' + key);
    }
    switch (tool.kind) {
        case 'none':
            return [];
        case 'query': {
            const query = requireNonEmptyString(args['query'], 'query');
            if (query.length > argumentsByKind.query.query.maxLength) {
                throw new Error('Search queries must fit in 256 characters.');
            }
            return [query];
        }
        case 'item':
            return [itemName(requireNonEmptyString(args['name'], 'name'))];
        case 'items': {
            const items = requireStringArray(args['items'], 'items');
            if (!items.length || items.length > argumentsByKind.items.items.maxItems) {
                throw new Error('Choose between 1 and 32 items.');
            }
            return items.map(itemName);
        }
    }
}

/**
 * Execute local CLI operations with fresh read-only options on each call. Re-read the project
 * configuration each time so previews follow edits made while the assistant is running.
 */
function execute(
    context: CliContext,
    project: string | undefined,
    name: string,
    values: readonly string[],
): string {
    const options: CommandOptions = {
        dryRun: true,
        force: false,
        json: true,
        template: 'angular-app',
        ...(project === undefined ? {} : { project }),
    };
    const lines: string[] = [];
    const local: CliContext = {
        ...context,
        stdout: (line: string): void => {
            lines.push(line);
        },
        stderr: (line: string): void => {
            throw new Error(line);
        },
    };
    switch (name) {
        case 'get_project_info':
            runInfo(local, options);
            break;
        case 'check_updates':
            runInstallationStatus(local, [], options, 'outdated');
            break;
        case 'preview_install':
            runAdd(local, values, options);
            break;
        case 'list_blocks':
            runBlocks(local, ['list'], options);
            break;
        case 'get_block':
            runBlocks(local, ['view', ...values], options);
            break;
        case 'preview_blocks':
            runBlocks(local, ['add', ...values], options);
            break;
        default:
            return catalogText(context, name, values);
    }
    return lines.join('\n');
}

/**
 * Read only generated guides for registered UI families. Adapt the import prefix to the
 * consumer and keep gallery-only code separate from the public API in tool responses.
 */
function catalogText(context: CliContext, name: string, values: readonly string[]): string {
    const loaded = loadRegistry(context.rootDir);
    const [value = ''] = values;
    if (name === 'list_components' || name === 'search_components') {
        const entries =
            name === 'list_components'
                ? loaded.registry.items.filter((entry) => entry.type === 'registry:ui')
                : searchItems(loaded.registry, value);
        return JSON.stringify(
            entries.map(({ name, title, description }) => ({ name, title, description })),
        );
    }
    const config = existsSync(resolveConfigPath(context.cwd)) ? loadConfig(context.cwd) : undefined;
    if (name === 'get_dependencies') {
        const items = resolveRegistryItems(loaded, values, config);
        return JSON.stringify(
            items.map(({ name, dependencies, registryDependencies }) => ({
                name,
                dependencies,
                registryDependencies,
            })),
        );
    }
    const item = loaded.itemByName.get(value);
    if (item?.type !== 'registry:ui') throw new Error('Unknown component: ' + value);
    const path = assertRealPathInsideDirectory(
        context.rootDir,
        join(context.rootDir, 'docs/components', item.name + '.md'),
    );
    if (!existsSync(path)) throw new Error('Component reference unavailable in this catalog.');
    const prefix = config?.importPrefix ?? DEFAULT_IMPORT_PREFIX;
    const guide = readTextFile(path).replaceAll('@ui/', prefix + '/');
    const example = guide.indexOf('\n## Example\n');
    if (example < 0) throw new Error('Missing example for ' + item.name);
    if (name === 'get_examples') return guide.slice(example).trim();
    return guide.slice(0, example).trim();
}

/**
 * Distinguish an unknown operation from a recognized tool with invalid input. The former is
 * a protocol error. The latter returns a tool error the assistant can correct and retry.
 */
export function callAssistantTool(
    context: CliContext,
    project: string | undefined,
    name: string,
    input: unknown,
): object | undefined {
    const tool = tools.find((entry) => entry.name === name);
    if (!tool) return undefined;
    try {
        const text = execute(context, project, name, toolValues(tool, input));
        return { content: [{ type: 'text', text }] };
    } catch (error) {
        const text = error instanceof Error ? error.message : 'The local catalog operation failed.';
        return { isError: true, content: [{ type: 'text', text }] };
    }
}

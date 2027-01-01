import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_IMPORT_PREFIX } from '@iexexchanger/iex-ui-schema';
import { ASSISTANT_SKILL_PATH } from './assistant-skill.js';
import { assertRealPathInsideDirectory, readTextFile, resolveConfigPath } from './fs.js';
import { loadConfig, type LoadedRegistry } from './registry.js';

const markdown = 'text/markdown';
const skillUri = 'iex-ui://guides/skill';
const componentBase = 'iex-ui://components/';

export const assistantPrompts = [
    {
        name: 'plan_component',
        description: 'Check a component API and preview adding it to the current Angular app.',
        arguments: [
            { name: 'component', description: 'Component name, such as button', required: true },
        ],
    },
    {
        name: 'review_updates',
        description: 'Review catalog updates and identify local edits to preserve.',
        arguments: [],
    },
];

/**
 * Share the bundled Markdown between tools and resources. A client resolving checkout
 * links against iex-ui://components/ would request nonexistent MCP resources. Point
 * source links at the public repository while keeping application imports local.
 * Generated links precede the first code fence. Leave link-like example text intact.
 */
export function componentGuide(
    loaded: LoadedRegistry,
    name: string,
    prefix: string = DEFAULT_IMPORT_PREFIX,
): string {
    const item = loaded.itemByName.get(name);
    if (item?.type !== 'registry:ui') throw new Error('Unknown component: ' + name);
    const path = assertRealPathInsideDirectory(
        loaded.rootDir,
        join(loaded.rootDir, 'docs/components', item.name + '.md'),
    );
    if (!existsSync(path)) throw new Error('Component reference unavailable in this catalog.');
    const guide = readTextFile(path).replaceAll('@ui/', () => prefix + '/');
    const fence = guide.indexOf('\n```');
    const end = fence === -1 ? guide.length : fence;
    const reference = guide.slice(0, end).replaceAll(
        '](../../',
        '](https://github.com/iexexchanger/ui/blob/2.x/',
    );
    return reference + guide.slice(end);
}

/**
 * Expose only concrete references shipped with this CLI. Clients can attach a
 * single Markdown document without fetching the entire registry or its sources.
 */
export function assistantResources(
    loaded: LoadedRegistry,
): readonly { name: string; uri: string; mimeType: string }[] {
    return [
        { name: 'iEX UI skill', uri: skillUri, mimeType: markdown },
        ...loaded.registry.items
            .filter((item) => item.type === 'registry:ui')
            .map(({ name, title }) => ({
                name: title,
                uri: componentBase + name,
                mimeType: markdown,
            })),
    ];
}

/**
 * Resolve an advertised resource by exact identifier. The URI cannot select a
 * filesystem path or change the workspace. Unavailable documents are omitted.
 */
export function readAssistantResource(
    loaded: LoadedRegistry,
    uri: string,
    cwd: string,
): object | undefined {
    let text: string;
    if (uri === skillUri) {
        text = readTextFile(join(loaded.rootDir, ASSISTANT_SKILL_PATH));
    } else {
        if (!uri.startsWith(componentBase)) return;
        const name = uri.slice(componentBase.length);
        if (loaded.itemByName.get(name)?.type !== 'registry:ui') return;
        const config = existsSync(resolveConfigPath(cwd)) ? loadConfig(cwd) : undefined;
        text = componentGuide(loaded, name, config?.importPrefix);
    }
    return { contents: [{ uri, mimeType: markdown, text }] };
}

/**
 * Build a user message without calling any tools. Accept a known component name
 * for the installation plan and no arguments for the workspace-wide review.
 */
export function assistantPrompt(
    loaded: LoadedRegistry,
    name: string,
    args: Record<string, unknown>,
): object | undefined {
    let text: string;
    if (name === 'plan_component') {
        const component = args['component'];
        if (
            Object.keys(args).length !== 1 ||
            typeof component !== 'string' ||
            loaded.itemByName.get(component)?.type !== 'registry:ui'
        )
            return;
        text = `Use get_project_info, get_component and get_examples to show how to use ${component} with the project's import prefix. Run preview_install for ${component} and summarize dependencies, file changes and conflicts. Leave files unchanged.`;
    } else if (name === 'review_updates' && !Object.keys(args).length) {
        text =
            'Use get_project_info and check_updates to compare installed sources with the bundled catalog. Identify local edits and conflicts, then propose a review plan. Leave files unchanged.';
    } else {
        return;
    }
    return { messages: [{ role: 'user', content: { type: 'text', text } }] };
}

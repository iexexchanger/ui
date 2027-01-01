import { spawnSync } from 'node:child_process';
import {
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    statSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { requireJsonObject } from './json';

const source = dirname(fileURLToPath(import.meta.url));
const binary = join(source, '../dist/index.js');
let project: string;

beforeEach(() => {
    project = mkdtempSync(join(tmpdir(), 'iex-assistant-'));
    const template = join(source, '../../../templates/angular-app/iex-ui.config.json');
    const config = requireJsonObject(
        JSON.parse(readFileSync(template, 'utf8')),
        'Angular template',
    );
    writeFileSync(
        join(project, 'iex-ui.config.json'),
        JSON.stringify({
            ...config,
            importPrefix: '@company/ui',
            icons: 'none',
            naturalDates: false,
        }),
    );
    writeFileSync(join(project, 'package.json'), '{"name":"assistant-fixture","private":true}');
});

afterEach(() => {
    rmSync(project, { recursive: true, force: true });
});

/**
 * Exercise the compiled entry point outside the checkout. A successful process must emit only
 * response frames or skill text and terminate on end-of-input without a running server.
 * Preserve trailing whitespace so the redirected skill can be checked byte for byte.
 */
function run(command: string, input = '', args: readonly string[] = []): string {
    const result = spawnSync(process.execPath, [binary, command, ...args], {
        cwd: project,
        input,
        encoding: 'utf8',
        timeout: 10_000,
    });
    expect(result.status, result.stderr || result.error?.message).toBe(0);
    expect(result.stderr).toBe('');
    return result.stdout;
}

/**
 * Include managed files, newly created directories and local template edits in the comparison.
 * A read-only preview must leave even the existing installation baseline unchanged.
 */
function snapshot(): Map<string, string | null> {
    const files = new Map<string, string | null>();
    for (const relative of readdirSync(project, { recursive: true, encoding: 'utf8' })) {
        const path = join(project, relative);
        files.set(relative, statSync(path).isDirectory() ? null : readFileSync(path, 'base64'));
    }
    return files;
}

/**
 * Use real newline-delimited input, including incomplete or invalid requests supplied as strings.
 * Failing to parse a line catches accidental CLI logging on the protocol stream.
 */
function exchange(...requests: readonly unknown[]): unknown[] {
    const input = requests.map((request) =>
        typeof request === 'string' ? request : JSON.stringify(request),
    );
    return run('mcp', input.join('\n') + '\n')
        .trimEnd()
        .split('\n')
        .map((line): unknown => JSON.parse(line));
}

const initialize = {
    jsonrpc: '2.0',
    id: 0,
    method: 'initialize',
    params: {
        protocolVersion: '2025-11-25',
        capabilities: {},
        clientInfo: { name: 'integration-test', version: '1.0.0' },
    },
};
const ready = { jsonrpc: '2.0', method: 'notifications/initialized' };
const buttonSource =
    '](https://github.com/iexexchanger/ui/blob/2.x/packages/ui/components/button/button.component.ts)';

/**
 * Build a client request with an explicit correlation ID. Invalid arguments are intentional
 * in the negative cases and must survive JSON encoding unchanged.
 */
function call(id: number, name: string, args: unknown = {}): object {
    return { jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } };
}

/**
 * Read the first text block from an MCP response without assuming that a tool succeeded.
 */
function content(response: unknown): string {
    const result = requireJsonObject(requireJsonObject(response, 'reply')['result'], 'result');
    expect(result['isError']).not.toBe(true);
    const blocks = result['content'];
    if (!Array.isArray(blocks)) throw new Error('Missing tool output.');
    const text = requireJsonObject(blocks[0], 'text block')['text'];
    if (typeof text !== 'string') throw new Error('Expected a text block.');
    return text;
}

describe('iEX UI assistant commands', () => {
    it('initializes a local read-only tool server and preserves request IDs', () => {
        const replies = exchange(
            { jsonrpc: '2.0', id: 'early', method: 'tools/list' },
            initialize,
            ready,
            { jsonrpc: '2.0', id: 'available', method: 'tools/list' },
            { jsonrpc: '2.0', id: 2, method: 'ping' },
        );
        expect(replies).toHaveLength(4);
        expect(replies[0]).toMatchObject({ id: 'early', error: { code: -32600 } });
        expect(replies[1]).toMatchObject({
            id: 0,
            result: {
                protocolVersion: '2025-11-25',
                capabilities: { tools: {} },
                serverInfo: { name: 'iex-ui' },
            },
        });
        expect(replies[2]).toMatchObject({
            id: 'available',
            result: {
                tools: expect.arrayContaining([
                    expect.objectContaining({
                        name: 'preview_install',
                        annotations: expect.objectContaining({ readOnlyHint: true }),
                        inputSchema: expect.objectContaining({ additionalProperties: false }),
                    }),
                ]),
            },
        });
        expect(replies[3]).toEqual({ jsonrpc: '2.0', id: 2, result: {} });
    });

    it.each([
        ['tools/list', 'tools'],
        ['resources/list', 'resources'],
        ['resources/templates/list', 'resourceTemplates'],
        ['prompts/list', 'prompts'],
    ])('rejects invalid cursors and accepts a fresh %s request', (method, field) => {
        const cursors = ['stale-token', '', null, false, 0];
        const replies = exchange(
            initialize,
            ready,
            ...cursors.map((cursor, index) => ({
                jsonrpc: '2.0',
                id: index + 1,
                method,
                params: { cursor },
            })),
            { jsonrpc: '2.0', id: 'retry', method, params: { _meta: { progressToken: 0 } } },
        );
        expect(replies).toHaveLength(cursors.length + 2);
        for (const index of cursors.keys()) {
            expect(replies[index + 1]).toMatchObject({ id: index + 1, error: { code: -32602 } });
        }
        expect(replies.at(-1)).toEqual({
            jsonrpc: '2.0',
            id: 'retry',
            result: { [field]: expect.any(Array) },
        });
    });

    it('resolves real Angular references and project-specific dependency previews without writing', () => {
        const names = readdirSync(project);
        const replies = exchange(
            initialize,
            ready,
            call(1, 'get_project_info'),
            call(2, 'list_components'),
            call(3, 'search_components', { query: 'uiButton' }),
            call(4, 'get_component', { name: '@iex-ui/button' }),
            call(5, 'get_examples', { name: 'button' }),
            call(6, 'get_dependencies', { name: 'date-picker' }),
            call(7, 'preview_install', { items: ['button'] }),
            call(8, 'check_updates'),
            call(9, 'list_blocks'),
        );
        expect(JSON.parse(content(replies[1]))).toMatchObject({ importPrefix: '@company/ui' });
        expect(content(replies[2])).toContain('combobox');
        expect(content(replies[3])).toContain('button');
        expect(content(replies[4])).toContain('@company/ui/components/button');
        expect(content(replies[4])).toContain('UiButtonComponent');
        expect(content(replies[4])).toContain(buttonSource);
        expect(content(replies[5])).toContain('button uiButton');
        expect(content(replies[5])).toContain(
            '](https://github.com/iexexchanger/ui/blob/2.x/apps/app/src/app/pages/button-examples.component.ts)',
        );
        expect(content(replies[6])).not.toMatch(/chrono-node|@lucide\/icons/);
        expect(content(replies[6])).toContain('date-picker');
        expect(content(replies[7])).toContain(
            'create src/ui/components/button/button.component.ts',
        );
        expect(replies[8]).toMatchObject({ result: { isError: true } });
        expect(content(replies[9])).toContain('settings-panel');
        expect(readdirSync(project)).toEqual(names);
        expect(readFileSync(join(project, 'package.json'), 'utf8')).toBe(
            '{"name":"assistant-fixture","private":true}',
        );
    });

    it('rejects unknown tools, invalid arguments and paths while keeping the stream usable', () => {
        const names = readdirSync(project);
        const replies = exchange(
            'bad JSON',
            initialize,
            ready,
            { jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: 99 } },
            call(1, 'add'),
            call(2, 'preview_install', { items: ['button'], force: true, dryRun: false }),
            call(3, 'get_examples', { name: '../../package.json' }),
            call(4, 'preview_install', { items: ['--force'] }),
            call(5, 'get_project_info', { cwd: '..' }),
            call(6, 'get_component', { name: 'unknown-item' }),
            call(7, 'preview_install', { items: [] }),
            { jsonrpc: '2.0', id: 8, method: 'other' },
            { jsonrpc: '2.0', id: 9, method: 'ping' },
        );
        expect(replies).toHaveLength(11);
        expect(replies[0]).toMatchObject({ id: null, error: { code: -32700 } });
        expect(replies[2]).toMatchObject({ id: 1, error: { code: -32602 } });
        for (const response of replies.slice(3, 9)) {
            expect(response).toMatchObject({ result: { isError: true } });
        }
        expect(replies[9]).toMatchObject({ id: 8, error: { code: -32601 } });
        expect(replies[10]).toMatchObject({ id: 9, result: {} });
        expect(readdirSync(project)).toEqual(names);
    });

    it('keeps a customized block, dependency, lockfile and merge bases intact during review', () => {
        run('add', '', ['button', '--save-base']);
        const components = join(project, 'src/ui/components');
        mkdirSync(join(components, 'blocks'), { recursive: true });
        writeFileSync(join(components, 'blocks/settings-panel.component.ts'), '// Custom panel');
        writeFileSync(join(components, 'button/button.component.ts'), '// Custom button');
        const before = snapshot();
        const replies = exchange(
            initialize,
            ready,
            call(1, 'get_block', { name: 'settings-panel' }),
            call(2, 'preview_blocks', { items: ['settings-panel'] }),
            call(3, 'preview_install', { items: ['button', 'select'] }),
            call(4, 'check_updates'),
        );
        expect(content(replies[1])).toContain('iex-settings-panel');
        expect(content(replies[2])).toContain(
            'conflict src/ui/components/blocks/settings-panel.component.ts',
        );
        expect(content(replies[3])).toContain(
            'preserve-local src/ui/components/button/button.component.ts',
        );
        expect(content(replies[4])).toContain('src/ui/components/button/button.component.ts');
        expect(snapshot()).toEqual(before);
    });

    it('lists bundled Markdown, resolves project aliases and offers read-only prompts', () => {
        const before = snapshot();
        const uri = 'iex-ui://components/button';
        const skill = 'iex-ui://guides/skill';
        const replies = exchange(
            initialize,
            ready,
            { jsonrpc: '2.0', id: 1, method: 'resources/list' },
            { jsonrpc: '2.0', id: 2, method: 'resources/read', params: { uri } },
            { jsonrpc: '2.0', id: 3, method: 'resources/read', params: { uri: skill } },
            { jsonrpc: '2.0', id: 4, method: 'prompts/list' },
            {
                jsonrpc: '2.0',
                id: 5,
                method: 'prompts/get',
                params: { name: 'plan_component', arguments: { component: 'button' } },
            },
            { jsonrpc: '2.0', id: 6, method: 'prompts/get', params: { name: 'review_updates' } },
            { jsonrpc: '2.0', id: 7, method: 'resources/templates/list' },
        );
        expect(replies[0]).toMatchObject({
            result: { capabilities: { tools: {}, resources: {}, prompts: {} } },
        });
        expect(replies[1]).toMatchObject({
            result: {
                resources: expect.arrayContaining([
                    expect.objectContaining({ uri, mimeType: 'text/markdown' }),
                    expect.objectContaining({ uri: skill }),
                ]),
            },
        });
        expect(replies[2]).toMatchObject({
            result: {
                contents: [{ uri, text: expect.stringContaining('@company/ui/components/button') }],
            },
        });
        expect(replies[2]).toMatchObject({
            result: {
                contents: [{ uri, text: expect.stringContaining(buttonSource) }],
            },
        });
        expect(replies[3]).toMatchObject({
            result: { contents: [{ uri: skill, text: run('skill') }] },
        });
        expect(replies[4]).toMatchObject({
            result: { prompts: [{ name: 'plan_component' }, { name: 'review_updates' }] },
        });
        for (const [reply, fragment] of [
            [replies[5], 'button'],
            [replies[6], 'check_updates'],
        ] as const) {
            expect(reply).toMatchObject({
                result: {
                    messages: [
                        {
                            role: 'user',
                            content: { type: 'text', text: expect.stringContaining(fragment) },
                        },
                    ],
                },
            });
        }
        expect(replies[7]).toMatchObject({ result: { resourceTemplates: [] } });
        expect(snapshot()).toEqual(before);
    });

    it('rejects unlisted resources and prompt arguments without ending the session', () => {
        const replies = exchange(
            initialize,
            ready,
            ...[
                'file:///unknown',
                'iex-ui://components/utils',
                'iex-ui://components/button?extra',
            ].map((uri, id) => ({ jsonrpc: '2.0', id, method: 'resources/read', params: { uri } })),
            ...[
                { name: 'plan_component' },
                { name: 'plan_component', arguments: { component: 'missing-item' } },
                { name: 'review_updates', arguments: { project: 'other' } },
                { name: 'missing' },
            ].map((params, id) => ({ jsonrpc: '2.0', id, method: 'prompts/get', params })),
            { jsonrpc: '2.0', id: 8, method: 'ping' },
        );
        expect(replies).toHaveLength(9);
        for (const reply of replies.slice(1, 4))
            expect(reply).toMatchObject({ error: { code: -32002 } });
        for (const reply of replies.slice(4, 8))
            expect(reply).toMatchObject({ error: { code: -32602 } });
        expect(replies[8]).toMatchObject({ result: {} });
    });

    it('prints an optional consumer skill without installing agent configuration', () => {
        const before = snapshot();
        const guide = join(source, '../../../skills/iex-ui/SKILL.md');
        const skill = run('skill');
        expect(skill).toBe(readFileSync(guide, 'utf8'));
        expect(skill).toMatch(/^---\nname: iex-ui\ndescription: .+\n---\n/);
        expect(skill).toContain('iex-ui info --json');
        expect(skill).toContain('--save-base');
        expect(snapshot()).toEqual(before);
    });
});

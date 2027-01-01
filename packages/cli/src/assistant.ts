import { createInterface } from 'node:readline';
import {
    assistantPrompt,
    assistantPrompts,
    assistantResources,
    readAssistantResource,
} from './assistant-guides.js';
import { callAssistantTool, listAssistantTools } from './assistant-tools.js';
import type { CliContext, CommandOptions } from './commands.js';
import type { JsonObject } from './json.js';
import { loadRegistry } from './registry.js';

type RequestId = number | string;
const protocol = '2025-11-25';
const supported = [protocol, '2025-06-18', '2025-03-26', '2024-11-05'];
const listMethods = new Set([
    'tools/list',
    'resources/list',
    'resources/templates/list',
    'prompts/list',
]);

/**
 * Only object-valued parameters can describe an MCP method. Keep arrays and null out of
 * request dispatch, including JSON-RPC batch requests on this single-message transport.
 */
function isObject(value: unknown): value is JsonObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Keep correlation IDs intact, including zero and the empty string. Null indicates a frame
 * whose request ID could not be recovered.
 */
function failure(id: RequestId | null, code: number, message: string): object {
    return { jsonrpc: '2.0', id, error: { code, message } };
}

/**
 * Create one handshake and catalog index for this session. Tools and resources read current
 * project settings without letting clients choose another directory. Each list fits in one
 * response, so the server never issues a cursor that a client could use for a second page.
 * @returns A synchronous handler returning no response for notifications.
 */
function session(
    context: CliContext,
    project: string | undefined,
): (frame: string) => object | undefined {
    const loaded = loadRegistry(context.rootDir);
    const version = loaded.registry.version;
    let phase: 'new' | 'negotiated' | 'ready' = 'new';

    /**
     * Decode a single request before selecting any operation. Malformed input affects this
     * frame only. A client can retry a list request without its rejected cursor on the same
     * connection. Unknown notifications and responses never generate protocol traffic.
     */
    return function dispatch(frame: string): object | undefined {
        let request: unknown;
        try {
            request = JSON.parse(frame);
        } catch {
            return failure(null, -32700, 'Parse error');
        }
        if (!isObject(request) || request['jsonrpc'] !== '2.0') {
            return failure(null, -32600, 'Invalid request');
        }
        const { id, method, params = {} } = request;
        if (typeof method !== 'string') {
            if ('result' in request || 'error' in request) return;
            return failure(null, -32600, 'Invalid request');
        }
        if (id === undefined) {
            if (method === 'notifications/initialized' && phase === 'negotiated') phase = 'ready';
            return;
        }
        if (typeof id !== 'string' && (typeof id !== 'number' || !Number.isSafeInteger(id))) {
            return failure(null, -32600, 'Invalid request ID');
        }
        if (!isObject(params)) return failure(id, -32602, 'Invalid parameters');
        if (method === 'ping') return { jsonrpc: '2.0', id, result: {} };
        if (method === 'initialize') {
            if (phase !== 'new') return failure(id, -32600, 'Already initialized');
            const { protocolVersion, clientInfo, capabilities } = params;
            if (
                typeof protocolVersion !== 'string' ||
                !isObject(clientInfo) ||
                typeof clientInfo['name'] !== 'string' ||
                typeof clientInfo['version'] !== 'string' ||
                !isObject(capabilities)
            ) {
                return failure(id, -32602, 'Invalid initialization parameters');
            }
            phase = 'negotiated';
            return {
                jsonrpc: '2.0',
                id,
                result: {
                    protocolVersion: supported.includes(protocolVersion)
                        ? protocolVersion
                        : protocol,
                    capabilities: { tools: {}, resources: {}, prompts: {} },
                    serverInfo: { name: 'iex-ui', version },
                },
            };
        }
        if (phase !== 'ready') return failure(id, -32600, 'Complete MCP initialization first');
        if (params['cursor'] !== undefined && listMethods.has(method)) {
            return failure(id, -32602, 'Invalid cursor. Retry without a cursor.');
        }
        if (method === 'resources/list') {
            return { jsonrpc: '2.0', id, result: { resources: assistantResources(loaded) } };
        }
        if (method === 'resources/templates/list') {
            return { jsonrpc: '2.0', id, result: { resourceTemplates: [] } };
        }
        if (method === 'resources/read') {
            const uri = params['uri'];
            if (typeof uri !== 'string') return failure(id, -32602, 'Missing resource URI');
            try {
                const result = readAssistantResource(loaded, uri, context.cwd);
                return result
                    ? { jsonrpc: '2.0', id, result }
                    : failure(id, -32002, 'Resource not found');
            } catch {
                return failure(
                    id,
                    -32603,
                    'Cannot read this reference. Check the catalog and project configuration.',
                );
            }
        }
        if (method === 'prompts/list') {
            return { jsonrpc: '2.0', id, result: { prompts: assistantPrompts } };
        }
        if (method === 'prompts/get') {
            const { name, arguments: args = {} } = params;
            const result =
                typeof name === 'string' && isObject(args)
                    ? assistantPrompt(loaded, name, args)
                    : undefined;
            return result
                ? { jsonrpc: '2.0', id, result }
                : failure(id, -32602, 'Unknown prompt or invalid arguments');
        }
        if (method === 'tools/list') {
            return { jsonrpc: '2.0', id, result: { tools: listAssistantTools() } };
        }
        if (method !== 'tools/call') return failure(id, -32601, 'Method not found');
        const { name, arguments: input = {} } = params;
        if (typeof name !== 'string') return failure(id, -32602, 'Missing tool name');
        const result = callAssistantTool(context, project, name, input);
        if (!result) return failure(id, -32602, 'Unknown tool');
        return { jsonrpc: '2.0', id, result };
    };
}

/**
 * Serve newline-delimited MCP messages on standard input until the host closes its pipe.
 * Only JSON-RPC responses go to stdout. CLI diagnostics stay on stderr.
 * @param context Project and catalog paths fixed by the calling CLI.
 * @param values Extra positional arguments are rejected before opening the transport.
 * @param options Only the optional Angular project is forwarded to read-only tools.
 * @returns Zero when the host ends the session.
 */
export async function runAssistantServer(
    context: CliContext,
    values: readonly string[],
    options: CommandOptions,
): Promise<number> {
    if (values.length || options.force || options.dryRun || options.json) {
        throw new Error('Usage: iex-ui mcp [--cwd <path>] [--project <name>]');
    }
    const dispatch = session(context, options.project);
    const lines = createInterface({ input: process.stdin, terminal: false, crlfDelay: Infinity });
    try {
        for await (const line of lines) {
            const response = dispatch(line);
            if (response !== undefined) context.stdout(JSON.stringify(response));
        }
    } finally {
        lines.close();
    }
    return 0;
}

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type * as TypeScript from 'typescript';
import type { AtomicWrite } from './fs.js';

const require = createRequire(import.meta.url);

/**
 * An insertion uses offsets in the original JSONC text. Applying them from right to left
 * preserves comments, line endings and the positions of all remaining edits.
 */
interface Insertion {
    readonly offset: number;
    readonly text: string;
}

/**
 * Refuse duplicate keys instead of guessing which occurrence controls the build.
 */
function property(
    ts: typeof TypeScript,
    object: TypeScript.ObjectLiteralExpression,
    key: string,
): TypeScript.Expression | undefined {
    let result: TypeScript.Expression | undefined;
    for (const member of object.properties) {
        if (!ts.isPropertyAssignment(member) || !ts.isStringLiteral(member.name)) continue;
        if (member.name.text !== key) continue;
        if (result) throw new Error(`Duplicate TypeScript configuration property "${key}".`);
        result = member.initializer;
    }
    return result;
}

/**
 * Insert only new members. Leave original entries and their leading comments together.
 */
function addMembers(
    source: TypeScript.JsonSourceFile,
    object: TypeScript.ObjectLiteralExpression,
    entries: Record<string, unknown>,
): Insertion {
    const offset = object.getStart(source) + 1;
    const line = source.text.slice(source.text.lastIndexOf('\n', offset) + 1, offset);
    const indent = line.match(/^[ \t]*/u)?.[0] ?? '';
    const newline = source.text.includes('\r\n') ? '\r\n' : '\n';
    const members = JSON.stringify(entries, null, 2)
        .slice(1, -2)
        .replaceAll('\n', newline + indent);
    const ending = object.properties.length ? ',' : newline + indent;
    return { offset, text: members + ending };
}

/**
 * Add missing paths and optionally one ambient type without reserializing the user's tsconfig.
 * A new paths object must contain all inherited aliases, whereas an existing one needs only
 * the missing keys. An explicit types array can likewise be extended in place.
 *
 * @param path Selected build configuration already checked by TypeScript.
 * @param paths Effective paths rebased to this configuration, including new aliases.
 * @param additions Only the aliases missing from the effective paths map.
 * @param types Inherited or local ambient types followed by the missing localization type.
 */
export function extendCompilerOptions(
    path: string,
    paths: Record<string, string[]>,
    additions: Record<string, string[]>,
    types?: readonly string[],
): AtomicWrite {
    const ts: typeof TypeScript = require('typescript');
    const source = ts.parseJsonText(path, readFileSync(path, 'utf8'));
    const root = source.statements[0]?.expression;
    if (!root || !ts.isObjectLiteralExpression(root))
        throw new Error('Expected an object in ' + path);
    const compiler = property(ts, root, 'compilerOptions');
    if (compiler && !ts.isObjectLiteralExpression(compiler)) {
        throw new Error('Expected compilerOptions to be an object in ' + path);
    }
    const inserts: Insertion[] = [];
    const settings: Record<string, unknown> = {};
    if (Object.keys(additions).length) {
        const local = compiler && property(ts, compiler, 'paths');
        if (local) {
            if (!ts.isObjectLiteralExpression(local)) {
                throw new Error('Expected compilerOptions.paths to be an object in ' + path);
            }
            inserts.push(addMembers(source, local, additions));
        } else {
            settings['paths'] = paths;
        }
    }
    if (types) {
        const local = compiler && property(ts, compiler, 'types');
        if (local) {
            if (!ts.isArrayLiteralExpression(local)) {
                throw new Error('Expected compilerOptions.types to be an array in ' + path);
            }
            const last = local.elements.at(-1);
            inserts.push({
                offset: last?.end ?? local.getStart(source) + 1,
                text: (last ? ', ' : '') + JSON.stringify(types.at(-1)),
            });
        } else {
            settings['types'] = types;
        }
    }
    if (Object.keys(settings).length) {
        inserts.push(
            compiler
                ? addMembers(source, compiler, settings)
                : addMembers(source, root, { compilerOptions: settings }),
        );
    }
    let contents = source.text;
    for (const { offset, text } of inserts.sort((a, b) => b.offset - a.offset)) {
        contents = contents.slice(0, offset) + text + contents.slice(offset);
    }
    return { targetPath: path, contents };
}

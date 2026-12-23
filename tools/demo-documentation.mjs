// @ts-check
import {
    TmplAstElement,
    TmplAstDeferredBlock,
    TmplAstTemplate,
    TmplAstIfBlock,
    TmplAstForLoopBlock,
    TmplAstSwitchBlock,
    parseTemplate,
} from '@angular/compiler';
import ts from 'typescript';

/**
 * Normalizes separators for TypeScript module names and documentation links.
 * @param {string} path Absolute or relative file or directory path.
 * @returns {string} Path with forward slashes and original casing.
 */
function documentationPath(path) {
    return path.replaceAll('\\', '/');
}

/**
 * Visit public entry points before examples and other roots. The first import determines a
 * module's position in getSourceFiles(). Preserve syntax tree order within each family.
 * @param {string} root Project root containing the components.
 * @param {readonly string[]} fileNames Sources from the library configuration.
 * @param {ts.CompilerOptions} options Module and type resolution settings.
 * @returns {ts.Program} Program for inspecting classes and signal bindings.
 * @throws {Error} On syntax errors, before updating reference assets.
 */
export function createDocumentationProgram(root, fileNames, options) {
    const prefix = `${documentationPath(root)}/packages/ui/components/`;
    const entries = [];
    const remaining = [];
    for (const path of fileNames) {
        const file = documentationPath(path);
        if (file.startsWith(prefix) && /^[^/]+\/index\.ts$/.test(file.slice(prefix.length))) {
            entries.push(file);
        } else {
            remaining.push(file);
        }
    }
    const program = ts.createProgram([...entries.sort(), ...remaining], options);
    const diagnostics = program.getSyntacticDiagnostics();
    if (diagnostics.length > 0) {
        throw new Error(
            ts.formatDiagnosticsWithColorAndContext(diagnostics, {
                getCurrentDirectory: () => root,
                getCanonicalFileName: (name) => name,
                getNewLine: () => '\n',
            }),
        );
    }
    return program;
}

/**
 * Selects one family's files, including nested components.
 * @param {readonly ts.SourceFile[]} files Program sources excluding declarations.
 * @param {string} directory Absolute family directory.
 * @returns {ts.SourceFile[]} Modules in TypeScript traversal order.
 */
export function familySourceFiles(files, directory) {
    const prefix = `${documentationPath(directory)}/`;
    return files.filter((file) => file.fileName.startsWith(prefix));
}

/**
 * @typedef {{template: string, source: string, fileName: string}} ExampleTemplate
 * @typedef {{route: string, source: string, template: string}} ExampleCard
 */

/**
 * Extracts live example cards and resolves dedicated example components. Each card stays linked to
 * its own event handlers.
 * @param {ReadonlyMap<string, ExampleTemplate>} templates Templates indexed by Angular selector.
 * @returns {ExampleCard[]} Cards in page and markup order.
 */
export function readExampleCards(templates) {
    /** @type {ExampleCard[]} */
    const examples = [];

    /**
     * Checks markup before traversing it so template errors cannot produce an empty reference.
     * @param {ExampleTemplate} owner Component that owns the template.
     * @param {string} template Card or full template to parse.
     * @returns {import('@angular/compiler').TmplAstNode[]} Nodes from Angular's template syntax
     *   tree.
     */
    function nodes(owner, template) {
        const parsed = parseTemplate(template, owner.source);
        if (parsed.errors?.length) {
            throw new Error(parsed.errors.map((error) => error.toString()).join('\n'));
        }
        return parsed.nodes;
    }

    /**
     * Rejects recursive component references during generation.
     * @param {ReadonlySet<string>} stack Selectors in the current traversal branch.
     * @param {string} selector Next component in the composition.
     * @returns {Set<string>} Independent branch for the nested component.
     */
    function descend(stack, selector) {
        if (stack.has(selector))
            throw new Error(`Circular example composition involving ${selector}`);
        return new Set([...stack, selector]);
    }

    /**
     * Unwrap only a proxy with no parameters or projected content. View Code can then show the
     * inner example's handlers while examples with local bindings keep their original owner.
     * @param {string} template Card body.
     * @param {ExampleTemplate} owner Current state owner.
     * @param {ReadonlySet<string>} stack Proxy resolution path.
     * @returns {{template: string, source: string}} Markup and matching source file.
     */
    function resolveBody(template, owner, stack) {
        const parsed = nodes(owner, template);
        const proxy = parsed.length === 1 ? parsed[0] : undefined;
        const nested = proxy instanceof TmplAstElement ? templates.get(proxy.name) : undefined;
        if (
            !(proxy instanceof TmplAstElement) ||
            !nested ||
            proxy.children.length ||
            proxy.attributes.length ||
            proxy.inputs.length ||
            proxy.outputs.length
        ) {
            return { template, source: owner.source };
        }
        return resolveBody(nested.template, nested, descend(stack, proxy.name));
    }

    /**
     * Follow rendered sections through family entry points and control flow. Scanning every
     * template independently would duplicate descriptions and reorder the catalog.
     * @param {readonly import('@angular/compiler').TmplAstNode[]} children Current template nodes.
     * @param {ExampleTemplate} owner Owner of the source offsets and local state.
     * @param {string} route Original section route.
     * @param {ReadonlySet<string>} stack Current component traversal branch.
     */
    function visit(children, owner, route, stack) {
        for (const node of children) {
            if (node instanceof TmplAstElement) {
                if (node.name === 'iex-example-slot') {
                    const name = node.attributes.find(
                        (attribute) => attribute.name === 'name',
                    )?.value;
                    const selector = `iex-${name}-detailed-examples`;
                    const nested = templates.get(selector);
                    if (!nested) throw new Error(`No example found for ${selector}`);
                    visit(nodes(nested, nested.template), nested, route, descend(stack, selector));
                    continue;
                }
                if (node.name === 'iex-example-card') {
                    if (!node.endSourceSpan)
                        throw new Error(`Empty example card in ${owner.source}`);
                    const card = owner.template.slice(
                        node.sourceSpan.start.offset,
                        node.sourceSpan.end.offset,
                    );
                    const body = owner.template
                        .slice(node.startSourceSpan.end.offset, node.endSourceSpan.start.offset)
                        .trim();
                    const resolved = resolveBody(body, owner, stack);
                    examples.push({
                        route,
                        source: documentationPath(resolved.source),
                        template: card.replace(body, resolved.template),
                    });
                    continue;
                }
                const nested = templates.get(node.name);
                if (nested) {
                    visit(nodes(nested, nested.template), nested, route, descend(stack, node.name));
                } else {
                    visit(node.children, owner, route, stack);
                }
            } else if (node instanceof TmplAstTemplate || node instanceof TmplAstDeferredBlock) {
                visit(node.children, owner, route, stack);
            } else if (node instanceof TmplAstIfBlock) {
                for (const branch of node.branches) visit(branch.children, owner, route, stack);
            } else if (node instanceof TmplAstForLoopBlock) {
                visit(node.children, owner, route, stack);
                if (node.empty) visit(node.empty.children, owner, route, stack);
            } else if (node instanceof TmplAstSwitchBlock) {
                for (const branch of node.groups) visit(branch.children, owner, route, stack);
            }
        }
    }

    for (const [selector, page] of templates) {
        if (!page.fileName.endsWith('-page.component.ts')) continue;
        visit(
            nodes(page, page.template),
            page,
            documentationPath(page.fileName).replace('-page.component.ts', ''),
            new Set([selector]),
        );
    }
    return examples;
}

/**
 * Pair each template with its own TypeScript in View Code. Use the detailed example when a family
 * has no dedicated preview. Otherwise show the actual preview imports and state.
 * @param {{ name: string, preview: string | null, exampleSource: string }} doc
 * @returns {string}
 */
export function previewCodeSource(doc) {
    return doc.preview === null
        ? doc.exampleSource
        : `apps/app/src/app/demo/previews/${doc.name}-preview.component.ts`;
}

/**
 * Extract code from live lazy previews with the Angular parser so nested blocks and interpolation
 * survive without running the template. Require one outer layout wrapper and omit it from the
 * snippet. Keep names with sources so renaming or duplicate registration cannot attach another
 * family's example.
 * @param {Iterable<readonly [string, string]>} templates Family names and their templates.
 * @returns {Map<string, string>}
 */
export function readPreviewTemplates(templates) {
    const previews = new Map();
    for (const [name, template] of templates) {
        if (previews.has(name)) {
            throw new Error(`Duplicate preview: ${name}`);
        }
        const parsed = parseTemplate(template, `${name}-preview.component.html`);
        if (parsed.errors?.length) {
            throw new Error(parsed.errors.map((error) => error.toString()).join('\n'));
        }
        const root = parsed.nodes[0];
        if (parsed.nodes.length !== 1 || !(root instanceof TmplAstElement) || root.name !== 'div') {
            throw new Error(`Preview ${name} must have a single root div.`);
        }
        const first = root.children[0];
        const last = root.children.at(-1);
        if (!first || !last) {
            throw new Error(`Empty preview: ${name}`);
        }
        const source = template.slice(first.sourceSpan.start.offset, last.sourceSpan.end.offset);
        const lines = source.split('\n');
        const indentation = Math.min(
            ...lines
                .slice(1)
                .filter((line) => line.trim())
                .map((line) => line.match(/^\s*/)?.[0].length ?? 0),
        );
        const code = [
            lines[0],
            ...lines
                .slice(1)
                .map((line) => line.slice(Number.isFinite(indentation) ? indentation : 0)),
        ]
            .join('\n')
            .trim();
        previews.set(name, code);
    }
    return previews;
}

/**
 * Read explicit literals, including the built-in fallback after an optional scoped default.
 * Never evaluate provider expressions. Show See source for other computed values.
 * @param {ts.CallExpression} call Input, model, or output initializer.
 * @param {'input' | 'model' | 'output'} kind Public binding kind.
 * @param {Readonly<Record<string, string>>} translations English translation dictionary.
 * @returns {string}
 */
export function readDefaultValue(call, kind, translations) {
    if (kind === 'output') {
        return '—';
    }
    if (
        ts.isPropertyAccessExpression(call.expression) &&
        call.expression.name.text === 'required'
    ) {
        return 'Required';
    }
    const initial = call.arguments[0];
    if (!initial) {
        return 'undefined';
    }
    const value =
        ts.isBinaryExpression(initial) &&
        initial.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken &&
        ts.isPropertyAccessChain(initial.left)
            ? initial.right
            : initial;
    if (
        ts.isTaggedTemplateExpression(value) &&
        ts.isIdentifier(value.tag) &&
        value.tag.text === '$localize'
    ) {
        const id = value.template.getText().match(/@@([^:]+):/)?.[1];
        if (!id || translations[id] === undefined) {
            throw new Error(`Missing English API value for ${id ?? value.getText()}`);
        }
        return translations[id];
    }
    if (ts.isStringLiteralLike(value)) {
        return JSON.stringify(value.text);
    }
    if (
        ts.isNumericLiteral(value) ||
        (ts.isPrefixUnaryExpression(value) && ts.isNumericLiteral(value.operand))
    ) {
        return value.getText();
    }
    if (
        [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(
            value.kind,
        ) ||
        (ts.isIdentifier(value) && value.text === 'undefined')
    ) {
        return value.getText();
    }
    return 'See source';
}

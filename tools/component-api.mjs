// @ts-check
import ts from 'typescript';

/**
 * Identifies internal implementation classes that should stay out of the public reference.
 * @param {ts.ClassDeclaration} declaration Angular class in the component family.
 * @returns Whether to exclude this class from the public reference.
 */
export function isInternalComponent(declaration) {
    return ts.getJSDocTags(declaration).some((tag) => tag.tagName.text === 'internal');
}

/**
 * Collects public Angular property declarations by name. An override replaces the corresponding
 * base field.
 * @param {ts.ClassDeclaration} declaration Component being documented.
 * @param {ts.TypeChecker} checker Type checker that resolves imported base classes.
 * @returns {readonly ts.PropertyDeclaration[]} Public API field declarations.
 */
export function componentProperties(declaration, checker) {
    return checker.getPropertiesOfType(checker.getTypeAtLocation(declaration)).flatMap((symbol) => {
        const member = symbol.valueDeclaration;
        return member && ts.isPropertyDeclaration(member) ? [member] : [];
    });
}

/**
 * Read only literal metadata without running library code during generation.
 * @param {ts.ObjectLiteralExpression} object Metadata object.
 * @param {string} name Field name.
 * @returns {ts.Expression | undefined}
 */
export function objectProperty(object, name) {
    for (const property of object.properties) {
        if (
            ts.isPropertyAssignment(property) &&
            (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) &&
            property.name.text === name
        ) {
            return property.initializer;
        }
    }

    return undefined;
}

const angularDecorators = new Set(['Component', 'Directive']);

/**
 * Resolves decorators through imports, including aliases and namespaces. Standalone snippets
 * without imports may use Component and Directive directly.
 * @param {ts.LeftHandSideExpression} expression Decorator function expression.
 * @param {ts.SourceFile} source Source file with local import names.
 * @returns {boolean} Whether this decorator declares an Angular component or directive.
 */
function isAngularDecorator(expression, source) {
    const receiver = ts.isPropertyAccessExpression(expression) ? expression.expression : expression;
    if (!ts.isIdentifier(receiver)) return false;
    const name = receiver.text;
    for (const statement of source.statements) {
        if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) {
            continue;
        }
        const clause = statement.importClause;
        if (clause?.name?.text === name) return false;
        const bindings = clause?.namedBindings;
        if (!bindings) continue;
        const fromAngular = statement.moduleSpecifier.text === '@angular/core';
        if (ts.isNamespaceImport(bindings)) {
            if (bindings.name.text === name) {
                return (
                    fromAngular &&
                    ts.isPropertyAccessExpression(expression) &&
                    angularDecorators.has(expression.name.text)
                );
            }
        } else {
            const binding = bindings.elements.find((entry) => entry.name.text === name);
            if (binding) {
                return (
                    fromAngular &&
                    ts.isIdentifier(expression) &&
                    angularDecorators.has((binding.propertyName ?? binding.name).text)
                );
            }
        }
    }
    return ts.isIdentifier(expression) && angularDecorators.has(name);
}

/**
 * Extract decorators from the syntax tree so selectors in comments or examples cannot change the
 * public component structure.
 * @param {ts.ClassDeclaration} declaration Angular class.
 * @returns {ts.ObjectLiteralExpression | undefined}
 */
export function angularMetadata(declaration) {
    for (const decorator of ts.getDecorators(declaration) ?? []) {
        const call = decorator.expression;
        if (
            !ts.isCallExpression(call) ||
            !isAngularDecorator(call.expression, declaration.getSourceFile())
        ) {
            continue;
        }
        let argument = call.arguments[0];
        // Angular accepts parentheses and type assertions around a metadata literal.
        while (
            argument &&
            (ts.isParenthesizedExpression(argument) || ts.isAsExpression(argument))
        ) {
            argument = argument.expression;
        }
        if (argument && ts.isObjectLiteralExpression(argument)) {
            return argument;
        }
    }

    return undefined;
}

/**
 * Reads styling and template contracts only from symbols the family entry point actually exports.
 * Literal data-slot host names are public. Internal markup and CSS implementation details require
 * an explicit uiPart or uiTokens annotation before they are listed for consumers.
 * @param {ts.SourceFile} entry Family index module.
 * @param {ts.TypeChecker} checker Program shared by the reference generator.
 * @returns {{parts:string[], variables:string[], contexts:string[], variants:Record<string,string[]>}}
 *   Stable data-slot names, supported custom properties, public template contexts and choices.
 */
export function componentContract(entry, checker) {
    const module = checker.getSymbolAtLocation(entry);
    if (!module) throw new Error('Missing family module: ' + entry.fileName);
    const parts = new Set();
    const variables = new Set();
    const contexts = new Set();
    /** @type {Record<string, string[]>} */
    const variants = {};
    for (const binding of checker.getExportsOfModule(module)) {
        const target =
            binding.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(binding) : binding;
        for (const node of target.declarations ?? []) {
            if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) {
                if (binding.name.endsWith('Context')) contexts.add(binding.name);
                continue;
            }
            if (!ts.isClassDeclaration(node) || isInternalComponent(node)) continue;
            const metadata = angularMetadata(node);
            if (!metadata) continue;
            const host = objectProperty(metadata, 'host');
            if (host && ts.isObjectLiteralExpression(host)) {
                const slot = objectProperty(host, 'data-slot');
                if (slot && ts.isStringLiteralLike(slot)) parts.add(slot.text);
            }
            for (const tag of ts.getJSDocTags(node)) {
                if (typeof tag.comment !== 'string') continue;
                if (tag.tagName.text === 'uiPart') {
                    for (const name of tag.comment.trim().split(/\s+/)) {
                        if (!/^[a-z][a-z0-9-]*$/.test(name))
                            throw new Error('Invalid UI part: ' + name);
                        parts.add(name);
                    }
                }
                if (tag.tagName.text === 'uiTokens') {
                    for (const name of tag.comment.trim().split(/\s+/)) {
                        if (!/^--[a-z][a-z0-9-]*$/.test(name))
                            throw new Error('Invalid UI token: ' + name);
                        variables.add(name);
                    }
                }
            }
            for (const member of componentProperties(node, checker)) {
                if (!ts.isIdentifier(member.name)) continue;
                const name = member.name.text;
                if (!['size', 'uiSize', 'variant', 'density', 'align', 'side'].includes(name))
                    continue;
                const input = checker.getTypeAtLocation(member);
                if (!input.getSymbol()?.name.startsWith('InputSignal')) continue;
                const value = checker.getTypeArguments(/** @type {ts.TypeReference} */ (input))[0];
                if (!value?.isUnion()) continue;
                const choices = value.types.flatMap((type) =>
                    type.isStringLiteral() ? [type.value] : [],
                );
                if (choices.length) variants[binding.name + '.' + name] = choices.sort();
            }
        }
    }
    return {
        parts: [...parts].sort(),
        variables: [...variables].sort(),
        contexts: [...contexts].sort(),
        variants,
    };
}

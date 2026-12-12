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
        while (argument && (ts.isParenthesizedExpression(argument) || ts.isAsExpression(argument))) {
            argument = argument.expression;
        }
        if (argument && ts.isObjectLiteralExpression(argument)) {
            return argument;
        }
    }

    return undefined;
}

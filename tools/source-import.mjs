// @ts-check
import ts from 'typescript';

/**
 * Reads static module references without executing source code. Registry and SDK isolation checks
 * share the same rules for imports, re-exports, type imports, dynamic imports, and require.
 * @param {ts.Node} node Source syntax node.
 * @returns {string | undefined} Module specifier for a string literal.
 */
export function moduleSpecifier(node) {
    /** @type {ts.Node | undefined} */
    let literal;
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        literal = node.moduleSpecifier;
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
        literal = node.argument.literal;
    } else if (ts.isExternalModuleReference(node)) {
        literal = node.expression;
    } else if (
        ts.isCallExpression(node) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
            (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
    ) {
        literal = node.arguments[0];
    }
    return literal && ts.isStringLiteralLike(literal) ? literal.text : undefined;
}

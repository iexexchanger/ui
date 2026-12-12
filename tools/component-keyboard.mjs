// @ts-check
import ts from 'typescript';

const KNOWN_KEYS = new Set([
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'Home',
    'End',
    'Enter',
    'Escape',
    'ContextMenu',
    'Tab',
    'PageUp',
    'PageDown',
    'Backspace',
    'Delete',
    ' ',
]);

const COMPARISON_OPERATORS = new Set([
    ts.SyntaxKind.EqualsEqualsToken,
    ts.SyntaxKind.EqualsEqualsEqualsToken,
    ts.SyntaxKind.ExclamationEqualsToken,
    ts.SyntaxKind.ExclamationEqualsEqualsToken,
]);

/**
 * Recognizes key reads in handler conditions and switch statements.
 * @param {ts.Node} node Possible event.key access or local key reference.
 * @returns Whether the expression identifies a key.
 */
function readsKeyboardKey(node) {
    return (
        (ts.isPropertyAccessExpression(node) && node.name.text === 'key') ||
        (ts.isIdentifier(node) && node.text === 'key')
    );
}

/**
 * Recognizes Shift+F10 only when both checks refer to the same event. An isolated F10 string
 * proves neither the combination nor an unmodified press.
 * @param {ts.Expression} comparison Comparison with the F10 string.
 * @param {ts.Expression} modifier Other operand of the logical AND.
 * @returns Whether both the key and Shift are checked together.
 */
function matchesShiftF10(comparison, modifier) {
    if (
        !ts.isBinaryExpression(comparison) ||
        comparison.operatorToken.kind !== ts.SyntaxKind.EqualsEqualsEqualsToken ||
        !ts.isPropertyAccessExpression(modifier) ||
        modifier.name.text !== 'shiftKey' ||
        !ts.isIdentifier(modifier.expression)
    ) {
        return false;
    }
    const { left, right } = comparison;
    const [literal, key] = ts.isStringLiteralLike(left) ? [left, right] : [right, left];
    return (
        ts.isStringLiteralLike(literal) &&
        literal.text === 'F10' &&
        ts.isPropertyAccessExpression(key) &&
        key.name.text === 'key' &&
        ts.isIdentifier(key.expression) &&
        key.expression.text === modifier.expression.text
    );
}

/**
 * Reads array entries used by includes to test event.key. Resolve a local constant to its
 * declaration in this file so identically named lists in other scopes stay separate.
 * @param {ts.CallExpression} call Method call in the component.
 * @param {ts.TypeChecker} checker Type checker for this program.
 * @returns {readonly ts.Expression[]} Candidates to match against known keys.
 */
function includedKeys(call, checker) {
    const method = call.expression;
    const [argument] = call.arguments;
    if (
        !ts.isPropertyAccessExpression(method) ||
        method.name.text !== 'includes' ||
        call.arguments.length !== 1 ||
        !argument ||
        !readsKeyboardKey(argument)
    ) {
        return [];
    }
    const receiver = method.expression;
    if (ts.isArrayLiteralExpression(receiver)) return receiver.elements;
    if (!ts.isIdentifier(receiver)) return [];
    const declaration = checker.getSymbolAtLocation(receiver)?.valueDeclaration;
    if (
        !declaration ||
        !ts.isVariableDeclaration(declaration) ||
        declaration.getSourceFile() !== call.getSourceFile() ||
        !(declaration.parent.flags & ts.NodeFlags.Const) ||
        !declaration.initializer ||
        !ts.isArrayLiteralExpression(declaration.initializer)
    ) {
        return [];
    }
    return declaration.initializer.elements;
}

/**
 * Collects keys from comparisons, lists, and switch cases. Ignore comments. The result describes
 * handlers and cannot establish full keyboard accessibility.
 * @param {readonly ts.SourceFile[]} files Component family sources.
 * @param {ts.TypeChecker} checker Type checker for imports and re-exports.
 * @param {ts.SourceFile | undefined} sharedActivation Shared trigger activation module.
 * @param {ts.SourceFile} [dropdownKeyboard] Menu keyboard module used by delegating families.
 * @returns {string[]} Keys handled by the family and shared functions it calls.
 */
export function readKeyboardKeys(files, checker, sharedActivation, dropdownKeyboard) {
    const keys = new Set();
    /** @type {Set<ts.FunctionDeclaration>} */
    const handlers = new Set();
    /**
     * Adds a recognized key under its documented name.
     * @param {ts.Node | undefined} node String literal to check.
     */
    const remember = (node) => {
        if (node && ts.isStringLiteralLike(node) && KNOWN_KEYS.has(node.text)) {
            keys.add(node.text === ' ' ? 'Space' : node.text);
        }
    };
    /**
     * Inspects family expressions and supported shared handlers. For menus, verify the module and
     * original function name after resolving imports.
     * @param {ts.Node} node Current source node.
     */
    const visit = (node) => {
        if (
            ts.isCaseClause(node) &&
            ts.isCaseBlock(node.parent) &&
            ts.isSwitchStatement(node.parent.parent) &&
            readsKeyboardKey(node.parent.parent.expression)
        ) {
            remember(node.expression);
        } else if (ts.isBinaryExpression(node)) {
            if (
                node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken &&
                (matchesShiftF10(node.left, node.right) || matchesShiftF10(node.right, node.left))
            ) {
                keys.add('Shift+F10');
            } else if (COMPARISON_OPERATORS.has(node.operatorToken.kind)) {
                if (readsKeyboardKey(node.left)) {
                    remember(node.right);
                } else if (readsKeyboardKey(node.right)) {
                    remember(node.left);
                }
            }
        } else if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
            includedKeys(node, checker).forEach(remember);
        } else if (
            (sharedActivation || dropdownKeyboard) &&
            ts.isCallExpression(node) &&
            ts.isIdentifier(node.expression)
        ) {
            const binding = checker.getSymbolAtLocation(node.expression);
            const symbol =
                binding && binding.flags & ts.SymbolFlags.Alias
                    ? checker.getAliasedSymbol(binding)
                    : binding;
            const handler = symbol?.valueDeclaration;
            if (
                handler &&
                ts.isFunctionDeclaration(handler) &&
                handler.body &&
                (handler.getSourceFile() === sharedActivation ||
                    (handler.getSourceFile() === dropdownKeyboard &&
                        handler.name?.text === 'handleDropdownMenuKeydown')) &&
                !handlers.has(handler)
            ) {
                handlers.add(handler);
                visit(handler.body);
            }
        }
        ts.forEachChild(node, visit);
    };
    files.forEach(visit);
    return [...keys].sort();
}

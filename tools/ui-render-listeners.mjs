import ts from 'typescript';

/**
 * Finds direct calls in an effect. A nested handler can run later and cannot establish listener
 * cleanup.
 * @param {ts.Block} body Effect or cleanup body.
 * @returns {ts.CallExpression[]} Standalone calls in execution order.
 */
function directCalls(body) {
    return body.statements
        .filter(ts.isExpressionStatement)
        .map((statement) => statement.expression)
        .filter(ts.isCallExpression);
}

/**
 * Checks whether the effect registers cleanup for the same controller whose signal the listener
 * receives.
 * @param {ts.CallExpression[]} calls Direct calls in the effect.
 * @param {string} cleanup Cleanup registration parameter.
 * @param {string} controller Local AbortController variable.
 * @returns {boolean} Whether cleanup aborts the controller.
 */
function registersAbort(calls, cleanup, controller) {
    return calls.some((call) => {
        const callback = call.arguments[0];
        if (
            call.expression.getText() !== cleanup ||
            !callback ||
            !ts.isArrowFunction(callback) ||
            !ts.isBlock(callback.body)
        ) {
            return false;
        }

        return directCalls(callback.body).some(
            (action) => action.expression.getText() === `${controller}.abort`,
        );
    });
}

/**
 * Reads the controller reference from addEventListener options. Properties following signal could
 * override it and require review.
 * @param {ts.Expression} value Options variable initializer.
 * @returns {string | null} Signal owner when it can be identified.
 */
function signalOwner(value) {
    if (!ts.isObjectLiteralExpression(value)) {
        return null;
    }

    const property = value.properties.at(-1);
    if (!property || !ts.isPropertyAssignment(property) || property.name.getText() !== 'signal') {
        return null;
    }

    const signal = property.initializer;
    if (!ts.isPropertyAccessExpression(signal) || signal.name.text !== 'signal') {
        return null;
    }

    return signal.expression.getText();
}

/**
 * Traces one controller from creation through every listener registration. Flag unknown ways of
 * supplying options for review.
 * @param {ts.ArrowFunction} effect Callback passed to afterRenderEffect.
 * @param {number} expected Total listener registrations in the file.
 * @returns {boolean} Whether one managed effect owns every registration.
 */
function managesAllListeners(effect, expected) {
    const cleanup = effect.parameters[0]?.name.getText();
    if (!cleanup || !ts.isBlock(effect.body)) {
        return false;
    }

    const calls = directCalls(effect.body);
    const listeners = calls.filter((call) =>
        call.expression.getText().endsWith('.addEventListener'),
    );
    if (listeners.length !== expected) {
        return false;
    }

    const controllers = new Set();
    for (const statement of effect.body.statements) {
        if (
            !ts.isVariableStatement(statement) ||
            !(statement.declarationList.flags & ts.NodeFlags.Const)
        ) {
            continue;
        }

        for (const declaration of statement.declarationList.declarations) {
            const { name, initializer } = declaration;
            if (!initializer || !ts.isIdentifier(name)) {
                continue;
            }

            if (
                ts.isNewExpression(initializer) &&
                /(?:^|\.)AbortController$/.test(initializer.expression.getText())
            ) {
                controllers.add(name.text);
                continue;
            }

            const controller = signalOwner(initializer);
            if (
                !controller ||
                !controllers.has(controller) ||
                !registersAbort(calls, cleanup, controller)
            ) {
                continue;
            }

            return listeners.every((listener) => listener.arguments[2]?.getText() === name.text);
        }
    }
    return false;
}

/**
 * Verifies AbortSignal cleanup in the correct effect. Parse TypeScript only for files the general
 * audit cannot resolve.
 * @param {string} source Source with no explicit listener removal detected.
 * @returns {boolean} Whether all listener cleanup is accounted for.
 */
export function hasManagedRenderListeners(source) {
    const expected = source.match(/addEventListener\(/g)?.length ?? 0;
    if (expected === 0 || !source.includes('afterRenderEffect')) {
        return false;
    }

    const file = ts.createSourceFile('effect.ts', source, ts.ScriptTarget.Latest, true);

    /**
     * Check each effect separately, including effects inside functions.
     * @param {ts.Node} node Current syntax node.
     * @returns {boolean} Whether one effect manages every listener.
     */
    function visit(node) {
        if (ts.isCallExpression(node) && node.expression.getText() === 'afterRenderEffect') {
            const effect = node.arguments[0];
            if (effect && ts.isArrowFunction(effect) && managesAllListeners(effect, expected)) {
                return true;
            }
        }

        return Boolean(ts.forEachChild(node, visit));
    }

    return visit(file);
}

import { dirname, resolve } from 'node:path';
import ts from 'typescript';

/**
 * Checks the public registry entry points with the consumer's optional property settings. Use the
 * TypeScript checker because transpileModule misses type incompatibilities.
 * @param exactOptionalPropertyTypes The consumer's setting, which the library must leave up to the
 *   application.
 * @returns Diagnostics for supported entry points and their actual dependencies.
 */
function integrationDiagnostics(exactOptionalPropertyTypes: boolean): readonly string[] {
    const configurationPath = ts.findConfigFile(process.cwd(), ts.sys.fileExists, 'tsconfig.json');
    if (configurationPath === undefined) {
        throw new Error('Project tsconfig not found for the type portability check.');
    }
    const projectRoot = dirname(configurationPath);
    const directory = resolve(projectRoot, 'packages/ui/integrations/ui-sdk');
    const files = ['index', 'typeahead', 'text', 'async-options', 'spatial', 'resize'];
    const configuration = ts.readConfigFile(configurationPath, ts.sys.readFile);
    if (configuration.error !== undefined) {
        throw new Error(ts.flattenDiagnosticMessageText(configuration.error.messageText, '\n'));
    }
    const parsed = ts.parseJsonConfigFileContent(configuration.config, ts.sys, projectRoot);
    if (parsed.errors.length > 0) {
        throw new Error(
            parsed.errors
                .map((error) => ts.flattenDiagnosticMessageText(error.messageText, '\n'))
                .join('\n'),
        );
    }
    const program = ts.createProgram({
        rootNames: files.map((name) => resolve(directory, `${name}.ts`)),
        options: {
            ...parsed.options,
            noEmit: true,
            exactOptionalPropertyTypes,
        },
    });
    return ts
        .getPreEmitDiagnostics(program)
        .filter((diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error)
        .map((diagnostic) => {
            const location =
                diagnostic.file !== undefined && diagnostic.start !== undefined
                    ? `${diagnostic.file.fileName}:${diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start).line + 1}`
                    : 'configuration';
            return `${location} TS${diagnostic.code}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')}`;
        });
}

describe('UI SDK public type portability', () => {
    it.each([false, true])(
        'compiles registry sources with exactOptionalPropertyTypes=%s without changing consumer settings',
        (exactOptionalPropertyTypes) => {
            expect(integrationDiagnostics(exactOptionalPropertyTypes)).toEqual([]);
        },
    );
});

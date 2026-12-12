import { readFileSync } from 'node:fs';
import {
    createCompilerHost,
    defaultGatherDiagnostics,
    exitCodeFromResult,
    formatDiagnostics,
    performCompilation,
    readConfiguration,
} from '@angular/compiler-cli';
import { compile, Exception as SassException } from 'sass';
import { DiagnosticCategory } from 'typescript';

/**
 * Prepares component resources for synchronous Angular AOT. Running ngc directly would embed raw
 * SCSS. Give Sass the source path so it can resolve relative imports.
 * @param {string} fileName Resource path resolved by Angular.
 * @param {import('typescript').Diagnostic[]} errors Preprocessor diagnostics for this build.
 * @returns {string} Compiled CSS or the original template or plain stylesheet.
 */
function readTestResource(fileName, errors) {
    if (!fileName.endsWith('.scss')) {
        return readFileSync(fileName, 'utf8');
    }
    try {
        return compile(fileName).css;
    } catch (error) {
        if (!(error instanceof SassException)) throw error;
        // Angular converts readResource exceptions into NG2008. Retain the original Sass message
        // and surface it before emitting files.
        errors.push({
            category: DiagnosticCategory.Error,
            source: 'sass',
            code: 1,
            messageText: 'Sass error in ' + fileName + '\n' + error.message,
            file: undefined,
            start: undefined,
            length: undefined,
        });
        return '';
    }
}

/**
 * Compiles the project Vitest imports through @ui. Stop on configuration errors before writing
 * output.
 * @returns {readonly import('typescript').Diagnostic[]} Diagnostics for Angular's formatter and
 *   exit status.
 */
function compileTestUi() {
    const configuration = readConfiguration('tsconfig.test-ui.json');
    if (configuration.errors.length > 0) {
        return configuration.errors;
    }
    const host = createCompilerHost(configuration);
    /** @type {import('typescript').Diagnostic[]} */
    const errors = [];
    /**
     * Keeps stylesheet diagnostics local to this compilation.
     * @param {string} fileName External component resource.
     * @returns {string} Contents to embed in the component.
     */
    host.readResource = (fileName) => readTestResource(fileName, errors);
    return performCompilation({
        ...configuration,
        host,
        /**
         * Angular reads styles during its normal checks. Prevent emission on any Sass error, even
         * with a valid template.
         * @param {import('@angular/compiler-cli').Program} program Program under review.
         * @returns Combined template, TypeScript, and stylesheet diagnostics.
         */
        gatherDiagnostics(program) {
            return [...defaultGatherDiagnostics(program), ...errors];
        },
    }).diagnostics;
}

const diagnostics = compileTestUi();
// ngc assigns a synthetic TypeScript code to external errors. Sass already identifies the location
// and import chain.
const compilerDiagnostics = [];
for (const diagnostic of diagnostics) {
    if (diagnostic.source === 'sass') console.error(diagnostic.messageText);
    else compilerDiagnostics.push(diagnostic);
}
if (compilerDiagnostics.length > 0) {
    console.error(formatDiagnostics(compilerDiagnostics));
}
process.exitCode = exitCodeFromResult(diagnostics);

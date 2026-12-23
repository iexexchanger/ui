// @ts-check
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FIELD_STATES, fieldExample } from '../apps/app/src/app/demo/field-state.ts';
import {
    captureRegistrySnapshot,
    consumerDependencies,
    createConsumerWorkspace,
} from './verify-consumers.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const { registry } = captureRegistrySnapshot(join(root, 'registry/registry.json'));
const dependencies = consumerDependencies(root, registry, 'input');
const directory = mkdtempSync(join(tmpdir(), 'iex-field-states-'));

try {
    const { app } = createConsumerWorkspace(directory, 'single', dependencies);
    const cli = join(root, 'packages/cli/dist/index.js');
    for (const args of [['init'], ['add', 'input']]) {
        execFileSync(process.execPath, [cli, ...args, '--cwd', directory], { cwd: directory });
    }
    // Resolve the toolchain from the checkout but compile only the consumer's installed sources.
    symlinkSync(join(root, 'node_modules'), join(directory, 'node_modules'), 'dir');
    const imports = [];
    for (const state of FIELD_STATES) {
        const { template, typescript } = fieldExample(state);
        const body = typescript.split('template: `')[1]?.split('`,')[0];
        if (
            body
                ?.trimEnd()
                .split('\n')
                .slice(1)
                .map((line) => line.slice(8))
                .join('\n') !== template
        ) {
            throw new Error('The two source views diverge for ' + state.id);
        }
        writeFileSync(join(directory, app.source, state.id + '.ts'), typescript);
        imports.push("import './" + state.id + "';");
    }
    writeFileSync(join(directory, app.source, 'main.ts'), imports.join('\n'));
    const compiler = join(root, 'node_modules/@angular/compiler-cli/bundles/src/bin/ngc.js');
    execFileSync(process.execPath, [compiler, '-p', app.tsConfig, '--noEmit'], {
        cwd: directory,
        stdio: 'inherit',
    });
    console.log('Compiled %d field examples in an isolated Angular application.', imports.length);
} finally {
    rmSync(directory, { recursive: true, force: true });
}

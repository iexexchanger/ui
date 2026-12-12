// @ts-check
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';

/**
 * Compile one component with the AOT compiler used by test:ui. A Sass error in an existing file
 * must identify its location and prevent JavaScript emission even with a valid template.
 */
it('reports the underlying SCSS error instead of a missing file', () => {
    const directory = mkdtempSync(join(tmpdir(), 'iex-scss-test-'));
    try {
        symlinkSync(resolve('node_modules'), join(directory, 'node_modules'), 'junction');
        writeFileSync(
            join(directory, 'tsconfig.test-ui.json'),
            JSON.stringify({
                compilerOptions: {
                    target: 'ES2022',
                    module: 'ESNext',
                    moduleResolution: 'bundler',
                    experimentalDecorators: true,
                    skipLibCheck: true,
                    types: [],
                    outDir: 'dist',
                },
                files: ['sample.ts'],
            }),
        );
        writeFileSync(
            join(directory, 'sample.ts'),
            `
            import { Component } from '@angular/core';
            /**
             * Minimal component with an external stylesheet.
             */
            @Component({ selector: 'ui-sample', template: 'Demo', styleUrl: './sample.scss' })
            export class SampleComponent {}
        `,
        );
        writeFileSync(join(directory, 'sample.scss'), ':host { color: $missing-color; }');
        const result = spawnSync(process.execPath, [resolve('tools/compile-test-ui.mjs')], {
            cwd: directory,
            encoding: 'utf8',
        });
        expect(result.error).toBeUndefined();
        expect(result.status).toBe(1);
        expect(result.stderr).toContain('sample.scss');
        expect(result.stderr).toContain('Undefined variable');
        expect(result.stderr).toContain('$missing-color');
        expect(result.stderr).not.toContain('NG2008');
        expect(existsSync(join(directory, 'dist/sample.js'))).toBe(false);
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
});

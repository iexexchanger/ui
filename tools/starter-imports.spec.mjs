// @ts-check
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { expect, it } from 'vitest';

/**
 * The starter copies a deliberately small subset of sources. Resolve relative TypeScript
 * imports inside the ZIP layout so a new button dependency cannot hide behind the monorepo.
 */
it('ships every local dependency of the starter button in the download module', () => {
    const source = readFileSync('apps/app/src/app/demo/create/export/starter-sources.mjs', 'utf8');
    const files = new Set(
        [...source.matchAll(/'((?:components|utils)\/[^']+\.ts)':/g)].map((match) => match[1]),
    );
    expect(files.has('components/button/public-api.ts')).toBe(true);
    for (const file of files) {
        const code = readFileSync('packages/ui/' + file, 'utf8');
        for (const match of code.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
            const path = posix.join(posix.dirname(file), match[1]);
            expect(
                files.has(path + '.ts') || files.has(path + '/index.ts'),
                file + ' imports ' + path,
            ).toBe(true);
        }
    }
});

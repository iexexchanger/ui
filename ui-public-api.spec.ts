const entryPoints = import.meta.glob<Record<string, unknown>>(
    './packages/ui/components/*/index.ts',
    {
        eager: true,
    },
);

/**
 * Extracts the family name from a library entry point. Reject unexpected paths so misplaced
 * components cannot escape the check.
 */
function componentNameFromPath(path: string): string {
    const match = path.match(/\/components\/([^/]+)\/index\.ts$/);

    if (!match?.[1]) {
        throw new Error(`Unexpected UI entry point path: ${path}`);
    }

    return match[1];
}

describe('Public UI entry points', () => {
    it('covers the entire example catalog without hard-coding a component count', () => {
        const discovered = Object.keys(entryPoints).map(componentNameFromPath).sort();
        const documented = CATALOG_GROUPS.flatMap((section) =>
            section.components.map((entry) => entry.name),
        ).sort();
        expect(discovered).toEqual(documented);
    });

    for (const [path, api] of Object.entries(entryPoints)) {
        const name = componentNameFromPath(path);

        it(`exports ${name}`, () => {
            expect(Object.keys(api).length, name).toBeGreaterThan(0);
        });
    }
});
import { CATALOG_GROUPS } from './apps/app/src/app/demo/catalog';

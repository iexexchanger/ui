import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const uiRoot = fileURLToPath(new URL('./dist/test-ui/', import.meta.url));
// Keep the project name stable so streaming can run separately. Run source analysis and large DOM
// tests in sequence under the same five-second limit to keep compilation work out of the
// measurements.
const sequentialProjects = [
    // The stylesheet diagnostic test launches a compiler process. Keep its startup time
    // independent of concurrent Angular suites under the same five-second limit.
    {
        name: 'stylesheet-diagnostics',
        spec: 'tools/compile-test-ui.spec.mjs',
    },
    // These transactions read the installed sources and write complete projects. Avoid
    // competing with parallel CLI suites for the same disk during the five-second checks.
    {
        name: 'cli-optional-assets',
        spec: 'packages/cli/src/optional-assets.spec.ts',
    },
    {
        name: 'integration-imports',
        spec: 'tools/verify-integrations.spec.mjs',
    },
    {
        name: 'ui-sdk-type-contracts',
        spec: 'packages/ui/integrations/ui-sdk/ui-sdk-types.spec.ts',
    },
    {
        name: 'command-virtual-lists',
        spec: 'packages/ui/components/command/command-virtual-lists.spec.ts',
    },
    {
        name: 'combobox-navigation',
        spec: 'packages/ui/components/combobox/combobox-navigation-performance.spec.ts',
    },
    {
        name: 'command-order',
        spec: 'packages/ui/components/command/command-initial-order-budget.spec.ts',
    },
    {
        name: 'message-scroller',
        spec: 'packages/ui/components/message-scroller/message-scroller.spec.ts',
    },
    {
        name: 'code-block-streaming',
        spec: 'packages/ui/components/code-block/code-block-streaming.spec.ts',
    },
    {
        name: 'command-separator',
        spec: 'packages/ui/components/command/command-separator.spec.ts',
    },
];
const unitExcludes = [
    '**/node_modules/**',
    '**/dist/**',
    'tests/e2e/**',
    'tests/ssr/**',
    'tests/showcase/**',
    'tests/docs/**',
];

export default defineConfig({
    resolve: {
        alias: {
            // Signal inputs depend on Angular AOT metadata. Test the same compiled component used
            // in production.
            '@demo': fileURLToPath(new URL('./dist/test-demo/demo/', import.meta.url)),
            '@iexexchanger/iex-ui-schema': fileURLToPath(
                new URL('./packages/schema/src/index.ts', import.meta.url),
            ),
            '@ui': uiRoot,
        },
    },
    test: {
        // Large jsdom trees compete with Angular for CPU time. A command-line option can still
        // override this limit.
        maxWorkers: process.env['VITEST_MAX_WORKERS'] || Math.min(availableParallelism(), 4),
        environment: 'jsdom',
        globals: true,
        setupFiles: ['./vitest.setup.ts'],
        // Creating thousands of Angular nodes in jsdom is sensitive to worker contention. Run
        // large DOM tests serially and the rest in parallel.
        projects: [
            {
                extends: true,
                test: {
                    name: 'unit',
                    include: ['**/*.spec.ts', 'tools/*.spec.mjs'],
                    exclude: [...unitExcludes, ...sequentialProjects.map((project) => project.spec)],
                    sequence: { groupOrder: 0 },
                },
            },
            ...sequentialProjects.map((project, index) => ({
                extends: true as const,
                test: {
                    name: project.name,
                    include: [project.spec],
                    exclude: unitExcludes,
                    fileParallelism: false,
                    sequence: { groupOrder: index + 1 },
                },
            })),
        ],
    },
});

import { describe, expect, it } from 'vitest';

import { DEFAULT_DESIGN } from '../create-design';
import { createTheme } from '../create-theme';
import { projectFile } from './export-plan';
import type { ExportPlan } from './export-plan';
import { starterFiles } from './starter-project';
import type { StarterSources } from './starter-project';

const design = { ...DEFAULT_DESIGN, mode: 'dark', dir: 'rtl' } as const;
const plan: ExportPlan = {
    name: 'demo-app',
    layout: 'app',
    manager: 'bun',
    design,
    theme: createTheme(design),
    shareUrl: 'https://example.test/create?dir=rtl',
};
const font = Uint8Array.of(1, 2, 3);
const sources: StarterSources = {
    ui: {
        'components/button/button.component.ts': 'button',
        'styles/foundation.css': 'foundation',
    },
    fonts: {
        'geist-latin.woff2': font,
        'geist-cyrillic.woff2': font,
        'geist-mono-latin.woff2': font,
        'geist-mono-cyrillic.woff2': font,
    },
    license: 'OFL',
};

describe('Downloadable application source', () => {
    it('keeps the starter independent of the CLI and explains reuse in another app', () => {
        const files = starterFiles({ ...plan, layout: 'workspace' }, sources);
        expect(files['package.json']).not.toContain('@iexexchanger/');
        expect(files['README.md']).toContain('cd demo-app\nbun install\nbun run start');
        expect(files['README.md']).toContain('bun add --dev @iexexchanger/ui-cli\n');
        expect(files['README.md']).not.toContain('.tgz');
        expect(files['README.md']).toContain(
            'bun run iex-ui recipe iex-recipe.json --project web --dry-run',
        );
        expect(files['README.md']).not.toContain('pnpm run cli');
    });

    it('includes the same pinned recipe and profile offered for an existing project', () => {
        const files = starterFiles(plan, sources);
        const recipe = files['iex-recipe.json'];
        expect(recipe).toBeTypeOf('string');
        if (typeof recipe !== 'string') {
            throw new Error('Missing installation recipe.');
        }
        expect(recipe).toBe(projectFile(plan, 'recipe').content);
        expect(JSON.parse(recipe)).toMatchObject({
            schemaVersion: 1,
            catalog: { revision: expect.stringMatching(/^[a-f0-9]{64}$/) },
            template: 'angular-app',
            components: ['button'],
            blocks: {},
            profile: JSON.parse(projectFile(plan, 'profile').content),
        });
        expect(recipe).not.toContain(plan.shareUrl);
    });

    it('includes Geist Mono used only by the typography profile in the other palette', () => {
        const theme = {
            light: plan.theme.light,
            dark: { ...plan.theme.dark, '--font-mono': '"Geist Mono", monospace' },
        };
        const files = starterFiles({ ...plan, theme }, sources);
        expect(files['src/fonts/geist-mono-latin.woff2']).toBe(font);
        expect(files['src/fonts/geist-mono-cyrillic.woff2']).toBe(font);
        expect(files['src/fonts.css']).toContain('font-family: "Geist Mono"');
    });

    it('includes the local component, both palettes, selected fonts, direction, and mode', () => {
        const files = starterFiles(plan, sources);
        expect(files['src/main.ts']).toContain('UiButtonComponent');
        expect(files['src/main.ts']).toContain('button uiButton');
        expect(files['src/index.html']).toContain('dir="rtl"');
        expect(files['src/index.html']).toContain('class="dark"');
        expect(files['src/ui/components/button/button.component.ts']).toBe('button');
        expect(files['src/tailwind.css']).toContain('./ui/styles/foundation.css');
        expect(files['src/iex-theme.css']).toBe(projectFile(plan, 'css').content);
        expect(files['iex-theme.json']).toBe(projectFile(plan, 'cli').content);
        expect(files['iex-design.json']).toBe(projectFile(plan, 'settings').content);
        expect(files['src/fonts/geist-latin.woff2']).toBe(font);
        expect(files['src/fonts/geist-mono-latin.woff2']).toBeUndefined();
        expect(files['src/fonts/OFL.txt']).toBe('OFL');
        expect(files['package.json']).toContain('tailwind-merge');
        expect(files['package.json']).not.toContain('fortawesome');
        expect(files['README.md']).toContain('bun run start');
    });

    it('separates the app and library in a workspace and omits unused fonts', () => {
        const native = { ...design, base: 'native', font: 'system' } as const;
        const files = starterFiles(
            { ...plan, layout: 'workspace', design: native, theme: createTheme(native) },
            sources,
        );
        expect(files['apps/web/src/main.ts']).not.toContain('uiButton');
        expect(files['packages/ui/components/button/button.component.ts']).toBe('button');
        expect(files['apps/web/src/tailwind.css']).toContain(
            '../../../packages/ui/styles/foundation.css',
        );
        expect(files['tsconfig.json']).toContain('./packages/ui/*');
        expect(files['angular.json']).toContain('apps/web/src/main.ts');
        expect(Object.keys(files).some((path) => path.includes('/fonts/'))).toBe(false);
    });
});

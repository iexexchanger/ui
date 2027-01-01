import type { CreateDesign } from '../create-design';
import { projectCommands, projectFile } from './export-plan';
import type { ExportPlan } from './export-plan';
import type { ProjectFiles } from './project-zip';

/**
 * iEX UI source and fonts from the demo's own assets. The build emits them separately from the
 * page code so downloads require no external registry.
 */
export interface StarterSources {
    readonly ui: Readonly<Record<string, string>>;
    readonly fonts: Readonly<Record<string, Uint8Array>>;
    readonly license: string;
}

/**
 * Pins the versions used to verify the build in this checkout. Includes only Angular, Tailwind,
 * and dependencies imported by the button.
 *
 * @param name Validated name of the new npm package.
 * @returns Complete package.json independent of the local installation.
 */
function packageSettings(name: string): string {
    const angular = '22.2.6';
    return serialize({
        name,
        private: true,
        version: '0.0.0',
        scripts: { start: 'ng serve', build: 'ng build' },
        dependencies: {
            '@angular/common': angular,
            '@angular/compiler': angular,
            '@angular/core': angular,
            '@angular/platform-browser': angular,
            clsx: '2.1.1',
            rxjs: '7.8.2',
            'tailwind-merge': '3.7.0',
            tslib: '2.8.1',
        },
        devDependencies: {
            '@angular/build': '22.2.5',
            '@angular/cli': '22.2.3',
            '@angular/compiler-cli': angular,
            '@tailwindcss/postcss': '4.3.3',
            postcss: '8.5.33',
            tailwindcss: '4.3.3',
            typescript: '6.0.3',
        },
    });
}

/**
 * Defines Angular CLI targets for serving and building the app for production. The workspace
 * layout separates the web app from shared components.
 *
 * @param root Application directory relative to angular.json, or an empty string.
 * @param src Source path from the downloaded project's root.
 * @returns Angular CLI configuration for a single application.
 */
function angularSettings(root: string, src: string): string {
    return serialize({
        version: 1,
        cli: { analytics: false },
        projects: {
            web: {
                projectType: 'application',
                root,
                sourceRoot: src,
                architect: {
                    build: {
                        builder: '@angular/build:application',
                        options: {
                            outputPath: 'dist/web',
                            browser: src + '/main.ts',
                            index: src + '/index.html',
                            tsConfig: 'tsconfig.json',
                            styles: [src + '/tailwind.css'],
                        },
                        configurations: {
                            production: { outputHashing: 'all' },
                            development: {
                                optimization: false,
                                sourceMap: true,
                                extractLicenses: false,
                            },
                        },
                        defaultConfiguration: 'production',
                    },
                    serve: {
                        builder: '@angular/build:dev-server',
                        options: { buildTarget: 'web:build:development' },
                    },
                },
            },
        },
    });
}

/**
 * Points the component alias to the directory containing its source files.
 *
 * @param ui Library path relative to tsconfig.json.
 * @param src Application path to check in strict mode.
 * @returns Minimal Angular 22 configuration with template checking.
 */
function compilerSettings(ui: string, src: string): string {
    return serialize({
        compilerOptions: {
            target: 'ES2022',
            module: 'ES2022',
            moduleResolution: 'bundler',
            strict: true,
            skipLibCheck: true,
            isolatedModules: true,
            experimentalDecorators: true,
            importHelpers: true,
            types: [],
            paths: { '@ui/*': ['./' + ui + '/*'] },
        },
        angularCompilerOptions: { strictTemplates: true, strictInjectionParameters: true },
        files: [src + '/main.ts'],
    });
}

/**
 * Applies consistent indentation and a final newline to every JSON file in the project.
 *
 * @param value Tool configuration object.
 * @returns Editable JSON text.
 */
function serialize(value: object): string {
    return JSON.stringify(value, null, 2) + '\n';
}

/**
 * Includes only the selected open fonts and retains their SIL OFL licenses. Unicode ranges
 * separate Cyrillic from the required Latin subset.
 *
 * @param theme Resolved typefaces for body, heading and code in both palettes.
 * @param sources Font assets bundled with the demo.
 * @param src Application source root.
 * @returns CSS and matching local font files when the design calls for Geist.
 */
function projectFonts(
    theme: ExportPlan['theme'],
    sources: StarterSources,
    src: string,
): ProjectFiles {
    const files: Record<string, string | Uint8Array> = {};
    const rules: string[] = [];
    const families = new Set(
        [theme.light, theme.dark].flatMap((palette) =>
            ['--font-sans', '--font-heading', '--font-mono'].flatMap((key) =>
                (palette[key] ?? '')
                    .split(',')
                    .map((name) => name.trim().replaceAll('"', '').toLowerCase()),
            ),
        ),
    );
    for (const [path, bytes] of Object.entries(sources.fonts)) {
        const mono = path.startsWith('geist-mono-');
        if (!families.has(mono ? 'geist mono' : 'geist')) {
            continue;
        }
        files[src + '/fonts/' + path] = bytes;
        const cyrillic = path.endsWith('-cyrillic.woff2');
        rules.push(
            '@font-face {',
            '    font-family: "' + (mono ? 'Geist Mono' : 'Geist') + '";',
            '    font-weight: ' + (mono ? '400' : '100 900') + ';',
            '    font-display: swap;',
            '    src: url("./fonts/' + path + '") format("woff2");',
            '    unicode-range: ' +
                (cyrillic
                    ? 'U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116'
                    : 'U+0000-00FF, U+2000-206F, U+20AC, U+2122') +
                ';',
            '}',
            '',
        );
    }
    if (rules.length) {
        files[src + '/fonts.css'] = rules.join('\n');
        files[src + '/fonts/OFL.txt'] = sources.license;
    }
    return files;
}

/**
 * Generates a minimal standalone component that switches the page theme. The native variant
 * changes the styling and uses the same handler.
 *
 * @param design Confirmed control style and indicator design.
 * @returns Self-contained Angular entry point with no dependencies on demo assets.
 */
function application(design: CreateDesign): string {
    const components = design.base === 'components';
    const imports = components
        ? "import { UiButtonComponent } from '@ui/components/button';\n"
        : '';
    const button = components
        ? 'uiButton'
        : 'class="rounded-lg bg-primary px-4 py-2 text-primary-foreground"';
    const marker = { regular: 'border-4', outline: 'border-2', solid: 'bg-primary' }[
        design.iconLibrary
    ];

    return `import { ChangeDetectionStrategy, Component, DOCUMENT, inject, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
${imports}
/**
 * Switches the local application theme without reloading the page. The initial state matches
 * the document class in index.html.
 */
@Component({
    selector: 'app-root',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [${components ? 'UiButtonComponent' : ''}],
    template: \`
        <main class="grid min-h-dvh place-items-center bg-background p-5 text-foreground">
            <section class="grid w-full max-w-sm gap-5 rounded-xl border border-border bg-card p-6 text-card-foreground">
                <div class="flex items-center gap-2 text-sm font-medium">
                    <span aria-hidden="true" class="size-4 rounded-full border-primary ${marker}"></span>
                    Angular · iEX UI
                </div>
                <h1 class="text-2xl font-semibold tracking-tight">Your project is ready</h1>
                <div aria-hidden="true" class="flex gap-1">
                    @for (swatch of colors; track swatch) {
                        <span class="h-12 flex-1 rounded-md" [style.background]="swatch"></span>
                    }
                </div>
                <button ${button} type="button" (click)="toggleTheme()">
                    Switch to {{ dark() ? 'light' : 'dark' }} mode
                </button>
            </section>
        </main>
    \`,
})
class App {
    private readonly root = inject(DOCUMENT).documentElement;
    protected readonly dark = signal(this.root.classList.contains('dark'));
    protected readonly colors = [1, 2, 3, 4, 5].map((index) => 'var(--chart-' + index + ')');

    /**
     * Switches the document palette and updates the action label.
     */
    protected toggleTheme(): void {
        this.dark.set(this.root.classList.toggle('dark'));
    }
}

void bootstrapApplication(App);
`;
}

/**
 * Assembles the archive for either Angular template supported by the iEX UI CLI. Includes an
 * editable app, uiButton source, license files, the design snapshot and a recipe for applying
 * the same profile in another app. Only that second app needs the CLI from npm.
 *
 * @param plan Project name, package manager, and appearance settings.
 * @param sources Local component source, styles, and open fonts.
 * @returns ZIP contents keyed by path relative to the application folder.
 */
export function starterFiles(plan: ExportPlan, sources: StarterSources): ProjectFiles {
    const instructions = projectCommands(plan, 'start');
    const workspace = plan.layout === 'workspace';
    const root = workspace ? 'apps/web' : '';
    const src = root ? root + '/src' : 'src';
    const ui = workspace ? 'packages/ui' : 'src/ui';
    const styles = workspace ? '../../../packages/ui' : './ui';
    const fonts = projectFonts(plan.theme, sources, src);
    const theme = projectFile(plan, 'css');
    const head = plan.design.mode === 'dark' ? ' class="dark"' : '';
    const files: Record<string, string | Uint8Array> = {
        'package.json': packageSettings(plan.name),
        'angular.json': angularSettings(root, src),
        'tsconfig.json': compilerSettings(ui, src),
        '.postcssrc.json': serialize({ plugins: { '@tailwindcss/postcss': {} } }),
        '.gitignore': 'node_modules/\ndist/\n.angular/\n',
        'README.md': [
            '# ' + plan.name,
            '',
            'Use Node.js 24.15 or later in the 24.x line. Start in the folder containing the extracted project.',
            '',
            '```sh',
            instructions,
            '```',
            '',
            'For a production build, run `' + plan.manager + ' run build` in the project.',
            'Edit `' +
                src +
                '/main.ts` to change the sample and `' +
                src +
                '/' +
                theme.name +
                '` to adjust both color schemes.',
            'Original button sources live in `' +
                ui +
                '/components/button`. No icon package is required.',
            'The design settings and a link to reopen the editor are in `iex-design.json`.',
            'The complete profile lives in `iex-profile.json`. The 13 core tokens per palette are in `iex-theme.json`.',
            '',
            '## Reuse this design in another app',
            '',
            'This starter runs without the iEX UI CLI. To reuse its design, copy `iex-recipe.json` to the root of another app initialized with iEX UI.',
            'In that app, install the matching CLI from npm and preview the recipe.',
            ...(workspace ? ['Replace `web` with the Angular project name.'] : []),
            '',
            '```sh',
            projectCommands(plan, 'reuse'),
            '```',
            '',
            'Review the plan, replace `--dry-run` with `--apply`, then run `' +
                plan.manager +
                ' install` to install any new dependencies.',
            '',
        ].join('\n'),
        [src + '/main.ts']: application(plan.design),
        [src + '/index.html']: `<!doctype html>
<html lang="en" dir="${plan.design.dir}"${head}>
    <head>
        <meta charset="utf-8">
        <title>${plan.name}</title>
        <base href="/">
        <meta name="viewport" content="width=device-width, initial-scale=1">
    </head>
    <body><app-root></app-root></body>
</html>
`,
        [src + '/tailwind.css']: [
            '@import "tailwindcss";',
            '@import "' + styles + '/styles/foundation.css";',
            ...(fonts[src + '/fonts.css'] ? ['@import "./fonts.css";'] : []),
            '@import "./' + theme.name + '";',
            '@source "' + styles + '";',
            '',
        ].join('\n'),
        [src + '/' + theme.name]: theme.content,
        ...fonts,
    };
    for (const [path, content] of Object.entries(sources.ui)) {
        files[ui + '/' + path] = content;
    }
    for (const kind of ['cli', 'settings', 'profile', 'recipe'] as const) {
        const file = projectFile(plan, kind);
        files[file.name] = file.content;
    }
    return files;
}

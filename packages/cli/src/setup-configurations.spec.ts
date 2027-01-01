import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { getTheme, serializeTheme } from '@iexexchanger/iex-ui-schema';
import { afterEach, describe, expect, it } from 'vitest';
import { writeFilesAtomically } from './fs';
import { runCli } from './index';
import { requireJsonObject, requireStringArray, type JsonObject } from './json';
import { createProjectSetup } from './setup';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const temporaryDirectories: string[] = [];
const requiredStyles = [
    '@angular/cdk/overlay-prebuilt.css',
    'src/ui/styles/index.scss',
    'src/tailwind.css',
];

afterEach(() => {
    for (const directory of temporaryDirectories.splice(0)) {
        rmSync(directory, { recursive: true, force: true });
    }
});

/**
 * Writes a temporary project configuration and creates any missing directories. Each test removes
 * its files on completion.
 */
function writeJson(path: string, value: unknown): void {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

/**
 * Require a JSON object so a type assertion cannot mask an invalid fixture.
 */
function readObject(path: string): JsonObject {
    const value: unknown = JSON.parse(readFileSync(path, 'utf8'));
    return requireJsonObject(value, path);
}

/**
 * Creates a workspace with separate base and production TypeScript configurations and a second
 * app. Keep inject false on the object-style stylesheet entry.
 */
function createAngularWorkspace(): string {
    const cwd = realpathSync(mkdtempSync(join(tmpdir(), 'iex-ui-configurations-')));
    temporaryDirectories.push(cwd);
    const repository = readObject(join(rootDir, 'package.json'));
    const peers = requireJsonObject(repository['peerDependencies'], 'peerDependencies');
    writeJson(join(cwd, 'package.json'), { dependencies: { '@angular/core': peers['@angular/core'] } });
    writeJson(join(cwd, 'config/tsconfig.shared.json'), {
        compilerOptions: { paths: { '@domain/*': ['../src/domain/*'] }, types: ['node'] },
    });
    writeJson(join(cwd, 'tsconfig.app.json'), {
        extends: './config/tsconfig.shared.json',
        include: ['src/**/*.ts'],
    });
    writeJson(join(cwd, 'config/tsconfig.production.json'), {
        extends: '../tsconfig.app.json',
        compilerOptions: { types: ['production'] },
    });
    writeJson(join(cwd, 'sibling/tsconfig.app.json'), { compilerOptions: { types: [] } });
    writeJson(join(cwd, 'angular.json'), {
        projects: {
            app: {
                projectType: 'application',
                architect: {
                    build: {
                        options: {
                            tsConfig: 'tsconfig.app.json',
                            styles: ['src/styles.css'],
                            polyfills: ['src/polyfills.ts'],
                        },
                        configurations: {
                            production: {
                                tsConfig: 'config/tsconfig.production.json',
                                styles: [{ input: 'src/styles.prod.css', inject: false, bundleName: 'brand' }],
                                polyfills: 'src/polyfills.production.ts',
                            },
                            staging: {
                                tsConfig: 'config/tsconfig.production.json',
                                styles: [],
                                polyfills: [],
                            },
                            stylesOnly: {
                                styles: [{ input: requiredStyles[0], inject: false, bundleName: 'manual-overlay' }],
                            },
                            polyfillsOnly: { polyfills: [] },
                            development: { optimization: false },
                        },
                    },
                },
            },
            sibling: {
                projectType: 'application',
                architect: { build: { options: { tsConfig: 'sibling/tsconfig.app.json', styles: [] } } },
            },
        },
    });
    mkdirSync(join(cwd, 'src'), { recursive: true });
    writeFileSync(join(cwd, 'src/app.ts'), 'export const application = true;\n');
    return cwd;
}

/**
 * Returns the selected build target from the saved workspace. Check unrelated projects separately
 * to confirm initialization left them untouched.
 */
function readBuild(cwd: string): JsonObject {
    return appBuild(readObject(join(cwd, 'angular.json')));
}

/**
 * Locates the application build target so a fixture can change one style without
 * replacing unrelated workspace settings or the sibling application.
 */
function appBuild(workspace: JsonObject): JsonObject {
    const projects = requireJsonObject(workspace['projects'], 'projects');
    const project = requireJsonObject(projects['app'], 'app');
    const targets = requireJsonObject(project['architect'], 'architect');
    return requireJsonObject(targets['build'], 'build');
}

/**
 * Loads the standard template through the planner's runtime schema, following the same path as
 * init.
 */
function templateConfig(): JsonObject {
    return readObject(join(rootDir, 'templates/angular-app/iex-ui.config.json'));
}

/**
 * Resolves an alias through TypeScript, including extends and baseUrl. Assert the resulting file
 * so the test allows equivalent paths mappings.
 * @param tsConfigPath TypeScript configuration for the selected build.
 * @param specifier Import of a module in the temporary application.
 * @returns Canonical path seen by the application's compiler.
 */
function resolveConfiguredModule(tsConfigPath: string, specifier: string): string {
    const parsed = ts.getParsedCommandLineOfConfigFile(tsConfigPath, {}, {
        ...ts.sys,
        onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
            throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
        },
    });
    if (!parsed) {
        throw new Error(`Cannot read test TypeScript configuration: ${tsConfigPath}`);
    }
    const resolved = ts.resolveModuleName(
        specifier,
        join(dirname(tsConfigPath), 'entry.ts'),
        parsed.options,
        ts.sys,
    ).resolvedModule;
    if (!resolved) {
        throw new Error(`Cannot resolve test module: ${specifier}`);
    }

    return realpathSync(resolved.resolvedFileName);
}

/**
 * Run the public CLI against one app in the test workspace and retain the preview or diagnostic.
 */
function runForApp(cwd: string, ...args: string[]): string {
    const lines: string[] = [];
    const code = runCli([...args, '--cwd', cwd, '--project', 'app'], rootDir, {
        stdout: (line) => lines.push(line),
        stderr: (line) => lines.push(line),
    });
    expect(code, lines.join('\n')).toBe(0);
    return lines.join('\n');
}

describe('init and Angular build configuration overrides', () => {
    it('plans a preset alongside Angular setup and preserves local palette edits on a rerun', () => {
        const cwd = createAngularWorkspace();
        const path = join(cwd, 'src/tailwind.css');
        const original = 'body { margin: 0; }\n';
        writeFileSync(path, original);
        const args = ['init', '--preset', 'graphite'];
        expect(runForApp(cwd, ...args, '--dry-run')).toContain('configure src/tailwind.css');
        expect(readFileSync(path, 'utf8')).toBe(original);
        expect(existsSync(join(cwd, 'iex-ui.lock.json'))).toBe(false);
        runForApp(cwd, ...args);
        const installed = readFileSync(path, 'utf8');
        expect(installed).toContain(original);
        expect(installed).toContain(serializeTheme(getTheme('graphite'), 'css'));
        expect(runForApp(cwd, ...args)).toBe('');
        expect(JSON.parse(runForApp(cwd, 'info', '--json'))).toMatchObject({
            project: 'app',
            tsConfigs: ['tsconfig.app.json', 'config/tsconfig.production.json'],
        });
        const modified = installed.replace('--primary:', '--project-color:');
        writeFileSync(path, modified);
        const result = runCli(
            ['init', '--cwd', cwd, '--project', 'app', '--preset', 'teal'],
            rootDir,
            {
                stdout: () => undefined,
                stderr: () => undefined,
            },
        );
        expect(result).toBe(1);
        expect(readFileSync(path, 'utf8')).toBe(modified);
    });

    it('rejects an unknown preset without initializing the project', () => {
        const cwd = createAngularWorkspace();
        const diagnostics: string[] = [];
        const result = runCli(
            ['init', '--cwd', cwd, '--project', 'app', '--preset', 'unknown'],
            rootDir,
            {
                stdout: () => undefined,
                stderr: (line: string) => diagnostics.push(line),
            },
        );
        expect(result).toBe(1);
        expect(diagnostics.join(' ')).toMatch(/unknown theme/i);
        expect(existsSync(join(cwd, 'iex-ui.config.json'))).toBe(false);
    });

    it.each(['paths', 'types'])(
        'rejects a null compilerOptions.%s instead of adding a duplicate key',
        (key) => {
            const cwd = createAngularWorkspace();
            const path = join(cwd, 'tsconfig.app.json');
            writeJson(path, { compilerOptions: { [key]: null } });
            const original = readFileSync(path);
            expect(() => createProjectSetup(rootDir, cwd, templateConfig(), 'app')).toThrow(key);
            expect(readFileSync(path)).toEqual(original);
            expect(existsSync(join(cwd, 'iex-ui.lock.json'))).toBe(false);
        },
    );

    it('rolls back only build configs owned by the selected app, including JSONC files', () => {
        const cwd = createAngularWorkspace();
        const workspace = join(cwd, 'angular.json');
        writeFileSync(
            workspace,
            readFileSync(workspace, 'utf8').replaceAll('tsconfig.app.json', 'tsconfig.app.jsonc'),
        );
        const config = join(cwd, 'iex-ui.config.json');
        const path = join(cwd, 'tsconfig.app.jsonc');
        writeJson(path, { compilerOptions: {} });
        runForApp(cwd, 'init');
        const before = readFileSync(path);
        writeJson(config, { ...readObject(config), importPrefix: '@iex-ui' });
        runForApp(cwd, 'update', '--backup');
        const updated = readFileSync(path);
        expect(updated.toString()).toContain('@iex-ui/*');
        const errors: string[] = [];
        const code = runCli(
            ['rollback', '--apply', '--cwd', cwd, '--project', 'sibling'],
            rootDir,
            {
                stdout: () => undefined,
                stderr: (message) => errors.push(message),
            },
        );
        expect(code).toBe(1);
        expect(errors.join('\n')).toContain('Untracked or duplicate rollback path');
        expect(readFileSync(path)).toEqual(updated);
        runForApp(cwd, 'rollback', '--apply');
        expect(readFileSync(path)).toEqual(before);
    });

    it('adds just the missing prefix paths to JSONC and retains application comments', () => {
        const cwd = createAngularWorkspace();
        const path = join(cwd, 'tsconfig.app.json');
        const config = join(cwd, 'iex-ui.config.json');
        const text = `{
  "extends": "./config/tsconfig.shared.json",
  "compilerOptions": {
    // Keep this fallback for the application.
    "paths": { "@app/*": ["./src/app/*", "./src/legacy/*"], },
    "types": ["node"],
  }
}\n`;
        writeFileSync(path, text);
        writeJson(config, { ...templateConfig(), importPrefix: '@iexui' });
        runForApp(cwd, 'add', 'button');
        const after = readFileSync(path, 'utf8');
        expect(after).toContain('// Keep this fallback for the application.');
        expect(after).toContain('"@app/*": ["./src/app/*", "./src/legacy/*"]');
        expect(after).not.toContain('@angular/localize');
        expect(resolveConfiguredModule(path, '@iexui/components/button')).toBe(
            join(cwd, 'src/ui/components/button/index.ts'),
        );
        runForApp(cwd, 'add', 'button');
        expect(readFileSync(path, 'utf8')).toBe(after);
    });

    it('uses @ui for a legacy configuration and keeps a concurrent change during init', () => {
        const cwd = createAngularWorkspace();
        const config = templateConfig();
        delete config['importPrefix'];
        writeJson(join(cwd, 'iex-ui.config.json'), config);
        const path = join(cwd, 'tsconfig.app.json');
        const before = readFileSync(path, 'utf8');
        const changed = before + '\n// New local configuration\n';
        const errors: string[] = [];
        const result = runCli(['init', '--cwd', cwd, '--project', 'app'], rootDir, {
            stdout: () => writeFileSync(path, changed),
            stderr: (message) => errors.push(message),
        });
        expect(result, errors.join('\n')).toBe(1);
        expect(readFileSync(path, 'utf8')).toBe(changed);
        expect(existsSync(join(cwd, 'iex-ui.lock.json'))).toBe(false);
        runForApp(cwd, 'init');
        expect(readFileSync(path, 'utf8')).toContain('// New local configuration');
        const saved = ts.readConfigFile(path, ts.sys.readFile);
        expect(saved.error).toBeUndefined();
        const document = requireJsonObject(saved.config, 'JSONC configuration');
        const compiler = requireJsonObject(document['compilerOptions'], 'compiler');
        expect(compiler['paths']).toMatchObject({ '@ui/*': ['./src/ui/*'] });
        expect(JSON.parse(runForApp(cwd, 'info', '--json'))).toMatchObject({ importPrefix: '@ui' });
    });

    it('applies prefix edits with add and update, keeping prior imports and local edits usable', () => {
        const cwd = createAngularWorkspace();
        const config = join(cwd, 'iex-ui.config.json');
        const tsconfig = join(cwd, 'tsconfig.app.json');
        const production = join(cwd, 'config/tsconfig.production.json');
        const sibling = join(cwd, 'sibling/tsconfig.app.json');
        const beforeSibling = readFileSync(sibling);
        runForApp(cwd, 'init');
        const before = readFileSync(tsconfig);
        writeJson(config, { ...readObject(config), importPrefix: '@iexui' });
        expect(runForApp(cwd, 'add', '@iex-ui/button', '--dry-run')).toContain(
            'configure tsconfig.app.json',
        );
        expect(readFileSync(tsconfig)).toEqual(before);
        runForApp(cwd, 'add', '@iex-ui/button');
        writeFileSync(join(cwd, 'src/app.ts'), "export * from '@ui/components/button';\n");
        expect(JSON.parse(runForApp(cwd, 'inventory', '--json'))).toMatchObject({
            used: expect.arrayContaining(['button']),
        });
        const button = join(cwd, 'src/ui/components/button/index.ts');
        for (const build of [tsconfig, production]) {
            expect(resolveConfiguredModule(build, '@iexui/components/button')).toBe(button);
            expect(resolveConfiguredModule(build, '@ui/components/button')).toBe(button);
        }
        const edited = readFileSync(button, 'utf8') + '// Local application extension.\n';
        writeFileSync(button, edited);
        const installed = readFileSync(join(cwd, 'iex-ui.lock.json'));
        const previous = readFileSync(tsconfig);
        writeJson(config, { ...readObject(config), importPrefix: '@new/ui' });
        runForApp(cwd, 'update', '--backup');
        expect(resolveConfiguredModule(production, '@new/ui/components/button')).toBe(button);
        expect(runForApp(cwd, 'update', '--dry-run')).not.toContain('configure ');
        expect(readFileSync(button, 'utf8')).toBe(edited);
        expect(readFileSync(join(cwd, 'iex-ui.lock.json'))).toEqual(installed);
        expect(readFileSync(sibling)).toEqual(beforeSibling);
        runForApp(cwd, 'rollback', '--apply');
        expect(readFileSync(tsconfig)).toEqual(previous);
        expect(readFileSync(button, 'utf8')).toBe(edited);
    });

    it('resolves a custom prefix in every selected build without claiming the default alias', () => {
        const cwd = createAngularWorkspace();
        const config = templateConfig();
        const aliases = requireJsonObject(config['aliases'], 'aliases');
        writeJson(join(cwd, 'iex-ui.config.json'), {
            ...config,
            importPrefix: '@team/design',
            aliases: { ...aliases, components: 'design/widgets', utils: 'shared/lib' },
        });
        const modules = {
            'components/button': 'design/widgets/button/index.ts',
            'core/theme': 'src/ui/core/theme.ts',
            'integrations/editor': 'src/ui/integrations/editor.ts',
            utils: 'shared/lib/index.ts',
            'utils/filter': 'shared/lib/filter.ts',
        };
        for (const path of Object.values(modules)) {
            mkdirSync(dirname(join(cwd, path)), { recursive: true });
            writeFileSync(join(cwd, path), 'export {};\n');
        }
        const sibling = join(cwd, 'sibling/tsconfig.app.json');
        const before = readFileSync(sibling);
        writeFilesAtomically(createProjectSetup(rootDir, cwd, templateConfig(), 'app'));
        for (const file of ['tsconfig.app.json', 'config/tsconfig.production.json']) {
            const path = join(cwd, file);
            const compiler = requireJsonObject(readObject(path)['compilerOptions'], 'compiler');
            const paths = requireJsonObject(compiler['paths'], 'paths');
            expect(Object.keys(paths).sort()).toEqual([
                '@domain/*',
                '@team/design/*',
                '@team/design/components/*',
                '@team/design/core/*',
                '@team/design/styles/*',
                '@team/design/utils',
                '@team/design/utils/*',
            ]);
            for (const [key, target] of Object.entries(modules)) {
                expect(resolveConfiguredModule(path, '@team/design/' + key)).toBe(
                    join(cwd, target),
                );
            }
        }
        expect(readFileSync(sibling)).toEqual(before);
        expect(createProjectSetup(rootDir, cwd, templateConfig(), 'app')).toEqual([]);
    });

    it('protects a conflicting inherited alias before writing any project changes', () => {
        const cwd = createAngularWorkspace();
        const path = join(cwd, 'config/tsconfig.shared.json');
        writeJson(path, { compilerOptions: { paths: { '@iexui/*': ['../other/*'] } } });
        const before = readFileSync(path);
        const config = { ...templateConfig(), importPrefix: '@iexui' };
        expect(() => createProjectSetup(rootDir, cwd, config, 'app')).toThrow('@iexui/*');
        expect(readFileSync(path)).toEqual(before);
        expect(existsSync(join(cwd, 'iex-ui.lock.json'))).toBe(false);
    });

    it.each(['base', 'production'] as const)(
        'recognizes equivalent styles paths in %s without adding them twice',
        (scope) => {
            const cwd = createAngularWorkspace();
            const workspace = readObject(join(cwd, 'angular.json'));
            const projects = requireJsonObject(workspace['projects'], 'projects');
            const app = requireJsonObject(projects['app'], 'app');
            const targets = requireJsonObject(app['architect'], 'architect');
            const build = requireJsonObject(targets['build'], 'build');
            const configurations = requireJsonObject(build['configurations'], 'configurations');
            const options = scope === 'base'
                ? requireJsonObject(build['options'], 'options')
                : requireJsonObject(configurations['production'], 'production');
            options['styles'] = ['./src/tailwind.css'];
            writeJson(join(cwd, 'angular.json'), workspace);

            writeFilesAtomically(createProjectSetup(rootDir, cwd, templateConfig(), 'app'));

            const result = readBuild(cwd);
            const configured = scope === 'base'
                ? requireJsonObject(result['options'], 'options')
                : requireJsonObject(requireJsonObject(result['configurations'], 'configurations')['production'], 'production');
            expect(configured['styles']).toEqual([
                './src/tailwind.css',
                '@angular/cdk/overlay-prebuilt.css',
                'src/ui/styles/index.scss',
            ]);
        },
    );

    it('migrates legacy overlay paths in base and production styles when switching to Yarn PnP', () => {
        const cwd = createAngularWorkspace();
        writeFileSync(join(cwd, '.pnp.cjs'), '');
        const workspace = readObject(join(cwd, 'angular.json'));
        const build = appBuild(workspace);
        const configurations = requireJsonObject(build['configurations'], 'configurations');
        const legacy = 'node_modules/@angular/cdk/overlay-prebuilt.css';
        requireJsonObject(build['options'], 'options')['styles'] = [legacy];
        requireJsonObject(configurations['production'], 'production')['styles'] = [
            { input: `./${legacy}`, bundleName: 'overlay', inject: false },
        ];
        writeJson(join(cwd, 'angular.json'), workspace);

        writeFilesAtomically(createProjectSetup(rootDir, cwd, templateConfig(), 'app'));
        writeFilesAtomically(createProjectSetup(rootDir, cwd, templateConfig(), 'app'));

        const result = readBuild(cwd);
        expect(requireJsonObject(result['options'], 'options')['styles']).toEqual(requiredStyles);
        const overrides = requireJsonObject(result['configurations'], 'configurations');
        expect(requireJsonObject(overrides['production'], 'production')['styles']).toEqual([
            { input: '@angular/cdk/overlay-prebuilt.css', bundleName: 'overlay', inject: false },
            'src/ui/styles/index.scss',
            'src/tailwind.css',
        ]);
    });

    it.each(['@angular/cdk/overlay-prebuilt.css', './node_modules/@angular/cdk/overlay-prebuilt.css'])(
        'preserves the existing overlay style %s and its bundle settings across repeated setup',
        (input) => {
            const cwd = createAngularWorkspace();
            const workspace = readObject(join(cwd, 'angular.json'));
            const build = appBuild(workspace);
            const options = requireJsonObject(build['options'], 'options');
            const overlay = { input, inject: false, bundleName: 'overlay' };
            options['styles'] = [overlay];
            writeJson(join(cwd, 'angular.json'), workspace);

            writeFilesAtomically(createProjectSetup(rootDir, cwd, templateConfig(), 'app'));
            writeFilesAtomically(createProjectSetup(rootDir, cwd, templateConfig(), 'app'));

            const configured = requireJsonObject(readBuild(cwd)['options'], 'options');
            expect(configured['styles']).toEqual([overlay, 'src/ui/styles/index.scss', 'src/tailwind.css']);
        },
    );

    it('preserves inject:false on an existing styles entry with an equivalent absolute path', () => {
        const cwd = createAngularWorkspace();
        const workspace = readObject(join(cwd, 'angular.json'));
        const app = requireJsonObject(requireJsonObject(workspace['projects'], 'projects')['app'], 'app');
        const build = requireJsonObject(requireJsonObject(app['architect'], 'architect')['build'], 'build');
        const options = requireJsonObject(build['options'], 'options');
        const manualStyle = {
            input: join(cwd, 'src/tailwind.css'),
            inject: false,
            bundleName: 'manual',
        };
        options['styles'] = [manualStyle];
        writeJson(join(cwd, 'angular.json'), workspace);

        writeFilesAtomically(createProjectSetup(rootDir, cwd, templateConfig(), 'app'));

        const configured = requireJsonObject(readBuild(cwd)['options'], 'options');
        expect(configured['styles']).toEqual([
            manualStyle,
            '@angular/cdk/overlay-prebuilt.css',
            'src/ui/styles/index.scss',
        ]);
    });

    it.each([true, false])('sets tsconfig only in named configurations with base options=%s', (hasBaseOptions) => {
        const cwd = createAngularWorkspace();
        const workspace = readObject(join(cwd, 'angular.json'));
        const projects = requireJsonObject(workspace['projects'], 'projects');
        const project = requireJsonObject(projects['app'], 'app');
        const targets = requireJsonObject(project['architect'], 'architect');
        const build = requireJsonObject(targets['build'], 'build');
        const options = requireJsonObject(build['options'], 'options');
        const configurations = requireJsonObject(build['configurations'], 'configurations');
        delete options['tsConfig'];
        if (!hasBaseOptions) {
            delete build['options'];
        }
        build['defaultConfiguration'] = 'production';
        build['configurations'] = {
            production: configurations['production'],
            staging: configurations['staging'],
        };
        writeJson(join(cwd, 'angular.json'), workspace);

        writeFilesAtomically(createProjectSetup(rootDir, cwd, templateConfig(), 'app'));

        const compiler = requireJsonObject(
            readObject(join(cwd, 'config/tsconfig.production.json'))['compilerOptions'],
            'production compiler',
        );
        expect(compiler['types']).toEqual(['production', '@angular/localize']);
        const configuredOptions = requireJsonObject(readBuild(cwd)['options'], 'options');
        expect(configuredOptions['tsConfig']).toBeUndefined();
        expect(createProjectSetup(rootDir, cwd, templateConfig(), 'app')).toEqual([]);
    });

    it.each(['options', 'configurations'])('rejects null for build.%s before writing', (field) => {
        const cwd = createAngularWorkspace();
        const workspace = readObject(join(cwd, 'angular.json'));
        const projects = requireJsonObject(workspace['projects'], 'projects');
        const project = requireJsonObject(projects['app'], 'app');
        const targets = requireJsonObject(project['architect'], 'architect');
        const build = requireJsonObject(targets['build'], 'build');
        build[field] = null;
        writeJson(join(cwd, 'angular.json'), workspace);
        const before = readFileSync(join(cwd, 'angular.json'), 'utf8');

        expect(() => createProjectSetup(rootDir, cwd, templateConfig(), 'app')).toThrow();
        expect(readFileSync(join(cwd, 'angular.json'), 'utf8')).toBe(before);
        expect(existsSync(join(cwd, 'iex-ui.config.json'))).toBe(false);
        expect(existsSync(join(cwd, 'iex-ui.lock.json'))).toBe(false);
    });

    it('adds UI to explicit styles and polyfills in each configuration while preserving inherited settings', () => {
        const cwd = createAngularWorkspace();
        const workspaceBefore = readObject(join(cwd, 'angular.json'));
        const projectsBefore = requireJsonObject(workspaceBefore['projects'], 'projects');
        const siblingBefore = readFileSync(join(cwd, 'sibling/tsconfig.app.json'), 'utf8');
        const plan = createProjectSetup(rootDir, cwd, templateConfig(), 'app');
        writeFilesAtomically(plan);

        const build = readBuild(cwd);
        const options = requireJsonObject(build['options'], 'options');
        const configurations = requireJsonObject(build['configurations'], 'configurations');
        const production = requireJsonObject(configurations['production'], 'production');
        const staging = requireJsonObject(configurations['staging'], 'staging');
        expect(options['styles']).toEqual(['src/styles.css', ...requiredStyles]);
        expect(options['polyfills']).toEqual(['src/polyfills.ts', '@angular/localize/init']);
        expect(production['styles']).toEqual([
            { input: 'src/styles.prod.css', inject: false, bundleName: 'brand' },
            ...requiredStyles,
        ]);
        expect(production['polyfills']).toEqual(['src/polyfills.production.ts', '@angular/localize/init']);
        expect(staging['styles']).toEqual(requiredStyles);
        expect(staging['polyfills']).toEqual(['@angular/localize/init']);
        expect(configurations['stylesOnly']).toEqual({
            styles: [
                { input: requiredStyles[0], inject: false, bundleName: 'manual-overlay' },
                'src/ui/styles/index.scss',
                'src/tailwind.css',
            ],
        });
        expect(configurations['polyfillsOnly']).toEqual({ polyfills: ['@angular/localize/init'] });
        expect(configurations['development']).toEqual({ optimization: false });
        const projectsAfter = requireJsonObject(readObject(join(cwd, 'angular.json'))['projects'], 'projects');
        expect(projectsAfter['sibling']).toEqual(projectsBefore['sibling']);
        expect(readFileSync(join(cwd, 'sibling/tsconfig.app.json'), 'utf8')).toBe(siblingBefore);
        expect(createProjectSetup(rootDir, cwd, templateConfig(), 'app')).toEqual([]);
    });

    it('updates each distinct tsconfig and preserves inherited alias and type semantics', () => {
        const cwd = createAngularWorkspace();
        const inheritedBefore = readFileSync(join(cwd, 'config/tsconfig.shared.json'), 'utf8');
        const plan = createProjectSetup(rootDir, cwd, templateConfig(), 'app');
        const productionPath = join(cwd, 'config/tsconfig.production.json');
        expect(plan.filter((write) => write.targetPath === productionPath)).toHaveLength(1);
        writeFilesAtomically(plan);

        for (const relativePath of ['tsconfig.app.json', 'config/tsconfig.production.json']) {
            const path = join(cwd, relativePath);
            const compiler = requireJsonObject(readObject(path)['compilerOptions'], 'compilerOptions');
            const paths = requireJsonObject(compiler['paths'], 'paths');
            expect(requireStringArray(paths['@domain/*'], '@domain/*').map((target) => resolve(dirname(path), target)))
                .toEqual([join(cwd, 'src/domain/*')]);
            expect(requireStringArray(paths['@ui/components/*'], '@ui/components/*').map((target) => resolve(dirname(path), target)))
                .toEqual([join(cwd, 'src/ui/components/*')]);
        }
        const baseCompiler = requireJsonObject(readObject(join(cwd, 'tsconfig.app.json'))['compilerOptions'], 'base compiler');
        const productionCompiler = requireJsonObject(readObject(productionPath)['compilerOptions'], 'production compiler');
        expect(baseCompiler['types']).toEqual(['node', '@angular/localize']);
        expect(productionCompiler['types']).toEqual(['production', '@angular/localize']);
        expect(readFileSync(join(cwd, 'config/tsconfig.shared.json'), 'utf8')).toBe(inheritedBefore);
        expect(createProjectSetup(rootDir, cwd, templateConfig(), 'app')).toEqual([]);
    });

    it('preserves module resolution with inherited and overridden baseUrl settings', () => {
        const cwd = createAngularWorkspace();
        writeJson(join(cwd, 'config/tsconfig.shared.json'), {
            compilerOptions: {
                baseUrl: '..',
                paths: { '@domain/*': ['./src/domain/*'] },
                types: ['node'],
            },
        });
        writeJson(join(cwd, 'config/tsconfig.production.json'), {
            extends: '../tsconfig.app.json',
            compilerOptions: {
                baseUrl: '../src',
                paths: { '@production/*': ['./app/*'] },
                types: ['production'],
            },
        });
        mkdirSync(join(cwd, 'src/domain'), { recursive: true });
        mkdirSync(join(cwd, 'src/app'), { recursive: true });
        writeFileSync(join(cwd, 'src/domain/item.ts'), 'export const domain = true;\n');
        writeFileSync(join(cwd, 'src/app/item.ts'), 'export const production = true;\n');
        const basePath = join(cwd, 'tsconfig.app.json');
        const productionPath = join(cwd, 'config/tsconfig.production.json');
        expect(resolveConfiguredModule(basePath, '@domain/item')).toBe(join(cwd, 'src/domain/item.ts'));
        expect(resolveConfiguredModule(productionPath, '@production/item')).toBe(join(cwd, 'src/app/item.ts'));

        writeFilesAtomically(createProjectSetup(rootDir, cwd, templateConfig(), 'app'));

        expect(resolveConfiguredModule(basePath, '@domain/item')).toBe(join(cwd, 'src/domain/item.ts'));
        expect(resolveConfiguredModule(productionPath, '@production/item')).toBe(join(cwd, 'src/app/item.ts'));
        expect(createProjectSetup(rootDir, cwd, templateConfig(), 'app')).toEqual([]);
    });

    it.each(['config/missing.json', '../outside/tsconfig.json'])('rejects tsconfig override %s without partial writes', (tsConfig) => {
        const cwd = createAngularWorkspace();
        const workspace = readObject(join(cwd, 'angular.json'));
        const projects = requireJsonObject(workspace['projects'], 'projects');
        const project = requireJsonObject(projects['app'], 'app');
        const targets = requireJsonObject(project['architect'], 'architect');
        const build = requireJsonObject(targets['build'], 'build');
        const configurations = requireJsonObject(build['configurations'], 'configurations');
        const production = requireJsonObject(configurations['production'], 'production');
        production['tsConfig'] = tsConfig;
        writeJson(join(cwd, 'angular.json'), workspace);
        const protectedPaths = ['angular.json', 'package.json', 'tsconfig.app.json', 'config/tsconfig.production.json'];
        const before = new Map(protectedPaths.map((path): [string, string] => [
            path,
            readFileSync(join(cwd, path), 'utf8'),
        ]));

        expect(() => createProjectSetup(rootDir, cwd, templateConfig(), 'app')).toThrow();

        for (const [path, contents] of before) {
            expect(readFileSync(join(cwd, path), 'utf8')).toBe(contents);
        }
        expect(existsSync(join(cwd, 'iex-ui.config.json'))).toBe(false);
        expect(existsSync(join(cwd, 'iex-ui.lock.json'))).toBe(false);
        expect(existsSync(join(cwd, 'src/ui/styles'))).toBe(false);
    });

    it('rejects an application with no tsconfig in any build configuration', () => {
        const cwd = createAngularWorkspace();
        const workspace = readObject(join(cwd, 'angular.json'));
        const projects = requireJsonObject(workspace['projects'], 'projects');
        const project = requireJsonObject(projects['app'], 'app');
        const targets = requireJsonObject(project['architect'], 'architect');
        const build = requireJsonObject(targets['build'], 'build');
        const options = requireJsonObject(build['options'], 'options');
        delete options['tsConfig'];
        delete build['configurations'];
        writeJson(join(cwd, 'angular.json'), workspace);

        expect(() => createProjectSetup(rootDir, cwd, templateConfig(), 'app')).toThrow(
            'Angular build tsConfig is required',
        );
        expect(existsSync(join(cwd, 'iex-ui.config.json'))).toBe(false);
    });

    it.each([
        { field: 'styles', value: 'src/styles.prod.css' },
        { field: 'polyfills', value: [42] },
        { field: 'tsConfig', value: 42 },
    ])('rejects an invalid production.$field before writing files', ({ field, value }) => {
        const cwd = createAngularWorkspace();
        const build = readBuild(cwd);
        const configurations = requireJsonObject(build['configurations'], 'configurations');
        const production = requireJsonObject(configurations['production'], 'production');
        production[field] = value;
        const workspace = readObject(join(cwd, 'angular.json'));
        const projects = requireJsonObject(workspace['projects'], 'projects');
        const project = requireJsonObject(projects['app'], 'app');
        const targets = requireJsonObject(project['architect'], 'architect');
        targets['build'] = build;
        writeJson(join(cwd, 'angular.json'), workspace);
        const before = readFileSync(join(cwd, 'angular.json'), 'utf8');
        expect(() => createProjectSetup(rootDir, cwd, templateConfig(), 'app')).toThrow();
        expect(readFileSync(join(cwd, 'angular.json'), 'utf8')).toBe(before);
        expect(existsSync(join(cwd, 'iex-ui.config.json'))).toBe(false);
        expect(existsSync(join(cwd, 'iex-ui.lock.json'))).toBe(false);
    });
});

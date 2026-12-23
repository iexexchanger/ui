import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import {
    createDocumentationProgram,
    familySourceFiles,
    previewCodeSource,
    readExampleCards,
    readDefaultValue,
    readPreviewTemplates,
} from './demo-documentation.mjs';

/** @param {string} expression Signal factory expression to inspect. */
function call(expression) {
    const source = ts.createSourceFile(
        'member.ts',
        `const value = ${expression};`,
        ts.ScriptTarget.Latest,
        true,
    );
    const statement = source.statements[0];
    if (!statement || !ts.isVariableStatement(statement)) {
        throw new Error('Invalid test declaration');
    }
    const initializer = statement.declarationList.declarations[0]?.initializer;
    if (!initializer || !ts.isCallExpression(initializer)) {
        throw new Error('Invalid test initializer');
    }
    return initializer;
}

describe('Demo documentation from Angular templates and the AST', () => {
    /**
     * Number Field imports the Input Group directive directly. Visiting the example first would
     * move the directive ahead of the add-ons in the reference.
     */
    it('preserves Input Group part order regardless of which example is imported first', () => {
        const root = dirname(dirname(fileURLToPath(import.meta.url)));
        const group = join(root, 'packages/ui/components/input-group');
        const entry = join(group, 'index.ts');
        const example = join(root, 'apps/app/src/app/pages/number-field-examples.component.ts');
        const number = join(root, 'packages/ui/components/number-field/index.ts');
        for (const files of [
            [entry, example, number],
            [example, number, entry],
        ]) {
            const program = createDocumentationProgram(root, files, {
                noLib: true,
                types: [],
                module: ts.ModuleKind.ESNext,
                moduleResolution: ts.ModuleResolutionKind.Bundler,
                paths: { '@ui/*': [join(root, 'packages/ui/*')] },
            });
            const names = familySourceFiles(program.getSourceFiles(), group)
                .flatMap((file) => file.statements)
                .filter(ts.isClassDeclaration)
                .map((part) => part.name?.text);
            expect(names.slice(0, 4)).toEqual([
                'UiInputGroupComponent',
                'UiInputGroupAddonComponent',
                'UiInputGroupTextComponent',
                'UiInputGroupInputDirective',
            ]);
        }
    });

    /**
     * Account for different Windows and TypeScript separators. Include nested modules but exclude
     * sibling directories that share a prefix.
     */
    it('selects family parts by Windows path without including neighboring components', () => {
        const input = ts.createSourceFile(
            'C:/ui/input/nested/field.ts',
            '',
            ts.ScriptTarget.Latest,
        );
        const group = ts.createSourceFile('C:/ui/input-group/addon.ts', '', ts.ScriptTarget.Latest);
        expect(familySourceFiles([input, group], 'C:\\ui\\input')).toEqual([input]);
    });

    /**
     * Recursive discovery can return Windows separators. Keep the example and its source link
     * consistent across platforms.
     */
    it('preserves forward slashes in nested example paths', () => {
        const templates = new Map([
            [
                'iex-input-page',
                {
                    fileName: 'fields\\input-page.component.ts',
                    source: 'pages/fields\\input-page.component.ts',
                    template: '<iex-example-card><iex-addon /></iex-example-card>',
                },
            ],
            [
                'iex-addon',
                {
                    fileName: 'nested\\addon.component.ts',
                    source: 'pages/nested\\addon.component.ts',
                    template: '<input />',
                },
            ],
        ]);
        const card = readExampleCards(templates)[0];
        expect(card?.source).toBe('pages/nested/addon.component.ts');
        expect(card?.route).toBe('fields/input');
    });

    it('resolves a single card through the family entry point and links View Code to its actual state', () => {
        const templates = new Map([
            [
                'iex-forms-page',
                {
                    fileName: 'forms-page.component.ts',
                    source: 'pages/forms-page.component.ts',
                    template: '<section>@if (show()) { <iex-input-detailed-examples /> }</section>',
                },
            ],
            [
                'iex-input-detailed-examples',
                {
                    fileName: 'input-examples.component.ts',
                    source: 'demo/examples/input-examples.component.ts',
                    template:
                        '<iex-example-card title="Input" description="Native fields" packageName="@ui/components/input"><iex-input-examples /></iex-example-card>',
                },
            ],
            [
                'iex-input-examples',
                {
                    fileName: 'input-examples.component.ts',
                    source: 'pages/input-examples.component.ts',
                    template: '<input uiInput [value]="value()" />',
                },
            ],
        ]);
        expect(readExampleCards(templates)).toEqual([
            {
                route: 'forms',
                source: 'pages/input-examples.component.ts',
                template:
                    '<iex-example-card title="Input" description="Native fields" packageName="@ui/components/input"><input uiInput [value]="value()" /></iex-example-card>',
            },
        ]);
    });

    it('keeps View Code on the parent when a child has bindings and rejects composition cycles', () => {
        const page = {
            fileName: 'forms-page.component.ts',
            source: 'pages/forms-page.component.ts',
            template: '<iex-example-card><iex-fields [value]="value()" /></iex-example-card>',
        };
        const templates = new Map([
            ['iex-forms-page', page],
            [
                'iex-fields',
                { fileName: 'fields.component.ts', source: 'fields.ts', template: '<input />' },
            ],
        ]);
        expect(readExampleCards(templates)[0]?.source).toBe(page.source);
        expect(readExampleCards(templates)[0]?.template).toContain('[value]="value()"');

        page.template = '<iex-fields />';
        templates.set('iex-fields', {
            fileName: 'fields.component.ts',
            source: 'fields.ts',
            template: '<iex-forms-page />',
        });
        expect(() => readExampleCards(templates)).toThrow('Circular example composition');
    });
    it('preserves the entire example with interpolations and nested blocks', () => {
        const template = `<div><button title="Value, (one)">{{ value() }}</button>@if (ready()) { <span>Ready</span> }</div>`;
        expect(readPreviewTemplates([['button', template]]).get('button')).toBe(
            '<button title="Value, (one)">{{ value() }}</button>@if (ready()) { <span>Ready</span> }',
        );
    });

    it('rejects duplicate, empty, and malformed Angular templates', () => {
        expect(() =>
            readPreviewTemplates([
                ['button', '<div><button>A</button></div>'],
                ['button', '<div><button>B</button></div>'],
            ]),
        ).toThrow('Duplicate preview');
        expect(() => readPreviewTemplates([['button', '<div><span></div>']])).toThrow();
        expect(() => readPreviewTemplates([['button', '<div></div>']])).toThrow('Empty preview');
        expect(() => readPreviewTemplates([['button', '<div>A</div><div>B</div>']])).toThrow(
            'a single root div',
        );
    });

    it('maps each runnable lazy preview to one View Code source', () => {
        const root = dirname(dirname(fileURLToPath(import.meta.url)));
        const directory = join(root, 'apps/app/src/app/demo/previews');
        const suffix = '-preview.component.html';
        const files = readdirSync(directory)
            .filter((name) => name.endsWith(suffix))
            .sort();
        const previews = readPreviewTemplates(
            files.map((name) => [
                name.slice(0, -suffix.length),
                readFileSync(join(directory, name), 'utf8'),
            ]),
        );
        const loaderSource = ts.createSourceFile(
            'preview-loaders.ts',
            readFileSync(join(directory, 'preview-loaders.ts'), 'utf8'),
            ts.ScriptTarget.Latest,
            true,
        );
        /** @type {string[]} */
        const dynamicImports = [];
        /** @param {ts.Node} node Manifest node under review. */
        function visit(node) {
            if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
                const path = node.arguments[0];
                if (!path || !ts.isStringLiteral(path)) {
                    throw new Error('Preview imports must use static paths.');
                }
                dynamicImports.push(path.text);
            }
            if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
                expect(node.moduleSpecifier.text).not.toMatch(/^@ui\//);
            }
            ts.forEachChild(node, visit);
        }
        visit(loaderSource);
        expect(dynamicImports.sort()).toEqual(
            [...previews.keys()].map((name) => `./${name}-preview.component`).sort(),
        );
        for (const [name, template] of previews) {
            expect(template.trim().length).toBeGreaterThan(0);
            const source = previewCodeSource({
                name,
                preview: template,
                exampleSource: 'apps/app/src/app/pages/foundations-page.component.ts',
            });
            const component = readFileSync(join(root, source), 'utf8');
            expect(component).toContain(`templateUrl: './${name}-preview.component.html'`);
        }
    });

    it('displays TypeScript from the same preview with the required state fields', () => {
        const root = dirname(dirname(fileURLToPath(import.meta.url)));
        const source = previewCodeSource({
            name: 'alert',
            preview: '<ui-alert [icon]="check" />',
            exampleSource: 'apps/app/src/app/pages/alert-examples.component.ts',
        });
        expect(readFileSync(join(root, source), 'utf8')).toContain('readonly check');
        expect(previewCodeSource({ name: 'form', preview: null, exampleSource: 'forms.ts' })).toBe(
            'forms.ts',
        );
    });

    it('preserves string defaults containing commas or parentheses', () => {
        expect(readDefaultValue(call(`input('Name, (optional)')`), 'input', {})).toBe(
            '"Name, (optional)"',
        );
        expect(readDefaultValue(call(`input(-1, { alias: 'index' })`), 'input', {})).toBe('-1');
        expect(readDefaultValue(call(`input.required<string>()`), 'input', {})).toBe('Required');
    });

    it('reports the built-in fallback for a scoped family default', () => {
        expect(readDefaultValue(call("input(this.defaults?.size ?? 'sm')"), 'input', {})).toBe(
            '"sm"',
        );
        expect(
            readDefaultValue(
                call('input(inject(TOKEN)?.emptyText ?? $localize`:@@demo.label:Подпись`)'),
                'input',
                {
                    'demo.label': 'Label',
                },
            ),
        ).toBe('Label');
    });

    it('reads the English translation of a localized default without evaluating expressions', () => {
        expect(
            readDefaultValue(call('input($localize`:@@demo.label:Подпись`)'), 'input', {
                'demo.label': 'Label',
            }),
        ).toBe('Label');
        expect(() =>
            readDefaultValue(call('input($localize`:@@demo.label:Подпись`)'), 'input', {}),
        ).toThrow('Missing English API value');
        expect(readDefaultValue(call('input(doSomething())'), 'input', {})).toBe('See source');
        expect(readDefaultValue(call('output<string>()'), 'output', {})).toBe('—');
    });
});

it('extracts the real example from @defer instead of its placeholder', () => {
    const cards = readExampleCards(new Map([['iex-forms-page', {
        fileName: 'forms-page.component.ts',
        source: 'pages/forms-page.component.ts',
        template: '@defer (on viewport) { <iex-example-card title="Calendar">Dates</iex-example-card> } @placeholder { <span>Loading</span> }',
    }]]));
    expect(cards).toEqual([{
        route: 'forms',
        source: 'pages/forms-page.component.ts',
        template: '<iex-example-card title="Calendar">Dates</iex-example-card>',
    }]);
});

it('uses the same family entry point for a lazy card in a long section', () => {
    const templates = new Map([
        ['iex-forms-page', {
            fileName: 'forms-page.component.ts',
            source: 'pages/forms-page.component.ts',
            template: '<iex-example-slot name="input" />',
        }],
        ['iex-input-detailed-examples', {
            fileName: 'input-examples.component.ts',
            source: 'demo/examples/input-examples.component.ts',
            template: '<iex-example-card title="Input"><input /></iex-example-card>',
        }],
    ]);
    expect(readExampleCards(templates)).toEqual([{
        route: 'forms',
        source: 'demo/examples/input-examples.component.ts',
        template: '<iex-example-card title="Input"><input /></iex-example-card>',
    }]);
    templates.delete('iex-input-detailed-examples');
    expect(() => readExampleCards(templates)).toThrow('iex-input-detailed-examples');
});

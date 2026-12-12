import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ts from 'typescript';
import {
    angularMetadata,
    componentProperties,
    isInternalComponent,
    objectProperty,
} from './component-api.mjs';
import { readKeyboardKeys } from './component-keyboard.mjs';

/** @type {string[]} */
const directories = [];

afterEach(() => {
    for (const directory of directories.splice(0)) {
        rmSync(directory, { recursive: true, force: true });
    }
});

/**
 * Builds a TypeScript program with an imported base class to resolve inheritance without executing
 * user code.
 * @param {string} source Derived component source.
 * @returns {{ declaration: ts.ClassDeclaration, checker: ts.TypeChecker }} API inspection context.
 */
function compile(source) {
    const directory = mkdtempSync(join(tmpdir(), 'iex-component-api-'));
    directories.push(directory);
    writeFileSync(
        join(directory, 'base.ts'),
        `
        export class Base {
            readonly open = model(false);
            readonly position = input('bottom');
            readonly closed = output();
        }
        declare function input(value: string): unknown;
        declare function model(value: boolean): unknown;
        declare function output(): unknown;
    `,
    );
    const main = join(directory, 'main.ts');
    writeFileSync(main, `import { Base } from './base';\n${source}`);
    const program = ts.createProgram([main], { target: ts.ScriptTarget.ES2022 });
    const file = program.getSourceFile(main);
    const declaration = file?.statements.find(ts.isClassDeclaration);
    if (!declaration) {
        throw new Error('The test did not declare a derived component.');
    }
    return { declaration, checker: program.getTypeChecker() };
}

describe('Inherited Angular component contracts', () => {
    it.each([
        [
            "import { Directive } from '@angular/core';",
            "Directive(({ selector: 'ui-example' } as const))",
            true,
        ],
        ["import * as ng from '@angular/core';", "ng.Directive({ selector: 'ui-example' })", true],
        [
            "import { Component as View } from '@angular/core';",
            "View({ selector: 'ui-example' })",
            true,
        ],
        [
            "import { Component } from 'other-library';",
            "Component({ selector: 'ui-example' })",
            false,
        ],
        ["import Component from 'other-library';", "Component({ selector: 'ui-example' })", false],
        [
            "import { Injectable as Component } from '@angular/core';",
            "Component({ selector: 'ui-example' })",
            false,
        ],
        ['', "Component({ selector: 'ui-example' })", true],
    ])('checks the import binding and decorator argument shape for %s @%s', (imports, decorator, expected) => {
        const source = ts.createSourceFile(
            'example.ts',
            `${imports}\n@${decorator} class Example {}`,
            ts.ScriptTarget.Latest,
            true,
        );
        const declaration = source.statements.find(ts.isClassDeclaration);
        if (!declaration) throw new Error('Expected a decorated class in the fixture.');
        const metadata = angularMetadata(declaration);
        const selector = metadata && objectProperty(metadata, 'selector');
        expect(selector?.getText(source)).toBe(expected ? "'ui-example'" : undefined);
    });

    it('follows a shared keyboard handler through a re-export while preserving the family boundary', () => {
        const directory = mkdtempSync(join(tmpdir(), 'iex-component-keys-'));
        directories.push(directory);
        const handlerPath = join(directory, 'activation.ts');
        const consumerPath = join(directory, 'consumer.ts');
        writeFileSync(
            handlerPath,
            `
            export function activate(key: string) { return key === 'Enter' || key === ' '; }
            export function unrelated(key: string) { return key === 'Delete'; }
        `,
        );
        writeFileSync(
            join(directory, 'bridge.ts'),
            "export { activate as bind } from './activation';",
        );
        writeFileSync(
            consumerPath,
            `
            import { bind } from './bridge';
            import { unrelated } from './activation';
            export function trigger(key: string) { return key === 'Escape' || bind(key); }
        `,
        );
        const program = ts.createProgram([consumerPath], { target: ts.ScriptTarget.ES2022 });
        const consumer = program.getSourceFile(consumerPath);
        const handler = program.getSourceFile(handlerPath);
        if (!consumer || !handler) throw new Error('The compiler did not load the keyboard fixture.');
        expect(readKeyboardKeys([consumer], program.getTypeChecker(), handler)).toEqual([
            'Enter',
            'Escape',
            'Space',
        ]);
    });

    it.each([
        ['/** @internal */ export class Viewport extends Base {}', true],
        ['/** Public composition. */ export class Sheet extends Base {}', false],
    ])('respects explicit visibility on declaration %s', (source, expected) => {
        const { declaration } = compile(source);
        expect(isInternalComponent(declaration)).toBe(expected);
    });

    it('includes inputs, models, and outputs from an imported base class', () => {
        const { declaration, checker } = compile('export class Sheet extends Base {}');
        const properties = componentProperties(declaration, checker);
        expect(properties.map((property) => property.name.getText())).toEqual([
            'open',
            'position',
            'closed',
        ]);
        expect(
            properties.every((property) => property.getSourceFile().fileName.endsWith('base.ts')),
        ).toBe(true);
    });

    it('selects the override once and preserves the source of its default', () => {
        const { declaration, checker } = compile(`
            declare function input(value: string): unknown;
            export class Sheet extends Base {
                override readonly position = input('right');
            }
        `);
        const properties = componentProperties(declaration, checker);
        expect(properties.map((property) => property.name.getText()).sort()).toEqual([
            'closed',
            'open',
            'position',
        ]);
        const position = properties.find((property) => property.name.getText() === 'position');
        expect(position?.initializer?.getText()).toBe("input('right')");
    });
});

describe('Keyboard reference', () => {
    /**
     * Radio Group checks six keys with includes, then tests a subset for direction. Document all
     * six.
     */
    it('detects both Radio Group axes, including mirrored arrows', () => {
        const path = join(
            process.cwd(),
            'packages/ui/components/radio-group/radio-group.component.ts',
        );
        const program = ts.createProgram([path], { noResolve: true, noLib: true, types: [] });
        const source = program.getSourceFile(path);
        if (!source) throw new Error('Could not load the Radio Group source.');
        expect(readKeyboardKeys([source], program.getTypeChecker(), undefined)).toEqual([
            'ArrowDown',
            'ArrowLeft',
            'ArrowRight',
            'ArrowUp',
            'End',
            'Home',
        ]);
    });

    /**
     * Ignore string literals in hints and checks on unrelated event properties. Accept an inline
     * array only when testing the event key.
     */
    it('extracts only the keys checked against an array literal', () => {
        const directory = mkdtempSync(join(tmpdir(), 'iex-key-list-'));
        directories.push(directory);
        const path = join(directory, 'keys.ts');
        writeFileSync(
            path,
            `function handles(event: KeyboardEvent) {
                const hints = ['Home', 'Tab'];
                if (hints.includes(event.code)) return false;
                return ['ArrowDown', ' ', 'unknown'].includes(event.key);
            }`,
        );
        const program = ts.createProgram([path], { noLib: true, types: [] });
        const source = program.getSourceFile(path);
        if (!source) throw new Error('Could not load the handler.');
        expect(readKeyboardKeys([source], program.getTypeChecker(), undefined)).toEqual([
            'ArrowDown',
            'Space',
        ]);
    });
});

describe('Context Menu keyboard behavior', () => {
    it('reads trigger and root menu keys from the actual source files', () => {
        const components = join(process.cwd(), 'packages/ui/components');
        const trigger = join(components, 'context-menu/context-menu-trigger.directive.ts');
        const menu = join(components, 'context-menu/context-menu.component.ts');
        const keyboard = join(components, 'dropdown-menu/dropdown-menu-keyboard.ts');
        const program = ts.createProgram([trigger, menu, keyboard], {
            target: ts.ScriptTarget.ES2022,
            module: ts.ModuleKind.ESNext,
            moduleResolution: ts.ModuleResolutionKind.Bundler,
            noResolve: true,
            noLib: true,
            types: [],
        });
        const directive = program.getSourceFile(trigger);
        const component = program.getSourceFile(menu);
        const handler = program.getSourceFile(keyboard);
        if (!directive || !component || !handler) throw new Error('Could not load the menu sources.');
        expect(
            readKeyboardKeys([directive, component], program.getTypeChecker(), undefined, handler),
        ).toEqual([
            'ArrowDown',
            'ArrowUp',
            'ContextMenu',
            'End',
            'Enter',
            'Escape',
            'Home',
            'Shift+F10',
            'Space',
            'Tab',
        ]);
    });

    it('ignores Shift+F10 in comments, unrelated key checks, and other events', () => {
        const directory = mkdtempSync(join(tmpdir(), 'iex-context-keys-'));
        directories.push(directory);
        const trigger = join(directory, 'trigger.ts');
        writeFileSync(
            trigger,
            `
            // event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)
            export function trigger(event: KeyboardEvent, other: KeyboardEvent) {
                const metadata = { key: '' };
                metadata.key = 'ContextMenu';
                const caption = metadata.key + 'Delete';
                if (event.key === 'F10' || event.shiftKey) return;
                if (event.key === 'F10' && other.shiftKey) return;
                if (event.key === 'F10' && !event.shiftKey) return;
                if (event.key === 'F10' && event.ctrlKey) return;
                if (event.key !== 'F10' && event.shiftKey) return;
                if (event.key === 'Escape') return;
            }
        `,
        );
        const program = ts.createProgram([trigger], { noLib: true, types: [] });
        const source = program.getSourceFile(trigger);
        if (!source) throw new Error('Could not load the test trigger.');
        expect(readKeyboardKeys([source], program.getTypeChecker(), undefined)).toEqual(['Escape']);
    });

    it('follows only the resolved function call, including renamed re-exports', () => {
        const directory = mkdtempSync(join(tmpdir(), 'iex-context-handler-'));
        directories.push(directory);
        const keyboard = join(directory, 'keyboard.ts');
        const menu = join(directory, 'menu.ts');
        writeFileSync(
            keyboard,
            `
            export function handleDropdownMenuKeydown(key: string) { return key === 'Home'; }
            export function unrelated(key: string) { return key === 'Delete'; }
        `,
        );
        writeFileSync(
            join(directory, 'other.ts'),
            `
            export function handleDropdownMenuKeydown(key: string) { return key === 'Backspace'; }
        `,
        );
        writeFileSync(
            join(directory, 'bridge.ts'),
            "export { handleDropdownMenuKeydown as navigate } from './keyboard';",
        );
        writeFileSync(
            menu,
            `
            import { handleDropdownMenuKeydown, unrelated } from './keyboard';
            import { handleDropdownMenuKeydown as wrong } from './other';
            import { navigate } from './bridge';
            export function pretend(key: string) { return wrong(key) || unrelated(key); }
        `,
        );
        const options = { target: ts.ScriptTarget.ES2022, noLib: true, types: [] };
        const unused = ts.createProgram([menu], options);
        const consumer = unused.getSourceFile(menu);
        if (!consumer) throw new Error('Could not load the consumer.');
        expect(
            readKeyboardKeys(
                [consumer],
                unused.getTypeChecker(),
                undefined,
                unused.getSourceFile(keyboard),
            ),
        ).toEqual([]);
        writeFileSync(
            menu,
            `
            import { navigate } from './bridge';
            export function trigger(event: KeyboardEvent) {
                return (event.shiftKey && 'F10' === event.key) || navigate(event.key);
            }
        `,
        );
        const used = ts.createProgram([menu], options);
        const source = used.getSourceFile(menu);
        if (!source) throw new Error('Could not load the consumer of the re-export.');
        expect(readKeyboardKeys([source], used.getTypeChecker(), undefined)).toEqual(['Shift+F10']);
        expect(
            readKeyboardKeys(
                [source],
                used.getTypeChecker(),
                undefined,
                used.getSourceFile(keyboard),
            ),
        ).toEqual(['Home', 'Shift+F10']);
    });
});

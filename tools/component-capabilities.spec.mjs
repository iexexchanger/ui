import { expect, it } from 'vitest';
import ts from 'typescript';
import { componentCapabilities, renderCapabilities } from './component-capabilities.mjs';

/**
 * Supplies Angular metadata as syntax. The capability reader must never execute a component
 * or evaluate expressions supplied by an application.
 * @param {string} source A module with public and internal Angular declarations.
 * @returns {ts.SourceFile} Parsed source with parent links required for decorator inspection.
 */
function parse(source) {
    return ts.createSourceFile('fixture.ts', source, ts.ScriptTarget.Latest, true);
}

it('maps aliased Angular interfaces without claiming a same-named application interface', () => {
    const file = parse(`
        import { Component } from '@angular/core';
        import type { FormValueControl as Field } from '@angular/forms/signals';
        import type { ControlValueAccessor } from './local-behavior';
        @Component({template: '<ng-content select="[icon]"/><ng-content/>'})
        export class View implements Field<string>, ControlValueAccessor {}
    `);
    expect(componentCapabilities([file])).toEqual({
        forms: ['Signal Forms'],
        slots: ['*', '[icon]'],
    });
});

it('ignores internal parts, comments and dynamic metadata when collecting literal slots', () => {
    const file = parse(`
        import { Component } from '@angular/core';
        import type { ControlValueAccessor } from '@angular/forms';
        /** @internal */
        @Component({template: '<ng-content select="[private]"/>'})
        export class Internal implements ControlValueAccessor {}
        @Component({template: renderUnsafeTemplate()})
        export class Dynamic {}
        @Component({template: '<!-- <ng-content select="[unused]"/> --><ng-content/>'})
        export class Public implements ControlValueAccessor {}
    `);
    const row = componentCapabilities([file]);
    expect(row).toEqual({ forms: ['CVA'], slots: ['*'] });
    const output = renderCapabilities(
        new Map([
            ['unused', { forms: [], slots: [] }],
            ['public', row],
        ]),
    );
    expect(output).toContain('"public"');
    expect(output).not.toContain('"unused"');
});

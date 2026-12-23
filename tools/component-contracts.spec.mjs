// @ts-check
import { resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import * as api from './component-api.mjs';

describe('Public appearance and state manifest', () => {
    it('resolves exported variant unions and omits internal helpers and nonpublic slots', () => {
        expect(api).toHaveProperty('componentContract');
        const root = resolve('packages/ui/components/button/index.ts');
        const program = ts.createProgram([root], {
            moduleResolution: ts.ModuleResolutionKind.Bundler,
            module: ts.ModuleKind.ESNext,
            experimentalDecorators: true,
        });
        const source = program.getSourceFile(root);
        if (!source) throw new Error('Missing button entry point.');
        const checker = program.getTypeChecker();
        const result = api.componentContract(source, checker);
        const module = checker.getSymbolAtLocation(source);
        if (!module) throw new Error('Missing button exports.');
        const variant = checker
            .getExportsOfModule(module)
            .find((item) => item.name === 'UiButtonVariant');
        if (!variant) throw new Error('Missing public button variant type.');
        const allowed = checker.getDeclaredTypeOfSymbol(variant);
        expect(checker.isTypeAssignableTo(checker.getStringLiteralType('private'), allowed)).toBe(
            false,
        );
        expect(checker.isTypeAssignableTo(checker.getStringLiteralType('outline'), allowed)).toBe(
            true,
        );
        expect(result.parts).toEqual(['button']);
        expect(result.variables).toContain('--control-height');
        expect(result.variants['UiButtonComponent.variant']).toContain('outline');
        expect(result.variants['UiButtonComponent.variant']).not.toContain('private');
    });
});

import { getTheme, serializeTheme } from '@iexexchanger/iex-ui-schema';
import { describe, expect, it } from 'vitest';
import { ThemeDraft, contrastRatio } from './theme-builder.model';

describe('Theme Builder', () => {
    it('preserves redo and skips empty steps when reselecting a preset or importing identical values', () => {
        const model = new ThemeDraft();
        model.applyPreset('indigo');
        expect(model.canUndo()).toBe(false);

        model.setToken('--primary', '#348593');
        model.undo();
        model.importText(serializeTheme(model.theme(), 'css'));
        expect(model.canUndo()).toBe(false);
        expect(model.canRedo()).toBe(true);
        model.redo();
        expect(model.colors()['--primary']).toBe('#348593');
    });

    it('includes inactive palette changes in imports and restores', () => {
        const model = new ThemeDraft();
        const initial = model.theme();
        const dark = { ...initial.dark, '--primary': '#348593' };
        model.importText(JSON.stringify({ ...initial, dark }));
        expect(model.theme().dark).toEqual(dark);
        model.undo();
        expect(model.theme()).toEqual(initial);
    });

    it('checks the 4.5 contrast threshold in linear sRGB before rounding', () => {
        expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21);
        expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1);
        expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.478, 3);
        expect(contrastRatio('#ffffff', '#767676')).toBeGreaterThan(4.5);
        expect(contrastRatio('#000000', '#ff0000')).toBeCloseTo(5.252, 3);
    });

    it('isolates modes and instances and lets users undo text contrast corrections', () => {
        const model = new ThemeDraft();
        const original = model.theme();
        model.setToken('--primary', '#FFFFFF');
        expect(model.theme().dark).toEqual(original.dark);
        expect(new ThemeDraft().theme()).toEqual(original);
        const problem = model.contrast().find((pair) => pair.foreground === '--primary-foreground');
        if (!problem) throw new Error('The button must be included in the contrast check');
        expect(problem.passes).toBe(false);
        expect(problem.suggestion).toBe('#000000');
        model.setToken(problem.foreground, problem.suggestion);
        expect(
            model.contrast().find((pair) => pair.foreground === problem.foreground)?.passes,
        ).toBe(true);
        model.undo();
        expect(model.theme().light['--primary-foreground']).toBe('#ffffff');
        model.redo();
        expect(model.theme().light['--primary-foreground']).toBe('#000000');
        model.undo();
        model.setToken('--radius', '1rem');
        expect(model.canRedo()).toBe(false);
    });

    it('preserves data on incomplete imports, unknown versions, and invalid values', () => {
        const model = new ThemeDraft();
        const original = model.theme();
        expect(() => model.importText('{"schemaVersion":1}')).toThrow();
        expect(() => model.importText(JSON.stringify({ ...original, schemaVersion: 2 }))).toThrow();
        expect(() => model.setToken('--primary', 'var(--other)')).toThrow();
        expect(() => model.setToken('--radius', '-1rem')).toThrow();
        expect(model.theme()).toEqual(original);
        expect(model.canUndo()).toBe(false);
    });

    it.each(['css', 'scss', 'json'] as const)(
        'imports both palettes from %s and undoes the import in one step',
        (format) => {
            const model = new ThemeDraft();
            model.mode.set('dark');
            model.setToken('--input-control-height', '2.75rem');
            const before = model.theme();
            const preset = getTheme('violet');
            model.importText(serializeTheme(preset, format));
            expect(model.theme()).toEqual(preset);
            model.undo();
            expect(model.theme()).toEqual(before);
            expect(model.colors()['--input-control-height']).toBe('2.75rem');
        },
    );

    it('groups a slider drag into a single step and ends the group on release', () => {
        const model = new ThemeDraft();
        const before = model.theme();
        model.setToken('--radius', '1rem', true);
        model.setToken('--radius', '2rem', true);
        model.finishGesture();
        model.setToken('--radius', '3rem', true);
        model.undo();
        expect(model.colors()['--radius']).toBe('2rem');
        model.undo();
        expect(model.theme()).toEqual(before);
    });
});

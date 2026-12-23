import { extendProfile, getTheme, serializeTheme } from '@iexexchanger/iex-ui-schema';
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

describe('Brand comparison and rollback', () => {
    it('resets one brand override without losing the other palette or motion policy', () => {
        const draft = new ThemeDraft();
        const parent = draft.theme();
        draft.setToken('--radius', '0rem');
        draft.setToken('--primary', '#556677');
        draft.mode.set('dark');
        draft.setToken('--ring', '#335577');
        draft.configure({ motion: 'reduced' });
        draft.reset('light', '--radius');
        expect(draft.theme().light['--radius']).toBe(parent.light['--radius']);
        expect(draft.theme().light['--primary']).toBe('#556677');
        expect(draft.theme().dark['--ring']).toBe('#335577');
        expect(draft.profile().motion).toBe('reduced');
        draft.undo();
        expect(draft.theme().light['--radius']).toBe('0rem');
    });

    it('preserves unrelated aliases when their sibling is reset to an absent token', () => {
        const draft = new ThemeDraft();
        draft.restore(
            extendProfile(draft.profile(), {
                light: {
                    '--base-brand': '#116677',
                    '--primary': '{base-brand}',
                    '--primary-button-bg-color': '{primary}',
                    '--ring': '{background}',
                },
            }),
        );
        draft.reset('light', '--base-brand');
        expect(draft.profile().light['--primary']).toBe('#116677');
        expect(draft.profile().light['--primary-button-bg-color']).toBe('{primary}');
        expect(draft.profile().light['--ring']).toBe('{background}');
    });

    it('shows the active mode of both comparison samples including density and local overrides', () => {
        const draft = new ThemeDraft();
        draft.configure({ density: 'compact' });
        draft.correct('light', '--primary-button-bg-color', '#abcdef');
        const [baseline, edited] = draft.comparison();
        expect(baseline.palette['--primary-button-bg-color']).toBeUndefined();
        expect(edited.palette['--primary-button-bg-color']).toBe('#abcdef');
        expect(edited.palette['--control-height']).toBe('1.75rem');
        draft.mode.set('dark');
        expect(draft.comparison()[1].palette['--primary-button-bg-color']).toBeUndefined();
    });

    it('previews focus and selection contrast in both modes without changing the draft', () => {
        const draft = new ThemeDraft();
        draft.setToken('--ring', '#FFFFFF');
        const issue = draft
            .stateContrast()
            .find((check) => check.label === 'Focus ring' && check.mode === 'light');
        expect(issue?.passes).toBe(false);
        expect(draft.stateContrast().some((check) => check.mode === 'dark')).toBe(true);
        expect(draft.colors()['--ring']).toBe('#FFFFFF');
    });
});

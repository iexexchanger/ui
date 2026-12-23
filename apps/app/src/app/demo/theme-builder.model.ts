import { computed, signal } from '@angular/core';
import {
    UI_THEME_TOKENS,
    getTheme,
    coreTheme,
    designProfile,
    extendProfile,
    fromDesignTokens,
    profilePalette,
    PROFILE_MODES,
    type UiDesignProfile,
    type UiProfileMode,
    type UiThemeDefinition,
    type UiThemeToken,
    type UiThemeTokens,
} from '@iexexchanger/iex-ui-schema';

/** The two palettes in a document can be edited independently. */
export type PaletteMode = 'light' | 'dark';

/** Exclude sizing and spacing tokens from text contrast checks. */
export type ColorToken = Exclude<UiThemeToken, '--radius' | '--input-control-height'>;

/**
 * Identifies a semantic color pair and the permitted correction for low contrast.
 */
interface ContrastPair {
    readonly label: string;
    readonly foreground: ColorToken;
    readonly background: ColorToken;
}

/**
 * Contrast measurement for opaque, normal-sized text. Compare the ratio before rounding it for
 * display.
 */
interface ContrastCheck extends ContrastPair {
    readonly ratio: number;
    readonly passes: boolean;
    readonly suggestion: string;
}

const PAIRS: readonly ContrastPair[] = [
    { label: 'Primary button', foreground: '--primary-foreground', background: '--primary' },
    { label: 'Body text', foreground: '--foreground', background: '--background' },
    { label: 'Card text', foreground: '--card-foreground', background: '--card' },
    { label: 'Muted text', foreground: '--muted-foreground', background: '--background' },
    { label: 'Input text', foreground: '--foreground', background: '--input-background' },
];

/**
 * Compares both palettes regardless of property order in the imported file. The editor and its
 * history use the same preset comparison.
 *
 * @param current Validated document currently open in the editor.
 * @param candidate Preset or newly parsed document.
 * @returns Whether every token matches, including those in the inactive palette.
 */
export function sameTheme(current: UiThemeDefinition, candidate: UiThemeDefinition): boolean {
    return UI_THEME_TOKENS.every(
        (token) =>
            current.light[token] === candidate.light[token] &&
            current.dark[token] === candidate.dark[token],
    );
}

/**
 * Linearizes one 8-bit sRGB channel using the WCAG 2.2 formula.
 * @param component Two hexadecimal digits for one channel.
 * @returns Channel intensity between zero and one.
 */
function linearChannel(component: string): number {
    const value = Number.parseInt(component, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/**
 * Computes relative luminance for an opaque color in a validated palette.
 * @param color Color in #rrggbb format.
 * @returns Relative luminance in linear sRGB.
 */
function luminance(color: string): number {
    const red = linearChannel(color.slice(1, 3));
    const green = linearChannel(color.slice(3, 5));
    const blue = linearChannel(color.slice(5, 7));
    return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

/**
 * Calculates the WCAG 2.2 contrast ratio for two solid colors in either order.
 * @param first Text or background color from a validated document.
 * @param second Other color in the pair.
 * @returns Contrast ratio from 1 to 21.
 */
export function contrastRatio(first: string, second: string): number {
    const a = luminance(first);
    const b = luminance(second);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/**
 * Suggests a text color adjustment while preserving the user's background.
 * @param colors Validated colors in the selected palette.
 * @returns Measurements for common text and background pairs at normal text sizes.
 */
function contrastChecks(colors: UiThemeTokens): readonly ContrastCheck[] {
    return PAIRS.map((pair) => {
        const background = colors[pair.background];
        const ratio = contrastRatio(colors[pair.foreground], background);
        const black = contrastRatio('#000000', background);
        const white = contrastRatio('#ffffff', background);
        return {
            ...pair,
            ratio,
            passes: ratio >= 4.5,
            suggestion: black >= white ? '#000000' : '#ffffff',
        };
    });
}

/**
 * Describes an opaque text or focus comparison in one mode. A missing surface makes
 * the ratio unknown, so the view cannot offer a speculative correction.
 */
interface StateContrast {
    readonly mode: UiProfileMode;
    readonly label: string;
    readonly foreground: string;
    readonly background: string;
    readonly minimum: number;
    readonly ratio: number | null;
    readonly passes: boolean;
    readonly suggestion: string;
    readonly surface: string | undefined;
}

/**
 * Captures an addition, removal or override without conflating missing and zero values.
 */
interface ProfileChange {
    readonly mode: UiProfileMode;
    readonly key: string;
    readonly before: string | undefined;
    readonly after: string | undefined;
}

/**
 * Checks state colors only when both are known opaque values. A missing status surface
 * in a legacy profile stays unverified rather than inheriting a guessed background.
 */
export function profileContrast(profile: UiDesignProfile): readonly StateContrast[] {
    return PROFILE_MODES.flatMap((mode) => {
        const palette = profilePalette(profile, mode);
        const pairs = [
            { label: 'Focus ring', foreground: '--ring', background: '--background', minimum: 3 },
            {
                label: 'Selected row',
                foreground: '--accent-foreground',
                background: '--accent',
                minimum: 4.5,
            },
            {
                label: 'Destructive action',
                foreground: '--destructive-foreground',
                background: '--destructive',
                minimum: 4.5,
            },
            ...['error', 'success', 'warning', 'info'].map((status) => ({
                label: status + ' status',
                foreground: '--' + status + '-foreground',
                background: '--' + status + '-background',
                minimum: 4.5,
            })),
        ];
        return pairs.map((pair) => {
            const ink = palette[pair.foreground];
            const surface = palette[pair.background];
            const known = [ink, surface].every((value) => /^#[a-f0-9]{6}$/i.test(value));
            const ratio = known ? contrastRatio(ink, surface) : null;
            const suggestion =
                known && contrastRatio('#000000', surface) > contrastRatio('#ffffff', surface)
                    ? '#000000'
                    : '#ffffff';
            return {
                ...pair,
                mode,
                ratio,
                passes: ratio !== null && ratio >= pair.minimum,
                suggestion,
                surface,
            };
        });
    });
}

/**
 * Lists editable differences, including removed extension tokens and the inactive palette.
 */
export function profileChanges(
    parent: UiDesignProfile,
    profile: UiDesignProfile,
): readonly ProfileChange[] {
    return PROFILE_MODES.flatMap((mode) => {
        const keys = new Set([...Object.keys(parent[mode]), ...Object.keys(profile[mode])]);
        return [...keys]
            .filter((key) => parent[mode][key] !== profile[mode][key])
            .map((key) => ({
                mode,
                key,
                before: Object.hasOwn(parent[mode], key) ? parent[mode][key] : undefined,
                after: Object.hasOwn(profile[mode], key) ? profile[mode][key] : undefined,
            }));
    });
}

/**
 * Stores both palettes in one editor instance and validates edits with the same rules as the
 * CLI. History holds up to 50 steps. Each slider drag occupies one entry.
 */
export class ThemeDraft {
    private readonly current = signal(designProfile(getTheme('indigo')));
    private readonly previous = signal<readonly UiDesignProfile[]>([]);
    private readonly following = signal<readonly UiDesignProfile[]>([]);
    private readonly baseline = signal(this.current());

    /**
     * Starts from the shared application draft without adding an undo step.
     */
    constructor(initial?: UiDesignProfile | null) {
        if (initial) {
            this.current.set(initial);
            this.baseline.set(initial);
        }
    }
    private gesture: string | null = null;

    readonly mode = signal<PaletteMode>('light');
    readonly profile = this.current.asReadonly();
    readonly theme = computed(() => coreTheme(this.current()));
    readonly colors = computed(() => this.theme()[this.mode()]);
    readonly preview = computed(() => profilePalette(this.current(), this.mode()));
    /**
     * Resolve the same palette in both scopes so aliases, density and reduced motion
     * are visible before restoring a revision. The current editor owns both samples.
     */
    readonly comparison = computed(
        () =>
            [
                { label: 'Baseline', palette: profilePalette(this.baseline(), this.mode()) },
                { label: 'Draft', palette: this.preview() },
            ] as const,
    );
    readonly stateContrast = computed(() => profileContrast(this.current()));
    readonly changes = computed(() => profileChanges(this.baseline(), this.current()));
    readonly parent = this.baseline.asReadonly();
    readonly contrast = computed(() => contrastChecks(this.colors()));
    readonly canUndo = computed(() => this.previous().length > 0);
    readonly canRedo = computed(() => this.following().length > 0);

    /**
     * Updates one active palette setting while preserving the preset and the other palette.
     * @param key Semantic CSS variable name.
     * @param value Opaque color or dimension in rem.
     * @param continuous Whether consecutive values belong to one gesture.
     * @throws Error for an invalid value. History remains unchanged.
     */
    setToken(key: UiThemeToken, value: string, continuous = false): void {
        if (this.colors()[key] === value) return;
        const next = extendProfile(this.current(), { [this.mode()]: { [key]: value } });
        this.replace(next, continuous ? this.mode() + key : null);
    }

    /**
     * Separates successive gestures even when both change the same setting.
     */
    finishGesture(): void {
        this.gesture = null;
    }

    /**
     * Applies a preset to core colors and dimensions without discarding the editor recipe.
     * @param name Identifier returned by listThemes.
     */
    applyPreset(name: string): void {
        const { light, dark } = getTheme(name);
        this.replace(extendProfile(this.current(), { light, dark }), null);
    }

    /**
     * Validates an incoming legacy palette, portable profile or pair of DTCG groups.
     * @param source Exported JSON, CSS, or SCSS.
     * @throws Error for an invalid document. The current theme stays intact.
     */
    importText(source: string): void {
        const input: unknown = source.trimStart().startsWith('{') ? JSON.parse(source) : source;
        if (input && typeof input === 'object' && !('schemaVersion' in input)) {
            this.replace(fromDesignTokens(input), null);
        } else {
            this.replace(designProfile(input), null);
        }
    }

    /**
     * Updates the effective control scale or motion policy in a single undoable step.
     */
    configure(change: Partial<Pick<UiDesignProfile, 'density' | 'motion'>>): void {
        this.replace(extendProfile(this.current(), change), null);
    }

    /**
     * Uses a saved revision as the comparison base without replacing the live preview.
     */
    compare(profile: UiDesignProfile): void {
        this.baseline.set(profile);
    }

    /**
     * Restores a saved revision in one step, keeping the previous draft available to undo.
     */
    restore(profile: UiDesignProfile): void {
        this.replace(designProfile(profile), null);
    }

    /**
     * Applies a single state color after the user previews its contrast correction.
     */
    correct(mode: UiProfileMode, key: string, value: string): void {
        this.replace(extendProfile(this.current(), { [mode]: { [key]: value } }), null);
    }

    /**
     * Restores one original value. Remove a newly introduced override if the parent lacks
     * that key. Resolve a parent alias when its target is missing from this draft.
     */
    reset(mode: UiProfileMode, key: string): void {
        const palette = { ...this.current()[mode] };
        const parent = this.baseline();
        if (Object.hasOwn(parent[mode], key)) {
            palette[key] = parent[mode][key];
            try {
                this.replace(designProfile({ ...this.current(), [mode]: palette }), null);
            } catch {
                // The original alias may depend on a sibling removed by a later import.
                this.correct(
                    mode,
                    key,
                    profilePalette({ ...parent, density: 'default', motion: 'system' }, mode)[key],
                );
            }
            return;
        }
        const value = profilePalette(
            { ...this.current(), density: 'default', motion: 'system' },
            mode,
        )[key];
        const reference = '{' + key.slice(2) + '}';
        for (const [token, source] of Object.entries(palette)) {
            if (source === reference) palette[token] = value;
        }
        delete palette[key];
        this.replace(designProfile({ ...this.current(), [mode]: palette }), null);
    }

    /**
     * Records the start of an action and clears redo only after an actual change. Reselecting
     * the same theme ends the gesture without adding a history step.
     * @param next Validated document to apply.
     * @param gesture Shared gesture key, or null for a single operation.
     */
    private replace(next: UiDesignProfile, gesture: string | null): void {
        const current = this.current();
        if (
            current.density === next.density &&
            current.motion === next.motion &&
            JSON.stringify(current.editor) === JSON.stringify(next.editor) &&
            !profileChanges(current, next).length
        ) {
            this.finishGesture();
            return;
        }
        if (gesture === null || gesture !== this.gesture) {
            this.previous.update((history) => [...history.slice(-49), this.current()]);
        }
        this.gesture = gesture;
        this.following.set([]);
        this.current.set(next);
    }

    /**
     * Restores the previous document, including the inactive palette.
     */
    undo(): void {
        const previous = this.previous().at(-1);
        if (!previous) return;
        this.finishGesture();
        this.following.update((future) => [...future, this.current()]);
        this.previous.update((history) => history.slice(0, -1));
        this.current.set(previous);
    }

    /**
     * Reapplies the last undone step until a new edit begins.
     */
    redo(): void {
        const next = this.following().at(-1);
        if (!next) return;
        this.finishGesture();
        this.previous.update((history) => [...history, this.current()]);
        this.following.update((future) => future.slice(0, -1));
        this.current.set(next);
    }
}

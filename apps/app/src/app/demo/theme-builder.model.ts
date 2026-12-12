import { computed, signal } from '@angular/core';
import {
    UI_THEME_TOKENS,
    getTheme,
    parseTheme,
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
 * Stores both palettes in one editor instance and validates edits with the same rules as the
 * CLI. History holds up to 50 steps. Each slider drag occupies one entry.
 */
export class ThemeDraft {
    private readonly current = signal(getTheme('indigo'));
    private readonly previous = signal<readonly UiThemeDefinition[]>([]);
    private readonly following = signal<readonly UiThemeDefinition[]>([]);
    private gesture: string | null = null;

    readonly mode = signal<PaletteMode>('light');
    readonly theme = this.current.asReadonly();
    readonly colors = computed(() => this.current()[this.mode()]);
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
        const next = parseTheme({
            ...this.current(),
            [this.mode()]: { ...this.colors(), [key]: value },
        });
        this.replace(next, continuous ? this.mode() + key : null);
    }

    /**
     * Separates successive gestures even when both change the same setting.
     */
    finishGesture(): void {
        this.gesture = null;
    }

    /**
     * Loads both palettes from a built-in preset in one undoable step.
     * @param name Identifier returned by listThemes.
     */
    applyPreset(name: string): void {
        this.replace(getTheme(name), null);
    }

    /**
     * Parses the complete exported document before applying any styles.
     * @param source Exported JSON, CSS, or SCSS.
     * @throws Error for an invalid document. The current theme stays intact.
     */
    importText(source: string): void {
        this.replace(parseTheme(source), null);
    }

    /**
     * Records the start of an action and clears redo only after an actual change. Reselecting
     * the same theme ends the gesture without adding a history step.
     * @param next Validated document to apply.
     * @param gesture Shared gesture key, or null for a single operation.
     */
    private replace(next: UiThemeDefinition, gesture: string | null): void {
        if (sameTheme(this.current(), next)) {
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

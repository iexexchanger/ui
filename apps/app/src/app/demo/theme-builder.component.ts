import { Clipboard } from '@angular/cdk/clipboard';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    computed,
    inject,
    linkedSignal,
    signal,
} from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import {
    ArrowUpRight,
    Check,
    Copy,
    Download,
    Moon,
    MoveHorizontal,
    Redo2,
    SunMedium,
    Undo2,
} from '@lucide/icons';
import {
    UI_THEME_TOKENS,
    getTheme,
    listThemes,
    serializeTheme,
    serializeThemeSource,
    toDesignTokens,
    type UiThemeFormat,
} from '@iexexchanger/iex-ui-schema';
import { UiButtonComponent } from '@ui/components/button';
import { UiColorPickerDirective } from '@ui/components/color-picker';
import { UiInputDirective } from '@ui/components/input/input.directive';
import { UiSliderDirective } from '@ui/components/slider';
import { ProfileToolsComponent } from './profile-tools.component';
import { DesignSession } from './designer/design-session';
import { DraftValueDirective } from './draft-value.directive';
import { ThemeDraft, sameTheme, type ColorToken, type PaletteMode } from './theme-builder.model';

/**
 * Labels connect semantic CSS tokens to live UI examples. An exhaustive map lets the compiler
 * flag new tokens that need a label.
 */
const LABELS: Readonly<Record<ColorToken, string>> = {
    '--primary': 'Primary',
    '--primary-foreground': 'Primary text',
    '--background': 'Background',
    '--foreground': 'Body text',
    '--card': 'Card',
    '--card-foreground': 'Card text',
    '--muted-foreground': 'Muted text',
    '--border': 'Border',
    '--input': 'Input border',
    '--input-background': 'Input surface',
    '--ring': 'Focus ring',
};

/**
 * Edits the CLI palettes and extended profile, including changes made before hydration.
 * Palette variables stay inside the preview so the controls and measurements keep the site's
 * neutral theme.
 */
@Component({
    selector: 'iex-theme-builder',
    imports: [
        DraftValueDirective,
        UiIconComponent,
        UiButtonComponent,
        UiColorPickerDirective,
        UiInputDirective,
        UiSliderDirective,
        ProfileToolsComponent,
    ],
    templateUrl: './theme-builder.component.html',
    styleUrl: './theme-builder.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemeBuilderComponent {
    private readonly clipboard = inject(Clipboard);
    private readonly destroyRef = inject(DestroyRef);
    private importVersion = 0;

    protected readonly icons = {
        undo: Undo2,
        redo: Redo2,
        light: SunMedium,
        dark: Moon,
        direction: MoveHorizontal,
        external: ArrowUpRight,
        check: Check,
        copy: Copy,
        download: Download,
    };
    private readonly session = inject(DesignSession);
    protected readonly draft = new ThemeDraft(this.session.current);

    /**
     * Keeps the confirmed profile for sibling editor routes within this Angular application.
     */
    constructor() {
        this.destroyRef.onDestroy(() => {
            this.session.current = this.draft.profile();
        });
    }
    protected readonly presets = listThemes().map((name) => ({
        name,
        title: name.charAt(0).toUpperCase() + name.slice(1),
        theme: getTheme(name),
    }));
    protected readonly palettes: readonly PaletteMode[] = ['light', 'dark'];
    protected readonly formats: readonly UiThemeFormat[] = ['css', 'scss', 'json'];
    protected readonly fields = UI_THEME_TOKENS.filter(
        (token) => token !== '--radius' && token !== '--input-control-height',
    ).map((token) => ({ token, label: LABELS[token] }));
    protected readonly dimensions = [
        { token: '--radius', label: 'Corner radius', min: 0, max: 4 },
        { token: '--input-control-height', label: 'Input height', min: 1.5, max: 5 },
    ] as const;

    protected readonly format = signal<UiThemeFormat>('css');
    protected readonly incoming = signal('');
    protected readonly importError = signal('');
    protected readonly importStatus = signal('');
    protected readonly rtl = signal(false);
    protected readonly displayName = signal('Alex Morgan');
    protected readonly saved = linkedSignal({
        source: this.displayName,
        computation: (): string => '',
    });
    protected readonly extended = signal<'profile' | 'tokens' | null>(null);
    protected readonly source = computed(() => {
        if (this.extended() === 'profile')
            return serializeThemeSource(this.draft.profile(), 'json');
        if (this.extended() === 'tokens')
            return JSON.stringify(toDesignTokens(this.draft.profile()), null, 2);
        return serializeTheme(this.draft.theme(), this.format());
    });
    protected readonly filename = computed(() => {
        if (this.extended() === 'tokens') return 'iex-tokens.json';
        if (this.extended() === 'profile') return 'iex-profile.json';
        return 'iex-theme.' + this.format();
    });
    protected readonly download = computed(
        () => 'data:text/plain;charset=utf-8,' + encodeURIComponent(this.source()),
    );
    protected readonly activePreset = computed(() => {
        const theme = this.draft.theme();
        return this.presets.find((preset) => sameTheme(theme, preset.theme))?.name;
    });

    /** Allow incomplete color input without applying it to the preview. */
    protected readonly invalidHex = linkedSignal({
        source: this.draft.colors,
        computation: (): { token: ColorToken; text: string } | null => null,
    });
    protected readonly copyStatus = linkedSignal({
        source: this.source,
        computation: (): string => '',
    });

    /**
     * Switches the palette being edited and leaves the site theme unchanged.
     * @param mode Color scheme to edit and preview.
     */
    protected choosePalette(mode: PaletteMode): void {
        this.draft.finishGesture();
        this.draft.mode.set(mode);
    }

    /**
     * Commits only complete colors and groups edits until the field loses focus.
     * @param key Token for this palette row.
     * @param value Text from the editor or native color picker.
     */
    protected updateColor(key: ColorToken, value: string): void {
        if (!/^#[a-f\d]{6}$/i.test(value)) {
            this.invalidHex.set({ token: key, text: value });
            return;
        }
        this.invalidHex.set(null);
        this.draft.setToken(key, value, true);
    }

    /**
     * CDK can return false outside a secure browser context. Keep the text selectable for
     * manual copying in that case.
     */
    protected copy(): void {
        const copied = this.clipboard.copy(this.source());
        this.copyStatus.set(copied ? 'Copied.' : 'Select and copy the source manually.');
    }

    /**
     * Applies only a fully parsed document and discards pending reads of previously selected
     * files.
     */
    protected applyImport(): void {
        this.importVersion++;
        this.importError.set('');
        this.importStatus.set('');
        try {
            this.draft.importText(this.incoming());
            this.importStatus.set('Imported both palettes.');
        } catch {
            this.importError.set(
                'Unable to import. Choose a complete iEX UI theme, profile or token exchange file.',
            );
        }
    }

    /**
     * Reads files locally and treats stylesheets as data. Choosing another file or editing the
     * source cancels the pending import.
     * @param input Native file input for a local theme document.
     */
    protected async openFile(input: HTMLInputElement): Promise<void> {
        const file = input.files?.item(0);
        if (!file) return;
        input.value = '';
        const version = ++this.importVersion;
        const before = this.draft.theme();
        this.importError.set('');
        this.importStatus.set('');
        if (file.size > 65_536) {
            this.importError.set('Unable to import. Choose a file up to 64 KB.');
            return;
        }
        try {
            const text = await file.text();
            if (this.destroyRef.destroyed || version !== this.importVersion) return;
            this.incoming.set(text);
            if (before === this.draft.theme()) {
                this.applyImport();
            } else {
                this.importStatus.set(
                    'The theme changed. Review the file and apply it when ready.',
                );
            }
        } catch {
            if (!this.destroyRef.destroyed && version === this.importVersion) {
                this.importError.set('Unable to import. The file could not be read.');
            }
        }
    }

    /**
     * Invalidates a pending file read when the user edits the source.
     * @param value User input before schema validation.
     */
    protected editImport(value: string): void {
        this.importVersion++;
        this.incoming.set(value);
        this.importError.set('');
        this.importStatus.set('');
    }
}

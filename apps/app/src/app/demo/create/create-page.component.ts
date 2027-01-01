import {
    ChangeDetectionStrategy,
    Component,
    computed,
    ElementRef,
    inject,
    type OnDestroy,
    signal,
    viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
    ArrowLeftRight,
    ArrowUpRight,
    Code,
    FolderOpen,
    LayoutGrid,
    Moon,
    MousePointer2,
    Redo2,
    RotateCcw,
    Search,
    Share,
    Shuffle,
    SlidersHorizontal,
    Sun,
    Undo2,
} from '@lucide/icons';
import { UiButtonComponent } from '@ui/components/button';
import { UiClipboardComponent } from '@ui/components/clipboard';
import {
    UiDialogCloseDirective,
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogDescriptionComponent,
    UiDialogTitleComponent,
    UiDialogTriggerDirective,
} from '@ui/components/dialog';
import { UiInputDirective } from '@ui/components/input';
import { UiLabelDirective } from '@ui/components/label';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
    type UiSelectValue,
} from '@ui/components/select';
import { preventUiDefault } from '@ui/utils/activation';
import { UiControlGlyphComponent } from '@ui/utils/control-glyph.component';
import {
    designProfile,
    extendProfile,
    profilePalette,
    type UiDesignProfile,
} from '@iexexchanger/iex-ui-schema';
import { DesignSession, changedValues } from '../designer/design-session';
import { createDesignerState } from '../designer';
import { CreateAppearanceComponent } from './create-appearance.component';
import { DEFAULT_DESIGN, type CreateDesign } from './create-design';
import { CREATE_CHOICES, DESIGN_KEYS, PREVIEW_MODES, SAMPLE_OPTIONS } from './create-options';
import { decodeDesign, encodeDesign } from './create-presets';
import { createTheme } from './create-theme';
import { CreateExportComponent } from './export/create-export.component';
import { CreateSamplesComponent } from './samples/create-samples.component';

/**
 * Edits Angular project settings without changing the page theme. Examples reflect temporary
 * selections, while exports and URLs use only confirmed values. Collection buttons and
 * component search share an example history. Switching examples preserves settings and
 * individual locks.
 */
@Component({
    selector: 'iex-create-page',
    templateUrl: './create-page.component.html',
    styleUrl: './create-page.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { '(keydown)': 'onShortcut($event)' },
    imports: [
        RouterLink,
        UiButtonComponent,
        UiClipboardComponent,
        UiControlGlyphComponent,
        UiDialogCloseDirective,
        UiDialogComponent,
        UiDialogContentComponent,
        UiDialogDescriptionComponent,
        UiDialogTitleComponent,
        UiDialogTriggerDirective,
        UiInputDirective,
        UiLabelDirective,
        UiSelectComponent,
        UiSelectTriggerComponent,
        UiSelectContentComponent,
        UiSelectValueComponent,
        CreateAppearanceComponent,
        CreateSamplesComponent,
        CreateExportComponent,
    ],
})
export class CreatePageComponent implements OnDestroy {
    private readonly session = inject(DesignSession);
    private readonly inherited = this.session.current;
    private readonly openTrigger = viewChild.required<
        UiButtonComponent,
        ElementRef<HTMLButtonElement>
    >('openTrigger', { read: ElementRef });
    private readonly resetTrigger = viewChild.required<
        UiButtonComponent,
        ElementRef<HTMLButtonElement>
    >('resetTrigger', { read: ElementRef });
    private readonly sampleSelector = viewChild.required<UiSelectComponent>('sampleSelector');

    protected readonly editor = createDesignerState<CreateDesign>(
        DEFAULT_DESIGN,
        CREATE_CHOICES,
        Math.random,
        this.inherited ? (this.inherited.editor.create ?? {}) : undefined,
    );
    private readonly original = this.editor.committed();
    private readonly originalTheme = createTheme(this.original);
    protected readonly design = this.editor.value;
    protected readonly current = this.editor.committed;
    protected readonly profile = computed(() => this.compileProfile(this.current()));
    protected readonly theme = computed(() => ({
        light: profilePalette(this.profile(), 'light'),
        dark: profilePalette(this.profile(), 'dark'),
    }));
    protected readonly palette = computed(() => {
        const design = this.design();
        if (design === this.current()) return this.theme()[design.mode];
        return profilePalette(this.compileProfile(design), design.mode);
    });
    protected readonly code = computed(() => encodeDesign(this.current()));
    protected readonly canShuffle = computed(() => {
        const locked = this.editor.locked();
        return DESIGN_KEYS.some((key) => !locked.has(key));
    });
    protected readonly mobileOpen = signal(false);
    protected readonly invalidPreset = signal(false);
    protected readonly importText = signal('');
    protected readonly samples = SAMPLE_OPTIONS;
    protected readonly modes = PREVIEW_MODES;
    protected readonly selectedComponent = computed(() => {
        const sample = this.current().sample;
        return this.modes.some((mode) => mode.value === sample) ? null : sample;
    });
    protected readonly icons = {
        undo: Undo2,
        redo: Redo2,
        reset: RotateCcw,
        shuffle: Shuffle,
        share: Share,
        dashboard: LayoutGrid,
        styles: Code,
        search: Search,
        light: Sun,
        dark: Moon,
        dir: ArrowLeftRight,
        tune: SlidersHorizontal,
        pointer: MousePointer2,
        docs: ArrowUpRight,
        folder: FolderOpen,
    };

    /**
     * Publishes only committed changes to the in-memory session when the route closes.
     */
    ngOnDestroy(): void {
        this.session.current = this.profile();
    }

    /**
     * Preserves the other editors' overrides when changing a preset field. Only fresh
     * selections replace a manually adjusted token, including the chart accent.
     */
    private compileProfile(design: CreateDesign): UiDesignProfile {
        const palettes = createTheme(design);
        const previous = this.editor.inheritsProfile() ? this.inherited : null;
        const typeset = {
            ...previous?.editor.typeset,
            body: design.font,
            heading: design.fontHeading,
        };
        const editor = { create: { ...design }, typeset };
        if (!previous) {
            return designProfile({
                ...palettes,
                schemaVersion: 2,
                density: 'default',
                motion: 'system',
                editor,
            });
        }
        return extendProfile(previous, {
            light: {
                ...palettes.light,
                ...previous.light,
                ...changedValues(this.originalTheme.light, palettes.light),
            },
            dark: {
                ...palettes.dark,
                ...previous.dark,
                ...changedValues(this.originalTheme.dark, palettes.dark),
            },
            editor,
        });
    }

    /**
     * Selects a collection or example by a name in the catalog.
     * @param value Single value from search or the collection switcher.
     */
    protected chooseSample(value: UiSelectValue): void {
        if (typeof value === 'string') {
            this.editor.patch({ sample: value });
        }
    }

    /**
     * Switches the workspace mode only. Exports always include both themes.
     */
    protected toggleMode(): void {
        this.editor.patch({ mode: this.current().mode === 'dark' ? 'light' : 'dark' });
    }

    /**
     * Keeps the field type, direction, cursor, and current example. The model respects locked
     * settings when choosing alternatives.
     */
    protected shuffle(): void {
        if (this.canShuffle()) {
            this.editor.randomize(DESIGN_KEYS);
        }
    }

    /**
     * Clears the previous input before opening the dialog and leaves project settings intact.
     */
    protected clearImport(): void {
        this.importText.set('');
        this.invalidPreset.set(false);
    }

    /**
     * Validates the entire iEX code before applying it. A full link includes preview settings.
     * A short code keeps those of the current project.
     *
     * @param event Form submission via Enter or the confirmation button.
     * @param dialog Dialog that restores focus to its trigger.
     */
    protected applyPreset(event: Event, dialog: UiDialogComponent): void {
        event.preventDefault();
        const input = this.importText().trim();
        const preset = decodeDesign(input);
        if (preset) {
            this.editor.patch(preset);
        } else if (!/^(?:https?:\/\/|\/|\?)/i.test(input) || !this.editor.importUrl(input)) {
            this.invalidPreset.set(true);
            return;
        }
        dialog.closeDialog();
    }

    /**
     * Handles builder shortcuts while preserving text entry and Select typeahead. Selection
     * buttons retain history shortcuts after the list closes. Dialogs handle their own keys and
     * use native buttons for focus restoration. Shortcuts queued before hydration can still
     * change the preview after the original browser action has finished.
     *
     * @param event Key event that a child control has yet to handle.
     */
    protected onShortcut(event: KeyboardEvent): void {
        if (
            event.defaultPrevented ||
            event.isComposing ||
            event.repeat ||
            event.altKey ||
            !(event.target instanceof Element)
        ) {
            return;
        }
        const command = event.ctrlKey || event.metaKey;
        if (
            event.target.closest(
                'input, textarea, select, [contenteditable], [role="textbox"], [role="spinbutton"]',
            ) ||
            (!command && event.target.closest('[role="combobox"]'))
        ) {
            return;
        }
        const key = event.key.toLowerCase();
        if (command) {
            if (key === 'z' && !event.shiftKey) {
                this.editor.undo();
            } else if (key === 'y' || (key === 'z' && event.shiftKey)) {
                this.editor.redo();
            } else if (key === 'p' && !event.shiftKey) {
                this.sampleSelector().openMenu();
            } else {
                return;
            }
        } else if (key === 'r' && event.shiftKey) {
            this.resetTrigger().nativeElement.click();
        } else if (key === 'r') {
            this.shuffle();
        } else if (key === 'd') {
            this.toggleMode();
        } else if (key === 'o') {
            this.openTrigger().nativeElement.click();
        } else {
            return;
        }
        preventUiDefault(event);
    }
}

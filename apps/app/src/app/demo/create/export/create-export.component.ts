import {
    ChangeDetectionStrategy,
    Component,
    DOCUMENT,
    computed,
    inject,
    input,
    signal,
} from '@angular/core';
import { ArrowRight } from '@lucide/icons';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogDescriptionComponent,
    UiDialogTitleComponent,
    UiDialogTriggerDirective,
} from '@ui/components/dialog';
import { UiControlGlyphComponent } from '@ui/utils/control-glyph.component';

import {
    UI_THEME_TOKENS,
    type IexUiIconMode,
    type UiDesignProfile,
} from '@iexexchanger/iex-ui-schema';
import { BLOCK_HASHES, RECIPE_CATALOG } from '../../../recipe-catalog.generated';
import { UI_CLI_PACKAGE } from '../../cli-package';
import type { CreateDesign } from '../create-design';
import type { CreateTheme } from '../create-theme';
import { projectCommands, projectFile, validProjectName } from './export-plan';
import type { ExportPlan, FileKind, ProjectFile } from './export-plan';

/**
 * Describes the visible code and its download action. With no individual file selected, the
 * dialog offers a complete Angular project.
 */
interface ExportResult {
    readonly source: string;
    readonly language: 'Commands' | 'CSS' | 'JSON';
    readonly hint: string;
    readonly file?: ProjectFile;
}

const targets = ['New Project', 'Existing Project', 'Theme'] as const;
const layouts = [
    { value: 'app', label: 'Angular app' },
    { value: 'workspace', label: 'Workspace' },
] as const;
const managers = ['pnpm', 'npm', 'yarn', 'bun'] as const;
const iconModes = [
    { value: 'lucide', label: 'Lucide' },
    { value: 'fontawesome', label: 'Font Awesome' },
    { value: 'both', label: 'Both' },
    { value: 'none', label: 'No icons' },
] as const;
const formats = [
    { value: 'css', label: 'CSS' },
    { value: 'cli', label: 'CLI JSON' },
    { value: 'settings', label: 'Settings' },
    { value: 'profile', label: 'Profile' },
] as const;
const operations = [
    { value: 'install', label: 'Install UI' },
    { value: 'recipe', label: 'Recipe' },
    { value: 'theme', label: 'Theme only' },
    { value: 'fonts', label: 'Fonts only' },
] as const;
const hints: Record<FileKind, string> = {
    recipe: 'Save iex-recipe.json in the app root. Review the plan, replace --dry-run with --apply, then install dependencies in the app.',
    profile:
        'Keep both palettes, aliases, density, motion and editor settings. Import this file into Theme Builder or the CLI.',
    css: 'Paste after your global styles. Add .dark to the root element for dark mode.',
    cli: 'Save iex-theme.json in the Angular project root. The CLI accepts 13 core tokens per color scheme.',
    settings: 'Keep your design choices and the link to reopen this preset in Create.',
    fonts: 'Paste into your global styles. Load custom fonts locally or use the system fallbacks.',
};

/**
 * Previews an export before copying or downloading it. The optional installation recipe pairs
 * confirmed design choices with the source revision and selected blocks. The choice between
 * the npm package and a local checkout affects only commands for an existing application.
 */
@Component({
    selector: 'iex-create-export',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        UiButtonComponent,
        UiControlGlyphComponent,
        UiDialogComponent,
        UiDialogContentComponent,
        UiDialogDescriptionComponent,
        UiDialogTitleComponent,
        UiDialogTriggerDirective,
    ],
    templateUrl: './create-export.component.html',
    styleUrl: './create-export.component.css',
})
export class CreateExportComponent {
    private readonly document = inject(DOCUMENT);
    protected readonly arrow = ArrowRight;
    /**
     * Committed control values determine the sample, writing direction and initial
     * color scheme of a downloaded application. Hover previews stay in the editor.
     */
    readonly design = input.required<CreateDesign>();
    /**
     * Resolved light and dark values drive the stylesheet and local font selection.
     * Supply the palettes derived from the same revision as the profile.
     */
    readonly theme = input.required<CreateTheme>();
    /**
     * Original settings for the portable JSON export. Unlike the resolved theme,
     * this document retains aliases, editor choices and the motion preference.
     */
    readonly profile = input.required<UiDesignProfile>();
    /**
     * Reopens the Create selectors from the settings file. Custom token values
     * and changes made in Typeset travel separately in the profile.
     */
    readonly shareUrl = input.required<string>();

    protected readonly targets = targets;
    protected readonly layouts = layouts;
    protected readonly managers = managers;
    protected readonly formats = formats;
    protected readonly operations = operations;
    protected readonly blocks = Object.keys(BLOCK_HASHES).map((name) => ({
        name,
        title: name.charAt(0).toUpperCase() + name.slice(1).replaceAll('-', ' '),
    }));
    protected readonly selectedBlocks = signal<readonly string[]>([]);
    protected readonly iconModes = iconModes;
    protected readonly icons = signal<IexUiIconMode>('lucide');
    protected readonly naturalDates = signal(true);
    protected readonly catalog = RECIPE_CATALOG;
    protected readonly target = signal<(typeof targets)[number]>('New Project');
    protected readonly name = signal('my-app');
    protected readonly manager = signal<ExportPlan['manager']>('pnpm');
    protected readonly checkout = signal(false);
    protected readonly layout = signal<ExportPlan['layout']>('app');
    protected readonly operation = signal<(typeof operations)[number]['value']>('install');
    protected readonly format = signal<(typeof formats)[number]['value']>('css');
    protected readonly busy = signal(false);
    protected readonly status = signal<{
        readonly result: ExportResult;
        readonly text: string;
    } | null>(null);

    protected readonly usesProject = computed(
        () =>
            this.target() === 'New Project' ||
            (this.target() === 'Existing Project' && this.operation() !== 'fonts'),
    );
    protected readonly usesRecipe = computed(
        () => this.target() === 'Existing Project' && this.operation() === 'recipe',
    );
    protected readonly showSetup = computed(
        () =>
            this.target() === 'New Project' ||
            this.usesRecipe() ||
            (this.target() === 'Existing Project' && this.operation() === 'install'),
    );
    protected readonly showManager = computed(
        () => this.target() === 'New Project' || !this.checkout() || this.operation() === 'install',
    );
    protected readonly invalid = computed(
        () => this.usesProject() && !validProjectName(this.name()),
    );
    private readonly plan = computed<ExportPlan>(() => ({
        name: this.name(),
        layout: this.layout(),
        manager: this.manager(),
        checkout: this.target() === 'Existing Project' && this.checkout(),
        design: this.design(),
        theme: this.theme(),
        profile: this.profile(),
        shareUrl: this.shareUrl(),
        blocks: this.usesRecipe() ? this.selectedBlocks() : [],
        icons: this.usesRecipe() ? this.icons() : 'lucide',
        naturalDates: this.usesRecipe() ? this.naturalDates() : true,
    }));

    protected readonly coverage = computed(() => {
        const core = new Set<string>(UI_THEME_TOKENS);
        const palette = this.theme();
        const keys = [...new Set([...Object.keys(palette.light), ...Object.keys(palette.dark)])];
        const extras = keys.filter((key) => !core.has(key));
        const design = this.design();
        const choices =
            'Heading font ' + design.fontHeading + ' · Chart ' + design.chartColor + '. ';
        switch (this.format()) {
            case 'cli':
                return {
                    summary: choices + 'Both are excluded from CLI JSON.',
                    fields: 'Excluded tokens · ' + extras.join(', '),
                };
            case 'settings':
                return {
                    summary: choices + 'Editor choices only. No CSS overrides.',
                    fields: Object.keys(design).join(', '),
                };
            case 'profile':
                return {
                    summary: choices + 'All tokens and editor settings included.',
                    fields: keys.join(', '),
                };
            case 'css':
                return {
                    summary: choices + 'Resolved tokens only. No editor choices or source aliases.',
                    fields: keys.join(', '),
                };
        }
    });

    protected readonly result = computed<ExportResult>(() => {
        const plan = this.plan();
        const operation = this.operation();
        if (!this.usesProject()) {
            const kind = this.target() === 'Theme' ? this.format() : 'fonts';
            const file = projectFile(plan, kind);
            return {
                source: file.content,
                language: file.name.endsWith('.css') ? 'CSS' : 'JSON',
                hint: hints[kind],
                file,
            };
        }
        if (this.target() === 'New Project') {
            return {
                source: this.invalid() ? '' : projectCommands(plan, 'start'),
                language: 'Commands',
                hint: 'Extract the ZIP. Run these commands from the parent folder with Node.js 24.15 or later in the 24.x line.',
            };
        }
        const location = plan.checkout
            ? 'Run from the iEX UI checkout next to your app.'
            : 'Start in the parent folder of your app.';
        const project =
            plan.layout === 'workspace' ? ' Replace web with the Angular project name.' : '';
        if (this.usesRecipe()) {
            return {
                source: this.invalid() ? '' : projectCommands(plan, 'recipe'),
                language: 'Commands',
                hint: location + ' ' + hints.recipe + project,
                file: projectFile(plan, 'recipe'),
            };
        }
        let setup = project;
        if (operation === 'theme') {
            setup = plan.checkout
                ? ' Requires an initialized iEX UI project.'
                : ` Requires an initialized project with ${UI_CLI_PACKAGE} installed.`;
        }
        return {
            source: this.invalid()
                ? ''
                : projectCommands(plan, operation === 'install' ? 'install' : 'theme'),
            language: 'Commands',
            hint: `Save iex-theme.json in the app root.${setup} ${location} For all colors and fonts, use Theme → CSS.`,
            file: projectFile(plan, 'cli'),
        };
    });

    protected readonly copyLabel = computed(() => {
        const language = this.result().language;
        return language === 'Commands' ? 'Copy commands' : 'Copy ' + language;
    });
    protected readonly downloadLabel = computed(() => {
        const file = this.result().file;
        if (!file) {
            return 'Download ZIP';
        }
        return file.name.endsWith('.css') ? 'Download CSS' : 'Download JSON';
    });

    /**
     * Rebuilds the selection in catalog order. Exporting the same set in a different click
     * order must yield the same recipe and block digests.
     */
    protected selectBlock(name: string, checked: boolean): void {
        const selected = new Set(this.selectedBlocks());
        if (checked) {
            selected.add(name);
        } else {
            selected.delete(name);
        }
        this.selectedBlocks.set(Object.keys(BLOCK_HASHES).filter((key) => selected.has(key)));
    }

    /**
     * Copies the visible code during the click event. If the browser denies access, leave the
     * text selected for manual copying.
     *
     * @param area Field containing the current commands, settings, or styles.
     */
    protected async copy(area: HTMLTextAreaElement): Promise<void> {
        const result = this.result();
        if (this.invalid()) {
            return;
        }
        try {
            const clipboard = this.document.defaultView?.navigator.clipboard;
            if (!clipboard) {
                throw new Error('Clipboard unavailable');
            }
            await clipboard.writeText(result.source);
            this.status.set({ result, text: 'Copied to clipboard.' });
        } catch {
            if (area.isConnected && this.result() === result) {
                area.focus();
                area.select();
                this.status.set({ result, text: 'Text selected. Copy it manually.' });
            }
        }
    }

    /**
     * Downloads an individual file or builds a ZIP on demand. A mode change during the import
     * cancels the pending download. Release the temporary URL after the browser handles the
     * click.
     */
    protected async download(area: HTMLTextAreaElement): Promise<void> {
        const browser = this.document.defaultView;
        if (!browser || this.invalid() || this.busy()) {
            return;
        }
        const result = this.result();
        const plan = this.plan();
        this.busy.set(true);
        try {
            let blob: Blob;
            if (result.file) {
                const type = result.file.name.endsWith('.css') ? 'text/css' : 'application/json';
                blob = new Blob([result.file.content], { type: type + ';charset=utf-8' });
            } else {
                const { starterArchive } = await import('./starter-download');
                if (!area.isConnected || this.result() !== result) {
                    return;
                }
                blob = starterArchive(plan);
            }
            const anchor = this.document.createElement('a');
            anchor.download = result.file?.name ?? plan.name + '.zip';
            const url = browser.URL.createObjectURL(blob);
            try {
                anchor.href = url;
                anchor.click();
                this.status.set({ result, text: 'Download started.' });
            } finally {
                browser.setTimeout(() => browser.URL.revokeObjectURL(url), 0);
            }
        } catch {
            this.status.set({ result, text: 'Download unavailable. Please try again.' });
        } finally {
            this.busy.set(false);
        }
    }
}

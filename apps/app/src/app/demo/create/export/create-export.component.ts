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
const formats = [
    { value: 'css', label: 'CSS' },
    { value: 'cli', label: 'CLI JSON' },
    { value: 'settings', label: 'Settings' },
] as const;
const operations = [
    { value: 'install', label: 'Install UI' },
    { value: 'theme', label: 'Theme only' },
    { value: 'fonts', label: 'Fonts only' },
] as const;
const hints: Record<FileKind, string> = {
    css: 'Paste after your global styles. Add .dark to the root element for dark mode.',
    cli: 'Save iex-theme.json in the Angular project root. The CLI accepts 13 core tokens per color scheme.',
    settings: 'Keep your design choices and the link to reopen this preset in Create.',
    fonts: 'Paste into your global styles. Load custom fonts locally or use the system fallbacks.',
};

/**
 * Opens an export dialog for confirmed settings, palettes, and the project link. Local choices
 * of structure and package manager determine the startup commands without changing editor
 * history or the shared URL.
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
    readonly design = input.required<CreateDesign>();
    readonly theme = input.required<CreateTheme>();
    readonly shareUrl = input.required<string>();

    protected readonly targets = targets;
    protected readonly layouts = layouts;
    protected readonly managers = managers;
    protected readonly formats = formats;
    protected readonly operations = operations;
    protected readonly target = signal<(typeof targets)[number]>('New Project');
    protected readonly name = signal('my-app');
    protected readonly manager = signal<ExportPlan['manager']>('pnpm');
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
    protected readonly showSetup = computed(
        () =>
            this.target() === 'New Project' ||
            (this.target() === 'Existing Project' && this.operation() === 'install'),
    );
    protected readonly invalid = computed(
        () => this.usesProject() && !validProjectName(this.name()),
    );
    private readonly plan = computed<ExportPlan>(() => ({
        name: this.name(),
        layout: this.layout(),
        manager: this.manager(),
        design: this.design(),
        theme: this.theme(),
        shareUrl: this.shareUrl(),
    }));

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
                hint: 'Extract the ZIP. In the parent folder, run these commands with Node.js 24.',
            };
        }
        return {
            source: this.invalid()
                ? ''
                : projectCommands(plan, operation === 'install' ? 'install' : 'theme'),
            language: 'Commands',
            hint: 'Save iex-theme.json in your app root. Run from the iEX UI checkout next to your app. For all colors and fonts, use Theme → CSS.',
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

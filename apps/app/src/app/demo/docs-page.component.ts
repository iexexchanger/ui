import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { UiIconComponent } from '@ui/utils';
import {
    ArrowRight,
    ChevronLeft,
    ChevronRight,
    Info,
    Layers,
    Monitor,
    Moon,
    SunMedium,
} from '@lucide/icons';
import { ThemeService } from '@ui/core/theme';
import { CATALOG, DOC_LINKS } from './catalog';
import { AiGuideComponent } from './ai-guide.component';
import { AI_GUIDES } from './navigation';
import {
    UI_CLI_INSTALL,
    UI_CLI_ONCE,
    UI_CLI_RUNNER,
    UI_MANAGERS,
    type UiPackageManager,
} from './cli-package';
import {
    UiTabsComponent,
    UiTabsContentComponent,
    UiTabsListComponent,
    UiTabsTriggerComponent,
} from '@ui/components/tabs';
import { CodeBlockComponent } from './code-block.component';
import { TableOfContentsComponent, type TableOfContentsEntry } from './table-of-contents.component';

const PAGES = {
    introduction: {
        title: 'Introduction',
        description:
            'Explore accessible Angular components, try the live examples and inspect the source behind each one.',
        toc: [
            { id: 'open-code', title: 'How iEX UI works' },
            { id: 'composition', title: 'Composition' },
            { id: 'design-system', title: 'Design System' },
            { id: 'get-started', title: 'Get Started' },
        ],
    },
    installation: {
        title: 'Installation',
        description:
            'Set up iEX UI in your Angular application and add only the components you need.',
        toc: [
            { id: 'requirements', title: 'Requirements' },
            { id: 'run-once', title: 'Run once' },
            { id: 'install-cli', title: 'Install the CLI' },
            { id: 'initialize', title: 'Use Button' },
            { id: 'add-components', title: 'Add components' },
            { id: 'plugins', title: 'Plugins and integrations' },
            { id: 'import-prefix', title: 'Import prefix' },
            { id: 'styles', title: 'Styles' },
            { id: 'hydration', title: 'Server rendering' },
            { id: 'adaptive-controls', title: 'Adaptive controls' },
            { id: 'responsive-layout', title: 'Responsive layout' },
            { id: 'mobile-host', title: 'Embedded browsers' },
            { id: 'devices', title: 'Test a device' },
        ],
    },
    theming: {
        title: 'Theming',
        description:
            'A consistent visual language built on semantic tokens, CSS variables and Tailwind CSS 4.',
        toc: [
            { id: 'preview-theme', title: 'Preview' },
            { id: 'tokens', title: 'Semantic Tokens' },
            { id: 'dark-mode', title: 'Dark Mode' },
            { id: 'customization', title: 'Customization' },
        ],
    },
    mcp: {
        ...AI_GUIDES.mcp,
        toc: [
            { id: 'local-server', title: 'Local server' },
            { id: 'client-config', title: 'Configure a client' },
            { id: 'tools-and-prompts', title: 'Tools, resources and prompts' },
            { id: 'check-tools', title: 'Check the connection' },
        ],
    },
    skills: {
        ...AI_GUIDES.skills,
        toc: [
            { id: 'install-skill', title: 'Install the skill' },
            { id: 'local-skill', title: 'Use the installed CLI' },
            { id: 'try-skill', title: 'Try a request' },
        ],
    },
    registry: {
        ...AI_GUIDES.registry,
        toc: [
            { id: 'local-catalog', title: 'Local catalog' },
            { id: 'static-catalog', title: 'Static registry' },
            { id: 'connect-client', title: 'Connect a client' },
        ],
    },
    llms: {
        ...AI_GUIDES.llms,
        toc: [
            { id: 'index', title: 'Find the right guide' },
            { id: 'component-reference', title: 'Read a component API' },
            { id: 'full-reference', title: 'Full reference' },
        ],
    },
    cli: {
        title: 'CLI and Registry',
        description:
            'Discover, install and update components as source code. Keep full control of your interface.',
        toc: [
            { id: 'discover', title: 'Discover' },
            { id: 'install', title: 'Install' },
            { id: 'workspace', title: 'Angular workspace' },
            { id: 'registry', title: 'Registry' },
            { id: 'project-recipes', title: 'Recipes and blocks' },
            { id: 'review-updates', title: 'Review updates' },
            { id: 'assistant', title: 'Assistant tools' },
            { id: 'validate', title: 'Validate' },
        ],
    },
} as const;

type PageName = keyof typeof PAGES;

/** Follow the sidebar order for guides, excluding catalog and demo links. */
const GUIDES = DOC_LINKS.filter((entry) => entry.path.startsWith('/docs/'));
/**
 * Accepts known documentation pages so an unknown route can fall back to a supported page.
 *
 * @param value Page parameter from Angular Router.
 * @returns Whether the value names a public documentation section.
 */
function isPageName(value: string | null): value is PageName {
    return value !== null && Object.hasOwn(PAGES, value);
}

/**
 * Pair each launcher with its own dependency install command. The CLI edits package.json
 * and leaves the consuming application's lockfile to its package manager.
 *
 * @param manager Package manager used by the Angular workspace.
 * @returns Commands for either a one-off request or a locally installed CLI.
 */
function setupCommands(manager: UiPackageManager): {
    manager: UiPackageManager;
    once: string;
    local: string;
} {
    const cli = UI_CLI_RUNNER[manager];
    const once = UI_CLI_ONCE[manager];
    const install = manager + ' install';
    return {
        manager,
        once: [
            once + ' init --preset graphite',
            once + ' add button dialog select --save-base',
            install,
        ].join('\n'),
        local: [
            UI_CLI_INSTALL[manager],
            cli + ' init --preset graphite --dry-run',
            cli + ' init --preset graphite',
            install,
            cli + ' add button dialog select --save-base --dry-run',
            cli + ' add button dialog select --save-base',
            install,
        ].join('\n'),
    };
}

/**
 * Displays installation, theming, CLI and AI guides with a route-specific outline.
 * The public guides distinguish one-off commands from a project-local installation.
 * Keep all package managers available in the server-rendered reference.
 */
@Component({
    selector: 'iex-docs-page',
    imports: [
        RouterLink,
        AiGuideComponent,
        UiTabsComponent,
        UiTabsListComponent,
        UiTabsTriggerComponent,
        UiTabsContentComponent,
        CodeBlockComponent,
        TableOfContentsComponent,
        UiIconComponent,
    ],
    templateUrl: './docs-page.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocsPageComponent {
    private readonly route = inject(ActivatedRoute);
    private readonly title = inject(Title);
    private readonly parameters = toSignal(this.route.paramMap, {
        initialValue: this.route.snapshot.paramMap,
    });
    protected readonly name = computed<PageName>(() => {
        const name = this.parameters().get('page');
        return isPageName(name) ? name : 'introduction';
    });
    protected readonly aiGuide = computed(() => {
        const name = this.name();
        if (name === 'mcp' || name === 'skills' || name === 'registry' || name === 'llms') {
            return name;
        }
        return null;
    });
    protected readonly page = computed(() => PAGES[this.name()]);
    private readonly pageIndex = computed(() =>
        GUIDES.findIndex((entry) => entry.path === '/docs/' + this.name()),
    );
    protected readonly previous = computed(() => GUIDES[this.pageIndex() - 1]);
    protected readonly next = computed(() => GUIDES[this.pageIndex() + 1]);
    protected readonly toc = computed<readonly TableOfContentsEntry[]>(() => this.page().toc);
    protected readonly count = CATALOG.length;
    protected readonly theme = inject(ThemeService);
    protected readonly icons = {
        arrow: ArrowRight,
        previous: ChevronLeft,
        next: ChevronRight,
        info: Info,
        layers: Layers,
    };
    protected readonly themeModes = [
        { value: 'light', label: 'Light', icon: SunMedium },
        { value: 'dark', label: 'Dark', icon: Moon },
        { value: 'system', label: 'System', icon: Monitor },
    ] as const;
    protected readonly tokenColors = [
        'background',
        'foreground',
        'primary',
        'secondary',
        'muted',
        'border',
    ];
    protected readonly setup = UI_MANAGERS.map(setupCommands);
    protected readonly commands = {
        alert: UI_CLI_ONCE.npm + ' add alert',
        adaptiveInstall:
            'pnpm exec iex-ui add drawer select combobox --dry-run\npnpm exec iex-ui add drawer select combobox\npnpm install',
        adaptive: `import { provideUi } from '@ui/components/drawer';

export const appConfig = {
    providers: [
        provideUi({
            adaptive: { breakpoint: 768 },
            layout: { mobile: 640, desktop: 1024 },
        }),
    ],
};`,
        adaptiveColumns: `import type { UiDataTableColumn } from '@ui/components/data-table';

type RecordRow = { name: string; status: string; reference: string };

const columns: readonly UiDataTableColumn<RecordRow>[] = [
    { id: 'name', header: 'Name', mobileRole: 'title', priority: 1, value: row => row.name },
    { id: 'status', header: 'Status', mobileRole: 'badge', priority: 2, value: row => row.status },
    { id: 'ref', header: 'Reference', mobileRole: 'details', value: row => row.reference },
];`,
        adaptiveForm: `<form uiAdaptiveForm>
    <ui-form-step heading="Address">
        <label>Street <input name="street" autocomplete="street-address" required /></label>
        <label>City <input name="city" autocomplete="address-level2" required /></label>
    </ui-form-step>
    <ui-form-step heading="Delivery">
        <label>Instructions <textarea name="instructions"></textarea></label>
    </ui-form-step>
    <button type="submit" uiFormActions>Save address</button>
</form>`,
        hostInstall: 'pnpm exec iex-ui add drawer mobile-host\npnpm install',
        mobileHost: `import { provideUi } from '@ui/components/drawer';
import { webViewHost } from '@ui/integrations/mobile-host';

export const providers = [provideUi({ host: () => webViewHost() })];`,
        hydration: `import type { ApplicationConfig } from '@angular/core';
import {
    provideClientHydration,
    withEventReplay,
    withI18nSupport,
} from '@angular/platform-browser';

export const appConfig: ApplicationConfig = {
    providers: [
        provideClientHydration(withEventReplay(), withI18nSupport()),
    ],
};`,
        adaptiveViewport: '<meta name="viewport" content="width=device-width, initial-scale=1" />',
        projectRecipe:
            'pnpm exec iex-ui recipe iex-recipe.json\npnpm exec iex-ui recipe iex-recipe.json --apply\npnpm exec iex-ui blocks list',
        review: 'pnpm exec iex-ui outdated --json\npnpm exec iex-ui update --merge\npnpm exec iex-ui update --merge --backup --apply',
        assistant: 'pnpm exec iex-ui info --json\npnpm exec iex-ui skill',
        button: `import { Component } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';

/**
 * Renders a native button with iEX UI styles in a standalone Angular view.
 */
@Component({
    selector: 'app-save',
    imports: [UiButtonComponent],
    template: '<button uiButton type="button">Save</button>',
})
export class SaveComponent {}`,
        editor: [
            'pnpm exec iex-ui add form-select-editor --dry-run',
            'pnpm exec iex-ui add form-select-editor --save-base',
            'pnpm install',
        ].join('\n'),
        editorProvider: [
            "import type { ApplicationConfig } from '@angular/core';",
            "import { provideUiSelectEditor } from '@ui/integrations/form-editors/select';",
            '',
            'export const appConfig: ApplicationConfig = {',
            '    providers: [provideUiSelectEditor()],',
            '};',
        ].join('\n'),
        add: 'pnpm exec iex-ui add button input card --dry-run\npnpm exec iex-ui add button input card\npnpm install',
        importPrefix: '{\n  "importPrefix": "@iexui"\n}',
        applyPrefix: 'pnpm exec iex-ui init --dry-run\npnpm exec iex-ui init\npnpm install',
        customImport: "import { UiButtonComponent } from '@iexui/components/button';",
        moveImports: 'pnpm exec iex-ui codemod src/app/app.ts --from-prefix @ui --dry-run',
        styles: '@import "tailwindcss";\n@import "./ui/styles/foundation.css";\n\n@source "./ui";',
        tokens: ':root {\n    --background: #ffffff;\n    --foreground: #0a0a0a;\n    --primary: #171717;\n    --primary-foreground: #fafafa;\n    --radius: 0.625rem;\n}',
        theme: "import { provideTheme, ThemeService } from '@ui/core/theme';\n\n// In your application providers:\nprovideTheme({ initialMode: 'light' });\n\n// In a component:\nreadonly theme = inject(ThemeService);\n\n// Choose light, dark or system:\nthis.theme.setMode('system');",
        discover:
            'pnpm exec iex-ui list\npnpm exec iex-ui search autocomplete\npnpm exec iex-ui view combobox\npnpm exec iex-ui compare native-select select combobox --json\npnpm exec iex-ui blocks list',
        registry:
            'pnpm exec iex-ui registry health @iex-ui\npnpm exec iex-ui add @iex-ui/button --dry-run\npnpm exec iex-ui analyze select date-picker --json\npnpm exec iex-ui duplicates --json',
        themeTools: 'pnpm exec iex-ui theme list\npnpm exec iex-ui theme apply teal --dry-run',
        validate:
            'pnpm exec iex-ui doctor\npnpm exec iex-ui outdated --json\npnpm exec iex-ui validate',
        workspace:
            'pnpm exec iex-ui init --cwd . --template angular-workspace --project web --dry-run',
    };
    /**
     * Keeps the browser tab title in sync with the selected guide. Angular disposes of the
     * effect when the component is destroyed.
     */
    constructor() {
        effect(() => this.title.setTitle(`${this.page().title} — iEX UI`));
    }
}

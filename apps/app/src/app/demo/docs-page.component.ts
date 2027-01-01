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
import { CodeBlockComponent } from './code-block.component';
import { TableOfContentsComponent, type TableOfContentsEntry } from './table-of-contents.component';

const PAGES = {
    introduction: {
        title: 'Introduction',
        description:
            'Explore accessible Angular components, try the live examples and inspect the source behind each one.',
        toc: [
            { id: 'open-code', title: 'Open Code' },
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
            { id: 'archive', title: 'Install from an archive' },
            { id: 'initialize', title: 'Initialize' },
            { id: 'add-components', title: 'Add Components' },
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
 * Displays installation, theming and CLI guides with a route-specific outline. The archive
 * examples run in a consumer application. Checkout commands name their target explicitly.
 * The setup guide distinguishes installation steps from permission to use the sources.
 */
@Component({
    selector: 'iex-docs-page',
    imports: [RouterLink, CodeBlockComponent, TableOfContentsComponent, UiIconComponent],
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
    protected readonly commands = {
        adaptiveInstall:
            'pnpm run cli add drawer select combobox --cwd ../my-angular-app --dry-run\npnpm run cli add drawer select combobox --cwd ../my-angular-app',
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
        hostInstall: 'pnpm run cli add drawer mobile-host --cwd ../my-angular-app',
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
        archive:
            'pnpm add -D ./iex-ui.tgz\npnpm exec iex-ui init --preset graphite --dry-run\npnpm exec iex-ui init --preset graphite\npnpm exec iex-ui add button dialog select --save-base\npnpm install',
        projectRecipe:
            'pnpm exec iex-ui recipe iex-recipe.json\npnpm exec iex-ui recipe iex-recipe.json --apply\npnpm exec iex-ui blocks list',
        review: 'pnpm exec iex-ui outdated --json\npnpm exec iex-ui update --merge\npnpm exec iex-ui update --merge --backup --apply',
        assistant: 'pnpm exec iex-ui info --json\npnpm exec iex-ui skill',
        install:
            'pnpm install --lockfile-only --ignore-scripts\npnpm install --frozen-lockfile\npnpm run cli init --cwd ../my-angular-app --dry-run\npnpm run cli init --cwd ../my-angular-app',
        add: 'pnpm run cli add button input card --cwd ../my-angular-app --dry-run\npnpm run cli add button input card --cwd ../my-angular-app',
        importPrefix: '{\n  "importPrefix": "@iexui"\n}',
        applyPrefix:
            'pnpm run cli init --cwd ../my-angular-app --dry-run\npnpm run cli init --cwd ../my-angular-app',
        customImport: "import { UiButtonComponent } from '@iexui/components/button';",
        moveImports:
            'pnpm run cli codemod src/app/app.ts --from-prefix @ui --cwd ../my-angular-app --dry-run',
        styles: '@import "tailwindcss";\n@import "./ui/styles/foundation.css";\n\n@source "./ui";',
        tokens: ':root {\n    --background: #ffffff;\n    --foreground: #0a0a0a;\n    --primary: #171717;\n    --primary-foreground: #fafafa;\n    --radius: 0.625rem;\n}',
        theme: "import { provideTheme, ThemeService } from '@ui/core/theme';\n\n// In your application providers:\nprovideTheme({ initialMode: 'light' });\n\n// In a component:\nreadonly theme = inject(ThemeService);\n\n// Choose light, dark or system:\nthis.theme.setMode('system');",
        discover:
            'pnpm run cli list\npnpm run cli search autocomplete\npnpm run cli view combobox\npnpm run cli compare native-select select combobox --json\npnpm run cli blocks list',
        registry:
            'pnpm run cli registry health @iex-ui\npnpm run cli add @iex-ui/button --cwd ../my-angular-app --dry-run\npnpm run cli analyze select date-picker --json\npnpm run cli duplicates --json',
        themeTools:
            'pnpm run cli theme list\npnpm run cli theme apply teal --cwd ../my-angular-app --dry-run',
        validate:
            'pnpm run cli doctor --cwd ../my-angular-app\npnpm run cli outdated --cwd ../my-angular-app --json\npnpm run cli validate\npnpm run registry:check\npnpm run registry:validate',
        workspace:
            'pnpm run cli init --cwd ../my-angular-workspace --template angular-workspace --project web --dry-run',
    };
    /**
     * Keeps the browser tab title in sync with the selected guide. Angular disposes of the
     * effect when the component is destroyed.
     */
    constructor() {
        effect(() => this.title.setTitle(`${this.page().title} — iEX UI`));
    }
}

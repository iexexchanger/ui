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
            'Accessible Angular components you can copy into your project, customize and maintain alongside your application.',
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
            { id: 'initialize', title: 'Initialize' },
            { id: 'add-components', title: 'Add Components' },
            { id: 'styles', title: 'Styles' },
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
 * Displays guides to installation, theming, and the Angular CLI workflow. The route parameter
 * drives the title, table of contents, and adjacent article links. The theme switcher uses the
 * site theme.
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
        install:
            'pnpm install --lockfile-only --ignore-scripts\npnpm install --frozen-lockfile\npnpm run cli init --cwd ../my-angular-app --dry-run\npnpm run cli init --cwd ../my-angular-app',
        add: 'pnpm run cli add button input card --cwd ../my-angular-app --dry-run\npnpm run cli add button input card --cwd ../my-angular-app',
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

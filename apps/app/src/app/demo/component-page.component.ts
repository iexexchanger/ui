import { NgComponentOutlet, NgTemplateOutlet, ViewportScroller } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    afterRenderEffect,
    effect,
    inject,
    linkedSignal,
    signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { Observable, catchError, combineLatest, defer, map, of, startWith, switchMap } from 'rxjs';
import { UiLabelDirective } from '@ui/components/label';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import type { UiSelectValue } from '@ui/components/select';
import { UiIconComponent } from '@ui/utils';
import {
    ArrowLeft,
    ArrowRight,
    ArrowRightLeft,
    BookOpen,
    ChevronLeft,
    ChevronRight,
    Smartphone,
    Terminal,
} from '@lucide/icons';
import { INSTALLATION } from '../installation.generated';
import { CATALOG, DEMO_SECTIONS, findComponent } from './catalog';
import { CodeBlockComponent } from './code-block.component';
import { ComponentCapabilitiesComponent } from './component-capabilities.component';
import { FieldStatePreviewComponent } from './field-state-preview.component';
import { FIELD_STATES, fieldExample, type FieldState } from './field-state';
import { DevicePreviewComponent } from './device-preview.component';
import { ComponentPreviewComponent } from './component-preview.component';
import { DemoAssetsService } from './demo-assets.service';
import { ExampleEditorComponent } from './example-editor.component';
import { ExamplePageContext } from './example-page-context';
import { KEYBOARD_GUIDES } from './keyboard-guides';
import { TableOfContentsComponent } from './table-of-contents.component';
import { COMPONENT_EXAMPLE_LOADERS } from './examples/example-loaders';

interface LoadState<T> {
    readonly status: 'idle' | 'loading' | 'ready' | 'error';
    readonly value: T | null;
}

/** Shared loading states for API data, lazy examples, and full source files. */
function loadingState<T>(request: Observable<T>): Observable<LoadState<T>> {
    return request.pipe(
        map((value): LoadState<T> => ({ status: 'ready', value })),
        startWith<LoadState<T>>({ status: 'loading', value: null }),
        catchError(() => of<LoadState<T>>({ status: 'error', value: null })),
    );
}

const PACKAGE_MANAGERS = {
    npm: 'npm run cli --',
    pnpm: 'pnpm run cli',
    yarn: 'yarn cli',
    bun: 'bun run cli',
} as const;

/**
 * Aligns inline templates for display and copying. The generator already trims the first line.
 * Remove only the common indent from later lines to preserve nesting.
 *
 * @param source Example HTML extracted from source.
 * @returns Template without the surrounding TypeScript indentation.
 */
function alignExampleTemplate(source: string): string {
    const [first, ...lines] = source.split('\n');
    let indent = Infinity;
    for (const line of lines) {
        const content = line.trimStart();
        if (content) {
            indent = Math.min(indent, line.length - content.length);
        }
    }
    if (!Number.isFinite(indent) || !indent) {
        return source;
    }
    return [first, ...lines.map((line) => line.slice(indent))].join('\n');
}

/**
 * Displays documentation and a live example for the selected component family. Changing width,
 * direction, or source view preserves form state. Each file keeps its own draft until the user
 * switches families. The Input explorer derives both code tabs from the selected scenario.
 * Keyboard hints include relevant native selection and input commands. The
 * table of contents can reveal a hidden preview by its anchor. Separate loaders keep unrelated
 * forms and handlers out of the page. On navigation, switchMap cancels stale requests and
 * toSignal handles subscription cleanup. The route owns the preview controls and API table
 * styles so the server can render both without loading those rules on unrelated pages.
 */
@Component({
    selector: 'iex-component-page',
    imports: [
        DevicePreviewComponent,
        RouterLink,
        NgComponentOutlet,
        NgTemplateOutlet,
        UiIconComponent,
        UiLabelDirective,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
        CodeBlockComponent,
        ExampleEditorComponent,
        ComponentPreviewComponent,
        ComponentCapabilitiesComponent,
        FieldStatePreviewComponent,
        TableOfContentsComponent,
    ],
    providers: [ExamplePageContext],
    templateUrl: './component-page.component.html',
    styleUrl: './component-page.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComponentPageComponent {
    private readonly route = inject(ActivatedRoute);
    private readonly title = inject(Title);
    private readonly scroller = inject(ViewportScroller);
    private readonly assets = inject(DemoAssetsService);
    private readonly exampleLoaders = inject(COMPONENT_EXAMPLE_LOADERS);
    private readonly parameters = toSignal(this.route.paramMap, {
        initialValue: this.route.snapshot.paramMap,
    });
    protected readonly fragment = toSignal(this.route.fragment, {
        initialValue: this.route.snapshot.fragment,
    });
    private readonly referenceRetry = signal(0);
    private readonly examplesRetry = signal(0);
    private readonly sourceRetry = signal(0);

    protected readonly entry = computed(() => findComponent(this.parameters().get('component')));
    protected readonly category = computed(() =>
        DEMO_SECTIONS.find((section) => section.path === this.entry()?.section),
    );
    protected readonly installation = computed(() => INSTALLATION[this.entry()?.name ?? '']);
    protected readonly related = computed(() =>
        (this.entry()?.alternatives ?? []).flatMap((name) => {
            const component = findComponent(name);
            return component ? [component] : [];
        }),
    );
    /** Reset the local width and direction when the component family changes. */
    protected readonly devices = linkedSignal({ source: this.entry, computation: () => false });
    protected readonly compact = linkedSignal({ source: this.entry, computation: () => false });
    protected readonly rtl = linkedSignal({ source: this.entry, computation: () => false });
    // The router reuses this page. The new family must see a closed source panel on its first
    // subscription, before scheduling any requests.
    protected readonly expanded = linkedSignal({ source: this.entry, computation: () => false });
    protected readonly sourceTab = linkedSignal({
        source: this.entry,
        computation: (): 'template' | 'typescript' => 'template',
    });
    protected readonly fieldOptions = [
        { value: 'default', label: 'Default' },
        ...FIELD_STATES.map(
            /**
             * Keep the visible options in the same order as the exported field examples.
             */
            (state: FieldState): { value: string; label: string } => ({
                value: state.id,
                label: state.label,
            }),
        ),
    ];
    protected readonly sample = linkedSignal({
        source: this.entry,
        computation: (): FieldState | null => null,
    });
    protected readonly fieldCode = computed(() => {
        const sample = this.sample();
        return sample ? fieldExample(sample) : null;
    });
    protected readonly templateDraft = linkedSignal({
        source: this.entry,
        computation: (): string | null => null,
    });
    protected readonly typescriptDraft = linkedSignal({
        source: this.entry,
        computation: (): string | null => null,
    });
    protected readonly installationMode = linkedSignal({
        source: this.entry,
        computation: (): 'command' | 'manual' => 'command',
    });
    protected readonly manager = signal<keyof typeof PACKAGE_MANAGERS>('pnpm');
    protected readonly managers = ['pnpm', 'npm', 'yarn', 'bun'] as const;

    protected readonly referenceState = toSignal(
        combineLatest([this.route.paramMap, toObservable(this.referenceRetry)]).pipe(
            switchMap(([parameters]) => {
                const entry = findComponent(parameters.get('component'));
                return entry
                    ? loadingState(this.assets.reference(entry.name))
                    : of({ status: 'idle' as const, value: null });
            }),
        ),
        { initialValue: { status: 'loading' as const, value: null } },
    );
    protected readonly current = computed(() => this.referenceState().value);
    protected readonly keyboardGuide = computed(() =>
        KEYBOARD_GUIDES.get(this.current()?.name ?? ''),
    );
    protected readonly hasPreview = computed(() => this.current()?.preview != null);
    protected readonly previewCode = computed(() => {
        const fieldCode = this.fieldCode();
        if (fieldCode) return fieldCode.template;
        const doc = this.current();
        return doc?.preview ?? alignExampleTemplate(doc?.example ?? '');
    });

    /**
     * Fetch API data and the example module in parallel. Starting the import with defer turns
     * synchronous exceptions into the same retryable state as rejected imports and keeps the
     * navigation stream alive.
     */
    protected readonly exampleState = toSignal(
        combineLatest([this.route.paramMap, toObservable(this.examplesRetry)]).pipe(
            switchMap(([parameters]) => {
                const entry = findComponent(parameters.get('component'));
                const load = entry ? this.exampleLoaders[entry.name] : undefined;
                return load
                    ? loadingState(defer(load))
                    : of({ status: 'idle' as const, value: null });
            }),
        ),
        { initialValue: { status: 'loading' as const, value: null } },
    );
    protected readonly exampleComponent = computed(() => this.exampleState().value);

    /**
     * Load TypeScript source separately from the JavaScript bundle. Closing the panel or
     * changing tabs or routes cancels pending loads. Reuse successful responses from the cache.
     */
    private readonly sourceSelection = computed(() => ({
        name: this.entry()?.name,
        visible: !this.sample() && this.expanded() && this.sourceTab() === 'typescript',
        retry: this.sourceRetry(),
    }));
    protected readonly sourceState = toSignal(
        toObservable(this.sourceSelection).pipe(
            switchMap(({ name, visible }) =>
                name && visible
                    ? loadingState(this.assets.source(name))
                    : of({ status: 'idle' as const, value: null }),
            ),
        ),
        { initialValue: { status: 'idle' as const, value: null } },
    );

    private readonly catalogIndex = computed(() =>
        CATALOG.findIndex((entry) => entry.name === this.entry()?.name),
    );
    protected readonly previous = computed(() => CATALOG[this.catalogIndex() - 1]);
    protected readonly next = computed(() => CATALOG[this.catalogIndex() + 1]);
    protected readonly command = computed(
        () => `${PACKAGE_MANAGERS[this.manager()]} add ${this.entry()?.name ?? ''}`,
    );
    protected readonly importsCode = computed(() => {
        const doc = this.current();
        if (!doc) {
            return '';
        }
        const names = doc.parts.map((part) => part.name);
        const bindings =
            names.length === 1 ? names[0] : `\n${names.map((name) => `    ${name},`).join('\n')}\n`;
        return `import { ${bindings} } from '@ui/components/${doc.name}';`;
    });
    protected readonly commandIcon = Terminal;
    protected readonly manualIcon = BookOpen;
    protected readonly previousIcon = ChevronLeft;
    protected readonly followingIcon = ChevronRight;
    protected readonly mobileIcon = Smartphone;
    protected readonly directionIcon = ArrowRightLeft;
    protected readonly backIcon = ArrowLeft;
    protected readonly nextIcon = ArrowRight;
    /**
     * Match the links to the section order. A family's only live example appears in the preview
     * before installation instructions.
     */
    protected readonly toc = computed(() => {
        const examples = { id: 'examples', title: 'Examples' };
        const setup = [
            { id: 'installation', title: 'Installation' },
            { id: 'usage', title: 'Usage' },
        ];
        const sections = this.hasPreview() ? [...setup, examples] : [examples, ...setup];
        return [
            { id: 'preview', title: 'Preview' },
            ...sections,
            { id: 'keyboard', title: 'Keyboard' },
            { id: 'api-reference', title: 'API Reference' },
        ];
    });

    /**
     * Updates the page title and scrolls to the fragment once the description and example load,
     * including on direct visits.
     */
    constructor() {
        effect(() =>
            this.title.setTitle(`${this.entry()?.title ?? 'Component not found'} — iEX UI`),
        );
        effect(() => this.revealExample(this.fragment()));
        afterRenderEffect(() => {
            // Angular may follow #api-reference before the HTTP response arrives. Scroll again
            // once the example and its DOM are ready so late content cannot push the target out
            // of view.
            const fragment = this.fragment();
            if (fragment && this.current() && this.exampleState().status !== 'loading') {
                this.scroller.scrollToAnchor(fragment);
            }
        });
    }

    /**
     * Reveals the requested section on history navigation or when the user selects the current
     * anchor again and the router emits no new fragment.
     *
     * @param fragment URL fragment or anchor selected in the table of contents.
     */
    protected revealExample(fragment: string | null): void {
        if (fragment === 'preview' || (fragment === 'examples' && !this.hasPreview())) {
            this.expanded.set(false);
        }
    }

    /**
     * Resolves the selection against the trusted fixture list. Prevent replacing a modified
     * code sample while either editor still has an unsaved draft.
     * @param id The field identifier, or the default option to restore the full example.
     */
    protected selectSample(id: UiSelectValue): void {
        if (this.templateDraft() !== null || this.typescriptDraft() !== null) return;
        if (id === 'default') {
            this.sample.set(null);
            return;
        }
        for (const state of FIELD_STATES) {
            if (state.id === id) {
                this.sample.set(state);
                return;
            }
        }
    }

    /**
     * Loads the full source only when the user opens the TypeScript tab.
     */
    protected showTypeScript(): void {
        this.sourceTab.set('typescript');
    }

    protected retryReference(): void {
        this.referenceRetry.update((attempt) => attempt + 1);
    }

    protected retryExamples(): void {
        this.examplesRetry.update((attempt) => attempt + 1);
    }

    protected retrySource(): void {
        this.sourceRetry.update((attempt) => attempt + 1);
    }
}

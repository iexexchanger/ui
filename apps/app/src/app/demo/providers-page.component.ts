import { NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    Injector,
    afterNextRender,
    computed,
    inject,
    signal,
    viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiButtonComponent } from '@ui/components/button';
import { provideUi } from '@ui/components/drawer';
import { UiInputDirective } from '@ui/components/input';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
    type UiSelectValue,
} from '@ui/components/select';
import { UiPreferencesDirective } from '@ui/core/behavior';
import { PROFILE_EXAMPLES, PROVIDERS } from '../provider-reference.generated';
import { CodeBlockComponent } from './code-block.component';
import { PageFragmentDirective } from './page-fragment.directive';
import { PROVIDER_PROFILES } from './provider-profiles';
import { TableOfContentsComponent } from './table-of-contents.component';

const descriptions = {
    Desktop: 'Keep Select anchored to its trigger, even in a narrow column.',
    Mobile: 'Open Select in a bottom drawer and give touch controls more space.',
    Tablet: 'Use a drawer below 480 CSS pixels of container width. Wider panels still need enough vertical space.',
    Editor: 'Use Russian library labels and adapt to the editor width. The host supplies action handlers and approves draft fields.',
    WebView:
        'Use the full screen for Select. The optional mobile host adapter can also handle native back events.',
} satisfies Record<keyof typeof PROVIDER_PROFILES, string>;

/**
 * Keep each preview policy inside a child injector. The selection lives on the page so a new
 * embedded view can use a different policy without resetting the user's choice.
 */
@Component({
    selector: 'iex-providers-page',
    imports: [
        CodeBlockComponent,
        NgTemplateOutlet,
        PageFragmentDirective,
        RouterLink,
        TableOfContentsComponent,
        UiButtonComponent,
        UiInputDirective,
        UiPreferencesDirective,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    templateUrl: './providers-page.component.html',
    styleUrl: './providers-page.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProvidersPageComponent {
    private readonly parent = inject(Injector);
    private readonly search = viewChild.required<ElementRef<HTMLInputElement>>('search');

    protected readonly profiles = PROFILE_EXAMPLES.map(({ name, code }) => ({
        name,
        code,
        description: descriptions[name],
        injector: Injector.create({
            parent: this.parent,
            providers: provideUi(PROVIDER_PROFILES[name]),
        }),
    }));
    protected readonly profile = signal(this.profiles[0]);
    protected readonly zone = signal<UiSelectValue>('tokyo');
    protected readonly query = signal('');
    protected readonly matches = computed(() => {
        const term = this.query().trim().toLowerCase();
        return PROVIDERS.filter((provider) =>
            [
                provider.signature,
                provider.description,
                provider.code,
                ...provider.options.map((option) => option.name + ' ' + option.type),
            ].some((value) => value.toLowerCase().includes(term)),
        );
    });

    protected readonly toc = [
        { id: 'setup', title: 'Application setup' },
        { id: 'profiles', title: 'Try a profile' },
        { id: 'editing', title: 'Editor settings' },
        { id: 'scope', title: 'Local overrides' },
        { id: 'reference', title: 'Provider reference' },
    ];
    protected readonly setup = `import type { ApplicationConfig } from '@angular/core';
import { provideUi } from '@ui/components/drawer';

export const appConfig: ApplicationConfig = {
    providers: [provideUi()],
};`;
    protected readonly local = `import { provideUiAdaptiveControls } from '@ui/components/drawer';
import { provideUiButtonDefaults } from '@ui/components/button';

export const editorProviders = [
    provideUiAdaptiveControls({
        widthSource: 'container',
        families: { select: 'drawer', menu: 'anchored' },
    }),
    provideUiButtonDefaults({ size: 'sm' }, 'editor'),
];`;

    /**
     * Restore hidden entries before the browser follows a direct link to a provider.
     */
    protected clearSearch(): void {
        this.search().nativeElement.value = '';
        this.query.set('');
    }

    /**
     * Respect input entered before hydration and dispose of host listeners when leaving the guide.
     */
    constructor() {
        afterNextRender(() => this.query.set(this.search().nativeElement.value));
        inject(DestroyRef).onDestroy(() => {
            for (const profile of this.profiles) profile.injector.destroy();
        });
    }
}

import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterNextRender,
    computed,
    inject,
    output,
    signal,
} from '@angular/core';
import { createCatalogSearch } from '@iexexchanger/iex-ui-schema';
import {
    UiCommandComponent,
    UiCommandInputComponent,
    UiCommandListComponent,
    UiCommandItemComponent,
    UiCommandEmptyComponent,
    UiCommandGroupComponent,
} from '@ui/components/command';
import { DESIGN_LINKS, DOC_LINKS } from './catalog';
import { COMPONENT_ICONS, GUIDE_ICONS } from './icons';
import { searchCatalogGroups } from './catalog-search';

/**
 * Loads the command palette on first use. Search shares the CLI index and reuses the catalog
 * icons without loading another renderer. Only matches and their groups enter the DOM.
 */
@Component({
    selector: 'iex-catalog-search',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'contents' },
    imports: [
        UiCommandComponent,
        UiCommandInputComponent,
        UiCommandListComponent,
        UiCommandItemComponent,
        UiCommandEmptyComponent,
        UiCommandGroupComponent,
    ],
    template: `
        <ui-command class="demo-command" [(search)]="query" [shouldFilter]="false">
            <ui-command-input
                placeholder="Search components or sections..."
                aria-label="Search documentation"
            />
            <ui-command-list class="demo-command-list">
                <ui-command-empty text="No results found. Try another name." />
                @if (pages().length) {
                    <ui-command-group heading="Pages">
                        @for (doc of pages(); track doc.path) {
                            <ui-command-item
                                [value]="doc.title"
                                (selected)="navigate.emit(doc.path)"
                            >
                                <svg class="demo-icon" viewBox="0 0 24 24" aria-hidden="true">
                                    <path [attr.d]="pageIcons[doc.path]" />
                                </svg>
                                {{ doc.title }}
                            </ui-command-item>
                        }
                    </ui-command-group>
                }
                @for (group of groups(); track group.path) {
                    <ui-command-group [heading]="group.title">
                        @for (entry of group.components; track entry.name) {
                            <ui-command-item
                                [value]="entry.title"
                                (selected)="navigate.emit('/components/' + entry.name)"
                            >
                                <svg class="demo-icon" viewBox="0 0 24 24" aria-hidden="true">
                                    <path [attr.d]="componentIcons[entry.name]" />
                                </svg>
                                {{ entry.title }}
                            </ui-command-item>
                        }
                    </ui-command-group>
                }
            </ui-command-list>
            <div class="command-footer">
                <kbd>↵</kbd>
                Go to Page
                <span>
                    <kbd>↑</kbd>
                    <kbd>↓</kbd>
                    Select
                    <kbd>esc</kbd>
                    Close
                </span>
            </div>
        </ui-command>
    `,
})
export class CatalogSearchComponent {
    readonly navigate = output<string>();
    protected readonly query = signal('');
    protected readonly componentIcons = COMPONENT_ICONS;
    protected readonly pageIcons: Readonly<Record<string, string>> = {
        ...GUIDE_ICONS,
        '/typeset': COMPONENT_ICONS['typography'],
        '/create': GUIDE_ICONS['/docs/theme-builder'],
        '/': GUIDE_ICONS['/docs/introduction'],
    };
    private readonly findPages = createCatalogSearch(
        [{ path: '/', title: 'Home' }, ...DOC_LINKS, ...DESIGN_LINKS].map((page) => ({
            ...page,
            name: page.title,
            description:
                'description' in page ? 'AI ' + page.path + ' ' + page.description : page.path,
        })),
    );
    protected readonly pages = computed(() => this.findPages(this.query()));
    protected readonly groups = computed(() => searchCatalogGroups(this.query()));

    /**
     * Focuses the input after its chunk loads. Closing the dialog first cancels the view's
     * pending callback.
     */
    constructor() {
        const host = inject<ElementRef<HTMLElement>>(ElementRef);
        afterNextRender(() => {
            host.nativeElement
                .querySelector<HTMLInputElement>('ui-command-input input')
                ?.focus({ preventScroll: true });
        });
    }
}

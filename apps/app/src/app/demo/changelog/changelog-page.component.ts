import { DatePipe } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    type ElementRef,
    afterRenderEffect,
    computed,
    inject,
    viewChild,
    viewChildren,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { UiIconComponent } from '@ui/utils';
import { ArrowRight, Link, Search } from '@lucide/icons';
import { UiBadgeComponent } from '@ui/components/badge';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiInputGroupAddonComponent,
    UiInputGroupComponent,
    UiInputGroupInputDirective,
} from '@ui/components/input-group';
import { UiNativeSelectDirective } from '@ui/components/native-select';
import { CATALOG, findComponent } from '../catalog';
import { PageFragmentDirective } from '../page-fragment.directive';
import { TableOfContentsComponent } from '../table-of-contents.component';
import { CHANGELOG, type ChangelogEntry } from './entries';

const CATEGORIES: Readonly<Record<ChangelogEntry['category'], string>> = {
    feature: 'Feature',
    improvement: 'Improvement',
    fix: 'Fix',
    breaking: 'Breaking',
};

const STATUSES: Readonly<Record<ChangelogEntry['status'], string>> = {
    unreleased: 'Unreleased',
    published: 'Published',
};

const MENTIONED = new Set(CHANGELOG.flatMap((entry) => entry.components));
const FILTER_GROUPS = [
    {
        key: 'type',
        all: 'All types',
        options: Object.entries(CATEGORIES).map(([name, title]) => ({ name, title })),
    },
    {
        key: 'status',
        all: 'All statuses',
        options: Object.entries(STATUSES).map(([name, title]) => ({ name, title })),
    },
    {
        key: 'component',
        all: 'All components',
        options: CATALOG.filter((item) => MENTIONED.has(item.name)).sort((a, b) =>
            a.title.localeCompare(b.title, 'en'),
        ),
    },
] as const;

/**
 * Filter names match URL keys. Resetting the changelog must preserve unrelated query
 * parameters.
 */
type FilterKey = 'q' | (typeof FILTER_GROUPS)[number]['key'];

/**
 * Builds a search string once per entry so users can find a component by registry name or
 * catalog label.
 *
 * @param entry Changelog entry with details and optional migration steps.
 * @returns Lowercase text for case-insensitive matching.
 */
function searchableText(entry: ChangelogEntry): string {
    return [
        entry.title,
        entry.description,
        ...entry.details,
        entry.migration,
        ...entry.components,
        ...entry.components.map((name) => findComponent(name)?.title),
        ...entry.links.map((link) => link.title),
        entry.date,
        CATEGORIES[entry.category],
        STATUSES[entry.status],
    ]
        .join(' ')
        .toLowerCase();
}

const CHANGE_INDEX = CHANGELOG.map((entry) => ({ entry, text: searchableText(entry) }));

/**
 * Показывает изменения в редакционном порядке и связывает фильтры с адресом страницы.
 * Сервер и браузер используют один набор параметров при открытии ссылки и перезагрузке.
 */
@Component({
    selector: 'iex-changelog-page',
    imports: [
        DatePipe,
        UiIconComponent,
        PageFragmentDirective,
        RouterLink,
        TableOfContentsComponent,
        UiBadgeComponent,
        UiButtonComponent,
        UiInputGroupAddonComponent,
        UiInputGroupComponent,
        UiInputGroupInputDirective,
        UiNativeSelectDirective,
    ],
    templateUrl: './changelog-page.component.html',
    styleUrl: './changelog-page.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChangelogPageComponent {
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });
    // RouterLink escapes ? and # in a string segment. Parse the URLs once with the current
    // router before applying filters.
    private readonly changes = CHANGE_INDEX.map(({ entry, text }) => ({
        text,
        entry: {
            ...entry,
            links: entry.links.map((link) => ({
                ...link,
                target: this.router.parseUrl(link.path),
            })),
        },
    }));

    protected readonly icons = { search: Search, link: Link, arrow: ArrowRight };
    protected readonly labels = { type: CATEGORIES, status: STATUSES };
    protected readonly groups = FILTER_GROUPS;
    protected readonly filters = computed(() => {
        const params = this.params();
        const type = params.get('type') ?? '';
        const status = params.get('status') ?? '';
        const component = params.get('component') ?? '';
        return {
            q: params.get('q') ?? '',
            type: Object.hasOwn(CATEGORIES, type) ? type : '',
            status: Object.hasOwn(STATUSES, status) ? status : '',
            component: MENTIONED.has(component) ? component : '',
        };
    });

    protected readonly entries = computed(() => {
        const { q, type, status, component } = this.filters();
        const words = q.toLowerCase().trim().split(/\s+/);
        return this.changes
            .filter(
                ({ entry, text }) =>
                    (!type || type === entry.category) &&
                    (!status || status === entry.status) &&
                    (!component || entry.components.includes(component)) &&
                    words.every((word) => text.includes(word)),
            )
            .map(({ entry }) => entry);
    });

    private readonly search = viewChild.required<ElementRef<HTMLInputElement>>('query');
    private readonly pickers = viewChildren<ElementRef<HTMLSelectElement>>('picker');

    /**
     * Сохраняет текст и выбор пользователя до воспроизведения ранних событий.
     * После ручного ввода браузер перестаёт синхронизировать текущее значение с HTML.
     * При изменениях URL восстанавливаем только изменённые поля, сохраняя позицию курсора.
     */
    constructor() {
        let previous = this.filters();
        afterRenderEffect(() => {
            const filters = this.filters();
            const search = this.search().nativeElement;
            if (previous.q !== filters.q && search.value !== filters.q) {
                search.value = filters.q;
            }
            for (const [index, picker] of this.pickers().entries()) {
                const key = this.groups[index].key;
                if (previous[key] !== filters[key]) {
                    picker.nativeElement.value = filters[key];
                }
            }
            previous = filters;
        });
    }

    /**
     * Writes only changed parameters and clears the fragment because the new results may no
     * longer include its target.
     *
     * @param changes Empty values remove the corresponding filter and URL key.
     */
    private update(changes: Partial<Record<FilterKey, string | null>>): void {
        void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: changes,
            queryParamsHandling: 'merge',
            replaceUrl: true,
            scroll: 'manual',
        });
    }

    /**
     * Applies a selection or committed text. Keep intermediate IME input out of the URL to
     * avoid interrupting composition.
     *
     * @param key Changelog parameter associated with the control.
     * @param value Selected value or search text with its original whitespace.
     * @param event Text input event. List selections omit this argument.
     */
    protected change(key: FilterKey, value: string, event?: Event): void {
        if (event instanceof InputEvent && event.isComposing) return;
        this.update({ [key]: value || null });
    }

    /**
     * Clears changelog filters and preserves other query parameters. Move focus to the input
     * before removing the reset button.
     *
     * @param input Search field for the next query.
     */
    protected reset(input: HTMLInputElement): void {
        input.focus({ preventScroll: true });
        this.update({ q: null, type: null, component: null, status: null });
    }
}

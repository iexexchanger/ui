import { afterNextRender, ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
    UiComboboxComponent,
    UiComboboxContentComponent,
    UiComboboxInputComponent,
    UiComboboxItemComponent,
    UiComboboxListComponent,
    type UiComboboxValue,
} from '@ui/components/combobox';
import { UiFilePickerDirective } from '@ui/components/file-picker';
import {
    UiResponsiveOverlayComponent,
    UiResponsiveOverlayContentDirective,
    UiResponsiveOverlayTriggerDirective,
} from '@ui/components/responsive-overlay';
import {
    createUiSdkAsyncOptions,
    type UiSdkAsyncOption,
    type UiSdkAsyncOptionsContext,
    type UiSdkAsyncOptionsPage,
} from '@ui/integrations/ui-sdk/async-options';

/**
 * Connects a responsive panel, a file drop zone, and an HTTP-backed list to application state. All
 * actions run through the DOM without exposing test hooks on window.
 */
@Component({
    selector: 'verification-interaction-adapters',
    imports: [
        UiResponsiveOverlayComponent,
        UiResponsiveOverlayContentDirective,
        UiResponsiveOverlayTriggerDirective,
        UiFilePickerDirective,
        UiComboboxComponent,
        UiComboboxContentComponent,
        UiComboboxInputComponent,
        UiComboboxItemComponent,
        UiComboboxListComponent,
    ],
    template: `
        <main
            class="verification-stack"
            id="interaction-adapters"
            [attr.data-hydrated]="ready() ? 'ready' : 'pending'"
        >
            <h1>Панель, выбор файлов и удалённый справочник</h1>
            <ui-responsive-overlay [breakpoint]="1024" panelLabel="Настройки фильтра">
                <button type="button" uiResponsiveOverlayTrigger>Фильтры</button>
                <ng-template uiResponsiveOverlayContent let-mode>
                    <label [attr.data-fixture-mode]="mode">
                        Название фильтра
                        <input
                            #search
                            data-responsive-focus="search"
                            [value]="filter()"
                            (input)="filter.set(search.value)"
                        />
                    </label>
                </ng-template>
            </ui-responsive-overlay>

            <label>
                <input
                    type="checkbox"
                    #off
                    [checked]="disabled()"
                    (change)="disabled.set(off.checked)"
                />
                Отключить выбор файлов
            </label>
            <label for="fixture-files">Выбрать файл до загрузки</label>
            <div
                [uiFilePicker]="files"
                [disabled]="disabled()"
                (filesSelected)="receive($event)"
                aria-label="Выбрать файлы"
            >
                Выбрать файлы
                <input
                    #files
                    id="fixture-files"
                    hidden
                    type="file"
                    accept="text/plain"
                    multiple
                    [disabled]="disabled()"
                />
            </div>
            <ol aria-label="Полученные файлы">
                @for (names of batches(); track $index) {
                    <li>{{ names }}</li>
                }
            </ol>

            <ui-combobox
                [(open)]="catalogOpen"
                [(inputValue)]="query"
                [(value)]="city"
                [filter]="false"
                [canSelect]="remote.canSelect"
                [items]="remote.items()"
                autoHighlight
            >
                <ui-combobox-input aria-label="Город" />
                <ui-combobox-content>
                    <ui-combobox-list>
                        @for (item of remote.items(); track item.value) {
                            <ui-combobox-item [value]="item.value" [label]="item.label">
                                {{ item.label }}
                            </ui-combobox-item>
                        }
                    </ui-combobox-list>
                    @if (remote.status() === 'error') {
                        <button type="button" (click)="remote.retry()">Повторить запрос</button>
                    } @else if (remote.hasMore()) {
                        <button type="button" (click)="remote.loadMore()">Ещё города</button>
                    }
                </ui-combobox-content>
            </ui-combobox>
            <output id="fixture-city" aria-label="Выбранный город">{{ city() }}</output>
            <output id="fixture-catalog-status" aria-label="Загрузка справочника">
                {{ remote.status() }}
            </output>
            <ul aria-label="Отменённые HTTP-запросы">
                @for (cancelled of aborted(); track $index) {
                    <li>{{ cancelled }}</li>
                }
            </ul>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InteractionAdaptersComponent {
    protected readonly ready = signal(false);
    protected readonly filter = signal('');
    protected readonly disabled = signal(false);
    protected readonly batches = signal<readonly string[]>([]);
    protected readonly catalogOpen = signal<boolean | null>(false);
    protected readonly query = signal('');
    protected readonly city = signal<UiComboboxValue>(null);
    protected readonly aborted = signal<readonly string[]>([]);
    protected readonly remote = createUiSdkAsyncOptions({
        open: this.catalogOpen,
        query: this.query,
        debounce: 0,
        load: (query, context) => this.loadCities(query, context),
    });

    /**
     * Marks the browser render for comparison with the initial server markup.
     */
    constructor() {
        afterNextRender(() => this.ready.set(true));
    }

    /**
     * Records filenames in selection, drop, or paste order in a single event.
     */
    protected receive(files: readonly File[]): void {
        this.batches.update((history) => [...history, files.map((file) => file.name).join(', ')]);
    }

    /**
     * Fetches one page of local options and passes the abort signal to fetch.
     * @param query The user’s search text.
     * @param context The page number and lifetime of the current request.
     * @returns Options for the open panel and whether another page is available.
     * @throws Error If the request fails, the HTTP status indicates an error, or the JSON has an
     * unexpected shape.
     */
    private async loadCities(
        query: string,
        context: UiSdkAsyncOptionsContext,
    ): Promise<UiSdkAsyncOptionsPage<UiSdkAsyncOption>> {
        const params = new URLSearchParams({ q: query, page: String(context.page) });
        try {
            const response = await fetch('/fixture-data/cities?' + params, {
                signal: context.signal,
            });
            if (!response.ok) throw new Error('HTTP error ' + response.status);
            const data: unknown = await response.json();
            if (
                !Array.isArray(data) ||
                !data.every((name: unknown): name is string => typeof name === 'string')
            ) {
                throw new Error('Invalid response from the options endpoint.');
            }
            return {
                items: data.map((name) => ({ value: name, label: name })),
                hasMore: response.headers.get('x-has-more') === 'true',
            };
        } catch (error) {
            if (context.signal.aborted) this.aborted.update((history) => [...history, query]);
            throw error;
        }
    }
}

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiComboboxComponent,
    UiComboboxContentComponent,
    UiComboboxInputComponent,
    UiComboboxItemComponent,
    UiComboboxListComponent,
    type UiComboboxValue,
} from '@ui/components/combobox';
import {
    createUiSdkAsyncOptions,
    type UiSdkAsyncOption,
} from '@ui/integrations/ui-sdk/async-options';
import { loadCityOptions } from './city-options';

/**
 * Connects cancellable HTTP page requests to Combobox options. Angular retains the selected
 * city and its label when the query changes or the list closes.
 */
@Component({
    selector: 'iex-remote-city-combobox',
    imports: [
        UiButtonComponent,
        UiComboboxComponent,
        UiComboboxContentComponent,
        UiComboboxInputComponent,
        UiComboboxItemComponent,
        UiComboboxListComponent,
    ],
    host: { class: 'block max-w-md space-y-2', 'data-remote-cities': '' },
    template: `
        <label for="sdk-remote-city" class="text-sm font-medium">City</label>
        <ui-combobox
            [(open)]="opened"
            [(inputValue)]="query"
            [filter]="false"
            [value]="selected()?.value ?? null"
            (valueChange)="selectCity($event)"
            [items]="remote.items()"
            [canSelect]="remote.canSelect"
            placeholder="Search cities"
        >
            <ui-combobox-input
                id="sdk-remote-city"
                aria-describedby="sdk-remote-help"
                placeholder="Try B for Berlin and Brussels"
                (keydown.pagedown)="requestPage($event)"
            />
            <ui-combobox-content>
                <ui-combobox-list [attr.aria-busy]="remote.status() === 'loading'">
                    @for (city of remote.items(); track city.value) {
                        <ui-combobox-item [value]="city.value" [label]="city.label">
                            <span [attr.data-city]="city.value">{{ city.label }}</span>
                        </ui-combobox-item>
                    }
                </ui-combobox-list>
                @if (remote.status() === 'loading') {
                    <p role="status" class="p-2 text-sm text-muted-foreground">Loading cities…</p>
                } @else if (remote.status() === 'error') {
                    <p role="alert" class="p-2 text-sm">Could not load cities.</p>
                    <button
                        type="button"
                        uiButton
                        size="sm"
                        variant="ghost"
                        (click)="remote.retry()"
                    >
                        Try again
                    </button>
                } @else if (!remote.items().length) {
                    <p role="status" class="p-2 text-sm text-muted-foreground">
                        No matching cities.
                    </p>
                }
                @if (remote.hasMore() && remote.status() === 'idle') {
                    <button
                        type="button"
                        uiButton
                        size="sm"
                        variant="ghost"
                        data-load-cities
                        (click)="remote.loadMore()"
                    >
                        Load more cities
                    </button>
                }
            </ui-combobox-content>
        </ui-combobox>
        <p id="sdk-remote-help" class="text-sm text-muted-foreground">
            Search by the beginning of a city name. Page Down loads the next page or retries a
            failed request.
        </p>
        <output class="text-sm">{{ selected()?.label ?? 'No city selected' }}</output>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RemoteCityComboboxComponent {
    protected readonly opened = signal<boolean | null>(false);
    protected readonly query = signal('');
    protected readonly selected = signal<UiSdkAsyncOption | null>(null);
    protected readonly remote = createUiSdkAsyncOptions({
        open: this.opened,
        query: this.query,
        load: loadCityOptions,
        debounce: 160,
    });

    /**
     * Stores the label in the Angular model before the result list disappears.
     *
     * @param value City ID, or an empty value after clearing the field.
     */
    protected selectCity(value: UiComboboxValue): void {
        this.selected.set(this.remote.items().find((city) => city.value === value) ?? null);
    }

    /**
     * Lets keyboard users load the next page or retry the request.
     *
     * @param event Page Down key event in the search field while the panel is visible.
     */
    protected requestPage(event: Event): void {
        if (!this.opened()) return;
        if (this.remote.status() === 'error') {
            event.preventDefault();
            this.remote.retry();
        } else if (this.remote.hasMore() && this.remote.status() === 'idle') {
            event.preventDefault();
            this.remote.loadMore();
        }
    }
}

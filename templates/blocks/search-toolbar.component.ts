import { UiDraftValueDirective } from '@ui/utils/draft-value.directive';
import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiInputDirective } from '@ui/components/input/input.directive';

/**
 * Search field for a list or table. The parent owns the query and decides when to load data. Press
 * Enter to submit.
 */
@Component({
    selector: 'iex-search-toolbar',
    imports: [UiDraftValueDirective, UiButtonComponent, UiInputDirective],
    template: `
        <form role="search" class="flex flex-wrap items-center gap-2" (submit)="submit($event)">
            <input
                #search
                uiInput
                type="search"
                class="min-w-0 flex-1 basis-48"
                [attr.aria-label]="label()"
                [placeholder]="label()"
                [uiDraftValue]="query()"
                (input)="query.set(search.value)"
            />
            <button uiButton type="submit">{{ label() }}</button>
            <button
                uiButton
                type="button"
                variant="outline"
                [disabled]="!query()"
                (click)="clear()"
            >
                {{ resetLabel() }}
            </button>
        </form>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchToolbarComponent {
    readonly label = input<string>($localize`:@@iex.block.search:Поиск`);
    readonly resetLabel = input<string>($localize`:@@iex.block.clear:Сбросить`);
    readonly query = model<string>('');
    readonly requested = output<string>();

    /**
     * Emits the query and keeps the user on the current page.
     */
    protected submit(event: SubmitEvent): void {
        event.preventDefault();
        this.requested.emit(this.query().trim());
    }

    /**
     * Clears the field and tells the parent to remove the filter.
     */
    protected clear(): void {
        this.query.set('');
        this.requested.emit('');
    }
}

import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    Injector,
    afterNextRender,
    inject,
    signal,
    viewChild,
    viewChildren,
} from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiInputDirective } from '@ui/components/input';
import {
    UiDropdownMenuComponent,
    UiDropdownMenuTriggerDirective,
    UiDropdownMenuContentComponent,
    UiDropdownMenuItemComponent,
    UiDropdownMenuSeparatorComponent,
} from '@ui/components/dropdown-menu';
import {
    UiTableDirective,
    UiTableContainerComponent,
    UiTableHeaderDirective,
    UiTableBodyDirective,
    UiTableRowDirective,
    UiTableHeadDirective,
    UiTableCellDirective,
} from '@ui/components/table';

/**
 * Sample catalog row. Each copy gets a unique ID so identical product names cannot affect row
 * selection or focus restoration.
 */
interface Product {
    readonly id: number;
    readonly name: string;
    readonly price: number;
}

/**
 * Shows a table with row actions. Edits last for this example's lifetime. Undo restores the
 * most recently deleted product at its original position. The action icon keeps its accessible
 * name in narrow columns without a wide text heading.
 */
@Component({
    selector: 'iex-table-actions',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'block min-w-0' },
    imports: [
        UiButtonComponent,
        UiInputDirective,
        UiDropdownMenuComponent,
        UiDropdownMenuTriggerDirective,
        UiDropdownMenuContentComponent,
        UiDropdownMenuItemComponent,
        UiDropdownMenuSeparatorComponent,
        UiTableDirective,
        UiTableContainerComponent,
        UiTableHeaderDirective,
        UiTableBodyDirective,
        UiTableRowDirective,
        UiTableHeadDirective,
        UiTableCellDirective,
    ],
    template: `
        <ui-table-container
            aria-label="Product actions"
            class="@container/products rounded-xl border"
        >
            <table uiTable aria-label="Products">
                <thead uiTableHeader class="bg-muted/50">
                    <tr uiTableRow>
                        <th scope="col" uiTableHead>Product</th>
                        <th scope="col" uiTableHead align="numeric">Price</th>
                        <th
                            scope="col"
                            uiTableHead
                            align="end"
                            class="w-12 px-2 @sm/products:w-24 @sm/products:px-3"
                        >
                            <span class="sr-only @sm/products:not-sr-only">Actions</span>
                        </th>
                    </tr>
                </thead>
                <tbody uiTableBody>
                    @for (product of products(); track product.id) {
                        @if (editing() === product.id) {
                            <tr uiTableRow>
                                <td uiTableCell colspan="3">
                                    <form
                                        class="flex flex-wrap items-end gap-2 py-2"
                                        (submit)="save(product.id, price.valueAsNumber, $event)"
                                        (keydown.escape)="finish(product.id)"
                                    >
                                        <label class="grid min-w-0 flex-[2_1_9rem] gap-1 text-xs">
                                            Product name
                                            <input
                                                #name
                                                uiInput
                                                required
                                                maxlength="60"
                                                [value]="draft()"
                                                (input)="draft.set(name.value)"
                                            />
                                        </label>
                                        <label class="grid min-w-0 flex-1 basis-24 gap-1 text-xs">
                                            Price (USD)
                                            <input
                                                #price
                                                uiInput
                                                required
                                                type="number"
                                                min="0"
                                                max="999999.99"
                                                step="0.01"
                                                [value]="product.price"
                                            />
                                        </label>
                                        <button uiButton type="submit" [disabled]="!draft().trim()">
                                            Save
                                        </button>
                                        <button
                                            uiButton
                                            type="button"
                                            variant="outline"
                                            (click)="finish(product.id)"
                                        >
                                            Cancel
                                        </button>
                                    </form>
                                </td>
                            </tr>
                        } @else {
                            <tr uiTableRow>
                                <th
                                    scope="row"
                                    uiTableHead
                                    class="wrap-anywhere pe-1 @sm/products:pe-3"
                                >
                                    {{ product.name }}
                                </th>
                                <td uiTableCell align="numeric">
                                    <bdi>{{ currency.format(product.price) }}</bdi>
                                </td>
                                <td uiTableCell align="end" class="px-2 @sm/products:px-3">
                                    <ui-dropdown-menu>
                                        <button
                                            #actions
                                            type="button"
                                            uiButton
                                            uiDropdownMenuTrigger
                                            variant="ghost"
                                            size="icon"
                                            [attr.data-product]="product.id"
                                            [attr.aria-label]="'Actions for ' + product.name"
                                            [disabled]="editing() !== null"
                                        >
                                            <svg
                                                viewBox="0 0 24 24"
                                                fill="currentColor"
                                                aria-hidden="true"
                                                class="size-4"
                                            >
                                                <circle cx="5" cy="12" r="2" />
                                                <circle cx="12" cy="12" r="2" />
                                                <circle cx="19" cy="12" r="2" />
                                            </svg>
                                        </button>
                                        <ui-dropdown-menu-content align="end" class="w-36">
                                            <ui-dropdown-menu-item (selected)="edit(product)">
                                                Edit
                                            </ui-dropdown-menu-item>
                                            <ui-dropdown-menu-item (selected)="duplicate(product)">
                                                Duplicate
                                            </ui-dropdown-menu-item>
                                            <ui-dropdown-menu-separator />
                                            <ui-dropdown-menu-item
                                                variant="destructive"
                                                (selected)="remove(product)"
                                            >
                                                Delete
                                            </ui-dropdown-menu-item>
                                        </ui-dropdown-menu-content>
                                    </ui-dropdown-menu>
                                </td>
                            </tr>
                        }
                    } @empty {
                        <tr uiTableRow>
                            <td
                                uiTableCell
                                colspan="3"
                                align="center"
                                class="py-6 text-muted-foreground"
                            >
                                No products
                            </td>
                        </tr>
                    }
                </tbody>
            </table>
        </ui-table-container>
        @if (removed(); as entry) {
            <div class="mt-3 flex items-center justify-between gap-3 text-sm">
                <span role="status" class="wrap-anywhere">{{ entry.product.name }} removed.</span>
                <button
                    #undo
                    type="button"
                    uiButton
                    variant="outline"
                    size="sm"
                    (click)="restore()"
                    [disabled]="editing() !== null"
                >
                    Undo
                </button>
            </div>
        }
    `,
})
export class TableActionsComponent {
    protected readonly products = signal<readonly Product[]>([
        { id: 1, name: 'Wireless Mouse', price: 29.99 },
        { id: 2, name: 'Mechanical Keyboard', price: 129.99 },
        { id: 3, name: 'USB-C Hub', price: 49.99 },
    ]);
    protected readonly currency = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
    });
    protected readonly editing = signal<number | null>(null);
    protected readonly draft = signal('');
    protected readonly removed = signal<{ product: Product; index: number } | null>(null);
    private readonly injector = inject(Injector);
    private readonly name = viewChild<unknown, ElementRef<HTMLInputElement>>('name', {
        read: ElementRef,
    });
    private readonly undo = viewChild<unknown, ElementRef<HTMLButtonElement>>('undo', {
        read: ElementRef,
    });
    private readonly actions = viewChildren<unknown, ElementRef<HTMLButtonElement>>('actions', {
        read: ElementRef,
    });
    private nextId = this.products().length + 1;

    /**
     * Replaces a row with its editor and selects the product name after the menu closes.
     * @param product Product whose menu was opened.
     */
    protected edit(product: Product): void {
        this.draft.set(product.name);
        this.editing.set(product.id);
        afterNextRender(
            () => {
                const input = this.name()?.nativeElement;
                input?.focus();
                input?.select();
            },
            { injector: this.injector },
        );
    }

    /**
     * Applies values after native form validation without reloading the page.
     * @param id Product ID to update.
     * @param price Price in US dollars.
     * @param event Inline form submission.
     */
    protected save(id: number, price: number, event: Event): void {
        event.preventDefault();
        const name = this.draft().trim();
        if (!name || !Number.isFinite(price)) return;
        this.products.update((products) =>
            products.map((product) => (product.id === id ? { id, name, price } : product)),
        );
        this.finish(id);
    }

    /**
     * Inserts a copy directly after the selected row and leaves the original product intact.
     * @param product Product to copy.
     */
    protected duplicate(product: Product): void {
        const copy = { ...product, id: this.nextId++, name: product.name + ' (copy)' };
        this.products.update((products) =>
            this.insertAt(products, products.indexOf(product) + 1, copy),
        );
    }

    /**
     * Records the deleted row's position and moves focus to the undo button.
     * @param product Local product instance to remove.
     */
    protected remove(product: Product): void {
        const index = this.products().indexOf(product);
        this.removed.set({ product, index });
        this.products.update((products) => products.filter((entry) => entry.id !== product.id));
        afterNextRender(() => this.undo()?.nativeElement.focus(), { injector: this.injector });
    }

    /**
     * Restores the most recently deleted row with its original price and ID.
     */
    protected restore(): void {
        const removed = this.removed();
        if (!removed) return;
        this.products.update((products) => this.insertAt(products, removed.index, removed.product));
        this.removed.set(null);
        this.finish(removed.product.id);
    }

    /**
     * Returns keyboard focus to the row actions after the button is recreated.
     * @param id ID of the restored or edited product.
     */
    protected finish(id: number): void {
        this.editing.set(null);
        afterNextRender(
            () => {
                const action = this.actions().find(
                    (ref) => ref.nativeElement.dataset['product'] === String(id),
                );
                action?.nativeElement.focus();
            },
            { injector: this.injector },
        );
    }

    /**
     * Inserts a product while preserving the array used by the current render.
     * @param products Rows in their current order.
     * @param index Zero-based insertion position.
     * @param product Newly created copy or restored product.
     * @returns Updated list for the signal.
     */
    private insertAt(products: readonly Product[], index: number, product: Product): Product[] {
        return [...products.slice(0, index), product, ...products.slice(index)];
    }
}

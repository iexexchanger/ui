import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { form, FormField, min } from '@angular/forms/signals';
import { UiIconComponent } from '@ui/utils';
import { ChevronDown, Maximize, Minimize } from '@lucide/icons';
import {
    UiCollapsibleComponent,
    UiCollapsibleContentComponent,
    UiCollapsibleTriggerDirective,
    type UiCollapsibleChangeEvent,
} from '@ui/components/collapsible';
import { UiButtonComponent } from '@ui/components/button';
import { UiInputDirective } from '@ui/components/input';
import { UiLabelDirective } from '@ui/components/label';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import type { UiSelectValue } from '@ui/components/select';
import {
    CollapsiblePreviewComponent,
    englishOrderLabels,
} from '../demo/previews/collapsible-preview.component';
import { CollapsibleFileTreeComponent } from '../demo/examples/collapsible-file-tree.component';

/**
 * Groups four independent fields in a settings form. Values stay in the model when the bottom
 * row is hidden.
 */
interface CollapsibleRadiusModel {
    readonly topLeft: number;
    readonly topRight: number;
    readonly bottomLeft: number;
    readonly bottomRight: number;
}

/**
 * Order labels and text direction for one language. Switching the card's language leaves the
 * application locale unchanged.
 */
const orderLanguages = [
    {
        code: 'ar',
        name: 'العربية',
        direction: 'rtl',
        order: 'الطلب',
        toggle: 'تبديل التفاصيل',
        status: 'الحالة',
        shipped: 'تم الشحن',
        address: 'عنوان الشحن',
        items: 'العناصر',
        headphones: '2x سماعات الاستوديو',
    },
    {
        code: 'he',
        name: 'עברית',
        direction: 'rtl',
        order: 'הזמנה',
        toggle: 'הצגה או הסתרה של פרטים',
        status: 'סטטוס',
        shipped: 'נשלח',
        address: 'כתובת משלוח',
        items: 'פריטים',
        headphones: '2x אוזניות סטודיו',
    },
    {
        code: 'en',
        name: 'English',
        direction: 'ltr',
        ...englishOrderLabels,
    },
] as const;

/**
 * Demonstrates nested panels, a form, a localized order, and control of the Angular view
 * lifecycle. Each example stores expansion state in its root or an explicit signal. Panels
 * retain their state across language, direction, and theme changes.
 */
@Component({
    selector: 'iex-collapsible-examples',
    imports: [
        CollapsibleFileTreeComponent,
        CollapsiblePreviewComponent,
        UiIconComponent,
        FormField,
        UiCollapsibleComponent,
        UiCollapsibleContentComponent,
        UiCollapsibleTriggerDirective,
        UiButtonComponent,
        UiInputDirective,
        UiLabelDirective,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    host: { class: 'block min-w-0 w-full' },
    template: `
        <div
            class="collapsible-layout min-w-0 bg-background text-foreground"
            [attr.dir]="direction()"
            [class.dark]="dark()"
            data-example="collapsible-showcase"
        >
            <section class="variant">
                <h3>Basic</h3>
                <div class="sample">
                    <ui-collapsible class="w-full rounded-md data-open:bg-muted">
                        <button
                            uiButton
                            uiCollapsibleTrigger
                            type="button"
                            variant="ghost"
                            class="w-full justify-between"
                        >
                            Product details
                            <ui-icon
                                [icon]="icons.down"
                                aria-hidden="true"
                                class="transition-transform group-data-panel-open/button:rotate-180 motion-reduce:transition-none"
                            />
                        </button>
                        <ui-collapsible-content class="grid gap-2 px-3 pb-3 text-sm">
                            <p>Wireless headphones with active noise cancellation.</p>
                            <ui-collapsible>
                                <button uiButton uiCollapsibleTrigger type="button" size="xs">
                                    Learn More
                                </button>
                                <ui-collapsible-content class="pt-2 text-muted-foreground">
                                    Up to 30 hours of battery life.
                                </ui-collapsible-content>
                            </ui-collapsible>
                        </ui-collapsible-content>
                    </ui-collapsible>
                </div>
            </section>

            <section class="variant">
                <h3>Settings Panel</h3>
                <div class="sample grid gap-3">
                    <div>
                        <h4 class="text-sm font-semibold">Radius</h4>
                        <p class="text-sm text-muted-foreground">
                            Set the corner radius of the element.
                        </p>
                    </div>
                    <ui-collapsible [(open)]="settingsOpen" class="flex min-w-0 items-start gap-2">
                        <!-- Keep the two corners paired until each field would be too narrow to edit. -->
                        <div
                            class="grid min-w-0 flex-1 grid-cols-[repeat(auto-fit,minmax(min(100%,max(40%,3.25rem)),1fr))] gap-2"
                        >
                            <input
                                uiInput
                                aria-label="Top left"
                                type="number"
                                class="h-8 min-w-0 px-2 text-sm"
                                [formField]="radiusFields.topLeft"
                            />
                            <input
                                uiInput
                                aria-label="Top right"
                                type="number"
                                class="h-8 min-w-0 px-2 text-sm"
                                [formField]="radiusFields.topRight"
                            />
                            <ui-collapsible-content
                                class="col-span-full grid min-w-0 grid-cols-subgrid gap-2"
                                keepMounted
                            >
                                <input
                                    uiInput
                                    aria-label="Bottom left"
                                    type="number"
                                    class="h-8 min-w-0 px-2 text-sm"
                                    [formField]="radiusFields.bottomLeft"
                                />
                                <input
                                    uiInput
                                    aria-label="Bottom right"
                                    type="number"
                                    class="h-8 min-w-0 px-2 text-sm"
                                    [formField]="radiusFields.bottomRight"
                                />
                            </ui-collapsible-content>
                        </div>
                        <button
                            uiButton
                            uiCollapsibleTrigger
                            type="button"
                            variant="outline"
                            size="icon"
                            class="size-8"
                            aria-label="Custom corner radius"
                        >
                            <ui-icon
                                [icon]="settingsOpen() ? icons.minimize : icons.maximize"
                                aria-hidden="true"
                            />
                        </button>
                    </ui-collapsible>
                </div>
            </section>

            <section class="variant file-tree">
                <h3>File Tree</h3>
                <div class="sample">
                    <iex-collapsible-file-tree />
                </div>
            </section>

            <section class="variant">
                <h3>RTL</h3>
                <div class="sample grid grid-cols-1 gap-4">
                    <label uiLabel class="flex-wrap justify-between">
                        Order language
                        <ui-select
                            class="w-36 max-w-full"
                            [items]="languages"
                            [value]="translation().code"
                            (valueChange)="chooseLanguage($event)"
                        >
                            <ui-select-trigger size="sm" aria-label="Order language">
                                <ui-select-value [attr.lang]="translation().code" />
                            </ui-select-trigger>
                            <ui-select-content [alignItemWithTrigger]="false" align="start">
                                @for (option of languages; track option.value) {
                                    <ui-select-item
                                        [value]="option.value"
                                        [attr.lang]="option.value"
                                    >
                                        {{ option.label }}
                                    </ui-select-item>
                                }
                            </ui-select-content>
                        </ui-select>
                    </label>
                    @let text = translation();
                    <iex-collapsible-preview
                        [labels]="text"
                        [attr.dir]="text.direction"
                        [attr.lang]="text.code"
                        data-example="collapsible-order"
                    />
                </div>
            </section>

            <section class="variant">
                <h3>Animation</h3>
                <div class="sample grid gap-3">
                    <ui-collapsible data-example="collapsible-animated">
                        <button
                            uiButton
                            uiCollapsibleTrigger
                            variant="outline"
                            class="w-full justify-between"
                        >
                            Animated disclosure
                            <ui-icon
                                [icon]="icons.down"
                                class="transition-transform group-data-panel-open/button:rotate-180 motion-reduce:transition-none"
                            />
                        </button>
                        <ui-collapsible-content class="ui-collapsible-animated">
                            <div class="pt-3">
                                <div class="grid gap-3 rounded-lg border p-4 text-sm">
                                    <p>
                                        Additional details and actions are available in the expanded
                                        panel.
                                    </p>
                                    @for (row of rows(); track row) {
                                        <p class="rounded bg-muted px-3 py-2">
                                            Additional row {{ row }}
                                        </p>
                                    }
                                    <div class="flex flex-wrap gap-2">
                                        <button
                                            uiButton
                                            size="sm"
                                            variant="secondary"
                                            (click)="addRow()"
                                        >
                                            Add row
                                        </button>
                                        <button
                                            uiButton
                                            size="sm"
                                            variant="outline"
                                            [disabled]="rows().length === 0"
                                            (click)="removeRow()"
                                        >
                                            Remove row
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </ui-collapsible-content>
                    </ui-collapsible>
                </div>
            </section>

            <section class="variant">
                <h3>Content lifecycle</h3>
                <div class="sample grid gap-3">
                    <ui-collapsible>
                        <button
                            uiButton
                            uiCollapsibleTrigger
                            variant="outline"
                            class="h-auto min-h-8 max-w-full whitespace-normal py-1"
                        >
                            Preserve entered text
                        </button>
                        <ui-collapsible-content keepMounted class="pt-3">
                            <ng-template>
                                <label uiLabel for="collapse-kept-note" class="mb-2">Note</label>
                                <input
                                    uiInput
                                    id="collapse-kept-note"
                                    placeholder="Text is preserved after closing"
                                />
                            </ng-template>
                        </ui-collapsible-content>
                    </ui-collapsible>
                    <ui-collapsible>
                        <button
                            uiButton
                            uiCollapsibleTrigger
                            variant="outline"
                            class="h-auto min-h-8 max-w-full whitespace-normal py-1"
                        >
                            Recreate content
                        </button>
                        <ui-collapsible-content class="pt-3">
                            <ng-template>
                                <label uiLabel for="collapse-lazy-note" class="mb-2">
                                    Temporary note
                                </label>
                                <input
                                    uiInput
                                    id="collapse-lazy-note"
                                    placeholder="A new input on every open"
                                />
                            </ng-template>
                        </ui-collapsible-content>
                    </ui-collapsible>
                </div>
            </section>

            <section class="variant">
                <h3>Find in page</h3>
                <div class="sample grid gap-3">
                    <ui-collapsible>
                        <button uiButton uiCollapsibleTrigger variant="outline">
                            Archived record
                        </button>
                        <ui-collapsible-content hiddenUntilFound class="text-sm">
                            <p class="pt-3">Azure orbit is the archived project.</p>
                        </ui-collapsible-content>
                    </ui-collapsible>
                    <p class="text-xs text-muted-foreground">
                        Use find in page to locate “Azure” inside the archived project.
                    </p>
                </div>
            </section>

            <section class="variant">
                <h3>Disabled and guarded states</h3>
                <div class="sample grid gap-3">
                    <ui-collapsible disabled>
                        <button uiButton uiCollapsibleTrigger variant="outline">
                            Disabled disclosure
                        </button>
                        <ui-collapsible-content>Unavailable content</ui-collapsible-content>
                    </ui-collapsible>
                    <ui-collapsible (openChangeDetails)="guardClose($event)">
                        <button uiButton uiCollapsibleTrigger variant="outline">
                            Protected disclosure
                        </button>
                        <ui-collapsible-content class="pt-3 text-sm">
                            Closing can be prevented while the user is editing a form.
                        </ui-collapsible-content>
                    </ui-collapsible>
                    <div class="flex flex-wrap gap-2">
                        <button
                            uiButton
                            variant="secondary"
                            size="sm"
                            (click)="toggleCloseGuard()"
                            [attr.aria-pressed]="preventClose()"
                        >
                            Prevent closing
                        </button>
                        <button
                            uiButton
                            variant="outline"
                            size="sm"
                            (click)="toggleTheme()"
                            [attr.aria-pressed]="dark()"
                        >
                            Dark Collapsible theme
                        </button>
                        <button
                            uiButton
                            variant="outline"
                            size="sm"
                            (click)="toggleDirection()"
                            [attr.aria-pressed]="direction() === 'rtl'"
                        >
                            RTL Collapsible
                        </button>
                    </div>
                    <p role="status" class="text-xs text-muted-foreground">{{ guardMessage() }}</p>
                </div>
            </section>
        </div>
    `,
    styles: [
        `
            :host {
                container-type: inline-size;
            }
            .collapsible-layout {
                display: grid;
                gap: 1.5rem;
                grid-template-columns: minmax(0, 1fr);
            }
            .variant {
                min-inline-size: 0;
            }
            .variant h3 {
                font-size: 0.9375rem;
                font-weight: 600;
                margin-block-end: 0.75rem;
            }
            .sample {
                min-inline-size: 0;
                padding: 1rem;
                border: 1px solid var(--border);
                border-radius: var(--radius-xl);
                background: var(--card);
                color: var(--card-foreground);
            }
            @container (width >= 36rem) {
                .collapsible-layout {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                }
                .file-tree {
                    grid-row: span 3;
                }
            }
        `,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollapsibleExamplesComponent {
    protected readonly languages = orderLanguages.map(
        /**
         * Keep the label in its own language, including before the portal mounts.
         */
        (language: (typeof orderLanguages)[number]): { value: string; label: string } => ({
            value: language.code,
            label: language.name,
        }),
    );
    protected readonly translation = signal<(typeof orderLanguages)[number]>(orderLanguages[0]);
    protected readonly settingsOpen = signal(false);
    protected readonly dark = signal(false);
    protected readonly direction = signal<'ltr' | 'rtl'>('ltr');
    protected readonly rows = signal<readonly number[]>([]);
    protected readonly preventClose = signal(false);
    protected readonly guardMessage = signal('');
    protected readonly radiusModel = signal<CollapsibleRadiusModel>({
        topLeft: 0,
        topRight: 0,
        bottomLeft: 0,
        bottomRight: 0,
    });
    protected readonly radiusFields = form(this.radiusModel, (fields) => {
        min(fields.topLeft, 0);
        min(fields.topRight, 0);
        min(fields.bottomLeft, 0);
        min(fields.bottomRight, 0);
    });
    protected readonly icons = {
        down: ChevronDown,
        maximize: Maximize,
        minimize: Minimize,
    } as const;
    private nextRow = 0;

    /**
     * Switch the order text and direction together without resetting the expanded section.
     * @param value Selected language code from the local translations.
     */
    protected chooseLanguage(value: UiSelectValue): void {
        for (const language of orderLanguages) {
            if (language.code === value) {
                this.translation.set(language);
                return;
            }
        }
    }

    /**
     * Appends a row with a stable ID to open content. The panel should grow naturally without a
     * resize observer.
     */
    protected addRow(): void {
        this.nextRow += 1;
        this.rows.update((rows) => [...rows, this.nextRow]);
    }

    /**
     * Removes the last row to demonstrate natural height reduction. A new array preserves the
     * signal's previous value.
     */
    protected removeRow(): void {
        this.rows.update((rows) => rows.slice(0, -1));
    }

    /**
     * Cancels a close request before the component updates its state. An accessible message
     * explains the outcome.
     */
    protected guardClose(event: UiCollapsibleChangeEvent): void {
        if (!event.open && this.preventClose()) {
            event.cancel();
            this.guardMessage.set('Closing prevented. Disable the lock to continue.');
        } else {
            this.guardMessage.set('');
        }
    }

    /**
     * Toggles the rule that blocks closing. Changing the rule leaves the panel's current state
     * intact.
     */
    protected toggleCloseGuard(): void {
        this.preventClose.update((value) => !value);
        this.guardMessage.set('');
    }

    /**
     * Changes the example theme independently of the application. All panels retain their
     * state.
     */
    protected toggleTheme(): void {
        this.dark.update((value) => !value);
    }

    /**
     * Toggles direction to check text, arrows, and nested spacing. The grid and controls reuse
     * the same DOM nodes in both modes.
     */
    protected toggleDirection(): void {
        this.direction.update((value) => (value === 'ltr' ? 'rtl' : 'ltr'));
    }
}

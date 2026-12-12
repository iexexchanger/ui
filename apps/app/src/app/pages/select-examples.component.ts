import type { UiListDensity } from '@ui/utils';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form, required } from '@angular/forms/signals';
import { UiButtonComponent } from '@ui/components/button';
import { UiLabelDirective } from '@ui/components/label';
import type { UiInputSize } from '@ui/components/input';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectGroupComponent,
    UiSelectItemComponent,
    UiSelectLabelComponent,
    UiSelectSeparatorComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import type { UiSelectOption, UiSelectValue } from '@ui/components/select';

/**
 * Exercises Select placement, sizing, groups, forms, RTL, and virtual scrolling. The 5,000
 * options are created only on request after the example loads. All interactions use local data.
 */
@Component({
    selector: 'iex-select-examples',
    imports: [
        ReactiveFormsModule,
        FormField,
        UiButtonComponent,
        UiLabelDirective,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectGroupComponent,
        UiSelectItemComponent,
        UiSelectLabelComponent,
        UiSelectSeparatorComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    template: `
        <div
            [class.dark]="dark()"
            class="min-w-0 rounded-xl bg-background p-3 text-foreground sm:p-4"
        >
            <div class="grid min-w-0 gap-8 md:grid-cols-2">
                @for (density of densities; track density.value) {
                    <section class="min-w-0 space-y-3">
                        <h3 class="text-sm font-medium">{{ density.label }}</h3>
                        <ui-select [density]="density.value">
                            <ui-select-trigger [aria-label]="'Select density: ' + density.label">
                                <ui-select-value placeholder="Choose a fruit" />
                            </ui-select-trigger>
                            <ui-select-content [alignItemWithTrigger]="false" align="start">
                                @for (fruit of fruits; track fruit.value) {
                                    <ui-select-item [value]="fruit.value">
                                        {{ fruit.label }}
                                    </ui-select-item>
                                }
                            </ui-select-content>
                        </ui-select>
                        <p class="text-sm text-muted-foreground">{{ density.description }}</p>
                    </section>
                }
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Selected item aligned with the trigger</h3>
                    <ui-select defaultValue="banana" class="w-full max-w-64">
                        <ui-select-trigger aria-label="Aligned fruit selection">
                            <ui-select-value placeholder="Choose a fruit" />
                        </ui-select-trigger>
                        <ui-select-content>
                            <ui-select-group>
                                <ui-select-label>Fruits</ui-select-label>
                                @for (fruit of fruits; track fruit.value) {
                                    <ui-select-item [value]="fruit.value">
                                        {{ fruit.label }}
                                    </ui-select-item>
                                }
                            </ui-select-group>
                        </ui-select-content>
                    </ui-select>
                    <p class="text-sm text-muted-foreground">
                        Start typing a name. Tapping opens the list below the input.
                    </p>
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">List below input</h3>
                    <ui-select class="w-full max-w-64" placeholder="Choose a theme">
                        <ui-select-trigger aria-label="Interface theme">
                            <ui-select-value />
                        </ui-select-trigger>
                        <ui-select-content [alignItemWithTrigger]="false" align="start">
                            <ui-select-item value="light">Light</ui-select-item>
                            <ui-select-item value="dark">Dark</ui-select-item>
                            <ui-select-item value="system">System</ui-select-item>
                        </ui-select-content>
                    </ui-select>
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Groups and a separator</h3>
                    <ui-select>
                        <ui-select-trigger aria-label="Project section">
                            <ui-select-value placeholder="Choose a section" />
                        </ui-select-trigger>
                        <ui-select-content [alignItemWithTrigger]="false">
                            <ui-select-group>
                                <ui-select-label>Product</ui-select-label>
                                <ui-select-item value="design">Design</ui-select-item>
                                <ui-select-item value="development">Development</ui-select-item>
                            </ui-select-group>
                            <ui-select-separator />
                            <ui-select-group>
                                <ui-select-label>Team</ui-select-label>
                                <ui-select-item value="support">Support</ui-select-item>
                                <ui-select-item value="billing" disabled>
                                    Billing unavailable
                                </ui-select-item>
                            </ui-select-group>
                        </ui-select-content>
                    </ui-select>
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Long list</h3>
                    <ui-select defaultValue="zone-18">
                        <ui-select-trigger aria-label="Time zone">
                            <ui-select-value />
                        </ui-select-trigger>
                        <ui-select-content class="max-h-64">
                            <ui-select-group>
                                <ui-select-label>Time zones</ui-select-label>
                                @for (zone of zones; track zone.value) {
                                    <ui-select-item [value]="zone.value">
                                        {{ zone.label }}
                                    </ui-select-item>
                                }
                            </ui-select-group>
                        </ui-select-content>
                    </ui-select>
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Virtual list with 5000 options</h3>
                    <p class="text-sm text-muted-foreground">
                        Only visible options are rendered. Search covers all 5000 labels; every 25th
                        option is unavailable.
                    </p>
                    @if (virtualOptions(); as options) {
                        <label class="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                [checked]="virtualSearch()"
                                (change)="setVirtualSearch($event)"
                            />
                            Search the virtual list
                        </label>
                        <ui-select
                            virtualScroll
                            [items]="options"
                            [searchable]="virtualSearch()"
                            [(value)]="virtualValue"
                            searchPlaceholder="Search 5000 options"
                        >
                            <ui-select-trigger aria-label="Virtual selection from 5000 options">
                                <ui-select-value placeholder="Choose an option" />
                            </ui-select-trigger>
                            <ui-select-content />
                        </ui-select>
                        <p class="text-sm text-muted-foreground">Selected: {{ virtualValue() }}</p>
                    } @else {
                        <button
                            uiButton
                            type="button"
                            variant="outline"
                            (click)="loadVirtualOptions()"
                        >
                            Load 5000 options
                        </button>
                    }
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Sizes</h3>
                    @for (size of sizes; track size) {
                        <ui-select defaultValue="comfortable">
                            <ui-select-trigger [size]="size" [aria-label]="'Select size: ' + size">
                                <ui-select-value />
                            </ui-select-trigger>
                            <ui-select-content [alignItemWithTrigger]="false">
                                <ui-select-item value="comfortable">
                                    {{ size }} — input size
                                </ui-select-item>
                            </ui-select-content>
                        </ui-select>
                    }
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Invalid, disabled and read-only states</h3>
                    <ui-select invalid required>
                        <ui-select-trigger
                            aria-label="Required selection"
                            aria-describedby="select-required-hint"
                        >
                            <ui-select-value />
                        </ui-select-trigger>
                        <ui-select-content>
                            <ui-select-item value="ready">Done</ui-select-item>
                        </ui-select-content>
                    </ui-select>
                    <p id="select-required-hint" class="text-sm text-destructive">
                        Select a value to continue.
                    </p>
                    <ui-select disabled defaultValue="disabled">
                        <ui-select-trigger aria-label="Disabled selection">
                            <ui-select-value />
                        </ui-select-trigger>
                        <ui-select-content>
                            <ui-select-item value="disabled">Disabled</ui-select-item>
                        </ui-select-content>
                    </ui-select>
                    <ui-select readonly defaultValue="readonly">
                        <ui-select-trigger aria-label="Read-only selection">
                            <ui-select-value />
                        </ui-select-trigger>
                        <ui-select-content>
                            <ui-select-item value="readonly">Read only</ui-select-item>
                        </ui-select-content>
                    </ui-select>
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Multiple values and search</h3>
                    <ui-select
                        multiple
                        searchable
                        [(value)]="selectedFruits"
                        searchPlaceholder="Search fruits"
                    >
                        <ui-select-trigger aria-label="Multiple fruits">
                            <ui-select-value />
                        </ui-select-trigger>
                        <ui-select-content [searchSize]="'sm'">
                            <ui-select-group>
                                @for (fruit of fruits; track fruit.value) {
                                    <ui-select-item [value]="fruit.value">
                                        {{ fruit.label }}
                                    </ui-select-item>
                                }
                            </ui-select-group>
                        </ui-select-content>
                    </ui-select>
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Angular Forms</h3>
                    <label uiLabel for="select-reactive">Currency with FormControl</label>
                    <ui-select [formControl]="currency">
                        <ui-select-trigger id="select-reactive">
                            <ui-select-value />
                        </ui-select-trigger>
                        <ui-select-content [alignItemWithTrigger]="false">
                            <ui-select-item value="USD">US dollar</ui-select-item>
                            <ui-select-item value="EUR">Euro</ui-select-item>
                        </ui-select-content>
                    </ui-select>
                    <label uiLabel for="select-signal">Currency with Signal Forms</label>
                    <ui-select [formField]="profileForm.currency">
                        <ui-select-trigger id="select-signal">
                            <ui-select-value />
                        </ui-select-trigger>
                        <ui-select-content [alignItemWithTrigger]="false">
                            <ui-select-item value="USD">US dollar</ui-select-item>
                            <ui-select-item value="EUR">Euro</ui-select-item>
                        </ui-select-content>
                    </ui-select>
                    <p class="text-sm text-muted-foreground">Selected: {{ profile().currency }}</p>
                    <button
                        uiButton
                        variant="outline"
                        (click)="currency.reset(); profileForm().reset({ currency: 'USD' })"
                    >
                        Reset values
                    </button>
                </section>
                <section class="min-w-0 space-y-3" dir="rtl">
                    <h3 class="text-sm font-medium">اتجاه النص</h3>
                    <ui-select defaultValue="ar">
                        <ui-select-trigger aria-label="اللغة">
                            <ui-select-value />
                        </ui-select-trigger>
                        <ui-select-content>
                            <ui-select-group>
                                <ui-select-label>اللغات</ui-select-label>
                                <ui-select-item value="ar">العربية</ui-select-item>
                                <ui-select-item value="en">الإنجليزية</ui-select-item>
                            </ui-select-group>
                        </ui-select-content>
                    </ui-select>
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Native form and reset</h3>
                    <form class="space-y-3" (submit)="$event.preventDefault()">
                        <ui-select name="plan" defaultValue="standard">
                            <ui-select-trigger aria-label="Plan">
                                <ui-select-value />
                            </ui-select-trigger>
                            <ui-select-content [alignItemWithTrigger]="false">
                                <ui-select-item value="standard">Standard</ui-select-item>
                                <ui-select-item value="pro">Professional</ui-select-item>
                            </ui-select-content>
                        </ui-select>
                        <button uiButton type="reset" variant="outline">Reset plan</button>
                    </form>
                </section>
            </div>
            <button
                uiButton
                variant="outline"
                class="mt-6"
                [attr.aria-pressed]="dark()"
                (click)="dark.set(!dark())"
            >
                Dark Select theme
            </button>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectExamplesComponent {
    protected readonly densities: readonly {
        value: UiListDensity;
        label: string;
        description: string;
    }[] = [
        {
            value: 'compact',
            label: 'Compact list',
            description: '28 px rows with minimal spacing for dense panels.',
        },
        {
            value: 'default',
            label: 'Standard list',
            description: '36 px rows with more spacing. Used by default.',
        },
        {
            value: 'comfortable',
            label: 'Comfortable list',
            description: '44 px rows with larger gaps for comfortable touch interaction.',
        },
    ];

    protected readonly dark = signal(false);
    protected readonly sizes: readonly UiInputSize[] = ['xs', 'sm', 'default', 'lg', 'xl'];
    protected readonly fruits = [
        { value: 'apple', label: 'Apple' },
        { value: 'banana', label: 'Banana' },
        { value: 'orange', label: 'Orange' },
        { value: 'grape', label: 'Grape' },
        { value: 'pear', label: 'Pear' },
    ] as const;
    protected readonly zones = Array.from({ length: 27 }, (_, index) => ({
        value: `zone-${index}`,
        label: `GMT${index >= 12 ? '+' : ''}${index - 12}:00 — time zone ${index + 1}`,
    }));
    protected readonly selectedFruits = signal<UiSelectValue>(['apple']);
    protected readonly virtualOptions = signal<readonly UiSelectOption[] | null>(null);
    protected readonly virtualValue = signal<UiSelectValue>('option-4999');
    protected readonly virtualSearch = signal(true);
    protected readonly currency = new FormControl<UiSelectValue>('USD');
    protected readonly profile = signal<{ currency: UiSelectValue }>({ currency: 'USD' });
    protected readonly profileForm = form(this.profile, (path) => required(path.currency));

    /**
     * Creates the full data set once on demand. Selecting the last available option
     * demonstrates opening at a distant row. The virtual viewport creates only the item views
     * it needs.
     */
    protected loadVirtualOptions(): void {
        if (this.virtualOptions() !== null) {
            return;
        }
        this.virtualOptions.set(
            Array.from({ length: 5000 }, (_, index): UiSelectOption => ({
                value: `option-${index + 1}`,
                label: `Option ${index + 1}`,
                disabled: (index + 1) % 25 === 0,
            })),
        );
    }

    /**
     * Toggles search to compare focus in the search field with Home and End navigation when the
     * field is absent.
     *
     * @param event Native change event from the example toggle.
     */
    protected setVirtualSearch(event: Event): void {
        if (event.target instanceof HTMLInputElement) {
            this.virtualSearch.set(event.target.checked);
        }
    }
}

import type { UiListDensity } from '@ui/utils';
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormField, form, required } from '@angular/forms/signals';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { UiIconComponent } from '@ui/utils';
import { Globe } from '@lucide/icons';
import {
    UiComboboxComponent,
    UiComboboxContentComponent,
    UiComboboxInputComponent,
    UiComboboxItemComponent,
    UiComboboxListComponent,
    UiComboboxEmptyComponent,
    UiComboboxGroupComponent,
    UiComboboxLabelComponent,
    UiComboboxSeparatorComponent,
    UiComboboxChipsComponent,
    UiComboboxChipComponent,
    UiComboboxChipsInputComponent,
    UiComboboxTriggerComponent,
} from '@ui/components/combobox';
import type { UiComboboxValue } from '@ui/components/combobox';
import { UiInputGroupAddonComponent } from '@ui/components/input-group';
import { UiButtonComponent } from '@ui/components/button';

/**
 * Exercises search, chips, groups, a separate trigger, and forms. Passing labels through items
 * makes them available before the panel opens.
 */
@Component({
    selector: 'iex-combobox-examples',
    imports: [
        FormField,
        ReactiveFormsModule,
        RouterLink,
        UiIconComponent,
        UiInputGroupAddonComponent,
        UiButtonComponent,
        UiComboboxComponent,
        UiComboboxContentComponent,
        UiComboboxInputComponent,
        UiComboboxItemComponent,
        UiComboboxListComponent,
        UiComboboxEmptyComponent,
        UiComboboxGroupComponent,
        UiComboboxLabelComponent,
        UiComboboxSeparatorComponent,
        UiComboboxChipsComponent,
        UiComboboxChipComponent,
        UiComboboxChipsInputComponent,
        UiComboboxTriggerComponent,
    ],
    template: `
        <div [class.dark]="dark()" class="min-w-0 rounded-lg bg-background p-2 text-foreground">
            <div class="grid min-w-0 gap-8 md:grid-cols-2 xl:grid-cols-3">
                @for (density of densities; track density.value) {
                    <section class="min-w-0 space-y-3">
                        <h3 class="text-sm font-medium">{{ density.label }}</h3>
                        <ui-combobox [density]="density.value" [items]="frameworks">
                            <ui-combobox-input
                                [aria-label]="'Combobox density: ' + density.label"
                            />
                            <ui-combobox-content>
                                <ui-combobox-list>
                                    <ui-combobox-empty />
                                    @for (item of frameworks; track item.value) {
                                        <ui-combobox-item
                                            [value]="item.value"
                                            [label]="item.label"
                                            [disabled]="item.disabled"
                                        >
                                            {{ item.label }}
                                        </ui-combobox-item>
                                    }
                                </ui-combobox-list>
                            </ui-combobox-content>
                        </ui-combobox>
                        <p class="text-sm text-muted-foreground">{{ density.description }}</p>
                    </section>
                }
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Search and clearing</h3>
                    <ui-combobox [items]="frameworks" defaultValue="angular" autoHighlight>
                        <ui-combobox-input showClear aria-label="Framework" />
                        <ui-combobox-content>
                            <ui-combobox-list>
                                <ui-combobox-empty>No results found</ui-combobox-empty>
                                @for (item of frameworks; track item.value) {
                                    <ui-combobox-item
                                        [value]="item.value"
                                        [label]="item.label"
                                        [disabled]="item.disabled"
                                    >
                                        {{ item.label }}
                                    </ui-combobox-item>
                                }
                            </ui-combobox-list>
                        </ui-combobox-content>
                    </ui-combobox>
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Multiple selection</h3>
                    <ui-combobox
                        #multipleBox="uiCombobox"
                        multiple
                        [items]="frameworks"
                        [(value)]="multiple"
                    >
                        <ui-combobox-chips>
                            @for (value of multipleBox.getSelectedValues(); track value) {
                                <ui-combobox-chip [value]="value">
                                    {{ label(value) }}
                                </ui-combobox-chip>
                            }
                            <ui-combobox-chips-input
                                aria-label="Add framework"
                                placeholder="Add…"
                            />
                        </ui-combobox-chips>
                        <ui-combobox-content>
                            <ui-combobox-list>
                                <ui-combobox-empty>No results found</ui-combobox-empty>
                                @for (item of frameworks; track item.value) {
                                    <ui-combobox-item
                                        [value]="item.value"
                                        [label]="item.label"
                                        [disabled]="item.disabled"
                                    >
                                        {{ item.label }}
                                    </ui-combobox-item>
                                }
                            </ui-combobox-list>
                        </ui-combobox-content>
                    </ui-combobox>
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Search within a panel</h3>
                    <ui-combobox [items]="frameworks" placeholder="Choose a technology">
                        <ui-combobox-trigger aria-label="Technology" />
                        <ui-combobox-content>
                            <ui-combobox-input
                                [showTrigger]="false"
                                placeholder="Search technologies"
                                aria-label="Search technologies"
                            />
                            <ui-combobox-list>
                                <ui-combobox-empty>No matches</ui-combobox-empty>
                                @for (item of frameworks; track item.value) {
                                    <ui-combobox-item
                                        [value]="item.value"
                                        [label]="item.label"
                                        [disabled]="item.disabled"
                                    >
                                        {{ item.label }}
                                    </ui-combobox-item>
                                }
                            </ui-combobox-list>
                        </ui-combobox-content>
                    </ui-combobox>
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Groups and addons</h3>
                    <ui-combobox placeholder="City">
                        <ui-combobox-input aria-label="City">
                            <ui-input-group-addon align="inline-start">
                                <ui-icon [icon]="globe" />
                            </ui-input-group-addon>
                        </ui-combobox-input>
                        <ui-combobox-content>
                            <ui-combobox-list>
                                <ui-combobox-empty>City not found</ui-combobox-empty>
                                <ui-combobox-group>
                                    <ui-combobox-label>Russia</ui-combobox-label>
                                    <ui-combobox-item value="moscow">Moscow</ui-combobox-item>
                                    <ui-combobox-item value="kazan">Kazan</ui-combobox-item>
                                </ui-combobox-group>
                                <ui-combobox-separator />
                                <ui-combobox-group>
                                    <ui-combobox-label>UAE</ui-combobox-label>
                                    <ui-combobox-item value="dubai">Dubai</ui-combobox-item>
                                    <ui-combobox-item value="abu-dhabi">Abu Dhabi</ui-combobox-item>
                                </ui-combobox-group>
                            </ui-combobox-list>
                        </ui-combobox-content>
                    </ui-combobox>
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Custom content</h3>
                    <ui-combobox [items]="people" placeholder="Member">
                        <ui-combobox-input aria-label="Project member" />
                        <ui-combobox-content>
                            <ui-combobox-list>
                                @for (person of people; track person.value) {
                                    <ui-combobox-item
                                        [value]="person.value"
                                        [label]="person.label"
                                        [keywords]="[person.email]"
                                    >
                                        <span class="flex items-center gap-2">
                                            <span
                                                class="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs"
                                            >
                                                {{ person.initials }}
                                            </span>
                                            <span class="flex min-w-0 flex-col">
                                                <span>{{ person.label }}</span>
                                                <span class="text-xs text-muted-foreground">
                                                    {{ person.email }}
                                                </span>
                                            </span>
                                        </span>
                                    </ui-combobox-item>
                                }
                            </ui-combobox-list>
                        </ui-combobox-content>
                    </ui-combobox>
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Signal Forms</h3>
                    <ui-combobox [items]="frameworks" [formField]="signalForm.framework">
                        <ui-combobox-input aria-label="Technology in a signal form" showClear />
                        <ui-combobox-content>
                            <ui-combobox-list>
                                @for (item of frameworks; track item.value) {
                                    <ui-combobox-item
                                        [value]="item.value"
                                        [label]="item.label"
                                        [disabled]="item.disabled"
                                    >
                                        {{ item.label }}
                                    </ui-combobox-item>
                                }
                            </ui-combobox-list>
                        </ui-combobox-content>
                    </ui-combobox>
                    <p class="text-xs text-muted-foreground">
                        {{
                            signalForm.framework().valid() ? 'Value selected' : 'Required selection'
                        }}
                    </p>
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Reactive Forms</h3>
                    <ui-combobox [items]="frameworks" [formControl]="control">
                        <ui-combobox-input aria-label="Technology in a reactive form" />
                        <ui-combobox-content>
                            <ui-combobox-list>
                                @for (item of frameworks; track item.value) {
                                    <ui-combobox-item
                                        [value]="item.value"
                                        [label]="item.label"
                                        [disabled]="item.disabled"
                                    >
                                        {{ item.label }}
                                    </ui-combobox-item>
                                }
                            </ui-combobox-list>
                        </ui-combobox-content>
                    </ui-combobox>
                    <button
                        uiButton
                        type="button"
                        variant="outline"
                        size="sm"
                        (click)="control.reset()"
                    >
                        Reset selection
                    </button>
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Disabled input and error</h3>
                    <ui-combobox disabled>
                        <ui-combobox-input placeholder="Disabled" aria-label="Disabled search" />
                    </ui-combobox>
                    <ui-combobox invalid>
                        <ui-combobox-input aria-label="Search with an error" />
                    </ui-combobox>
                </section>
                <section class="min-w-0 space-y-3" dir="rtl">
                    <h3 class="text-sm font-medium">اختيار المدينة</h3>
                    <ui-combobox placeholder="اختر مدينة">
                        <ui-combobox-input aria-label="المدينة" showClear />
                        <ui-combobox-content>
                            <ui-combobox-list>
                                <ui-combobox-item value="dubai">دبي</ui-combobox-item>
                                <ui-combobox-item value="abu-dhabi">أبو ظبي</ui-combobox-item>
                            </ui-combobox-list>
                        </ui-combobox-content>
                    </ui-combobox>
                </section>
                <section class="min-w-0 space-y-3">
                    <h3 class="text-sm font-medium">Virtual list</h3>
                    <p class="text-sm text-muted-foreground">
                        Use Arrow Up to wrap to the last location or search for alias-4012.
                    </p>
                    @if (showLocations()) {
                        <ui-combobox virtualScroll autoHighlight [items]="locations()">
                            <ui-combobox-input aria-label="Virtual combobox search" />
                            <ui-combobox-content>
                                <ui-combobox-list>
                                    <ui-combobox-empty>No locations found</ui-combobox-empty>
                                </ui-combobox-list>
                            </ui-combobox-content>
                        </ui-combobox>
                    } @else {
                        <button
                            uiButton
                            type="button"
                            variant="outline"
                            (click)="showLocations.set(true)"
                        >
                            Try 5000 combobox options
                        </button>
                    }
                </section>
            </div>
            <button
                uiButton
                type="button"
                variant="outline"
                class="mt-6"
                (click)="dark.update(toggle)"
            >
                Toggle list theme
            </button>
            <p class="mt-4 text-sm">
                <a routerLink="/docs/ui-sdk" fragment="sdk-remote-options" class="underline">
                    Try a Combobox with HTTP search and pagination
                </a>
            </p>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComboboxExamplesComponent {
    protected readonly showLocations = signal(false);
    /**
     * Creates the large data set only when the user starts the example. Each item includes a
     * label, group, and search alias.
     */
    protected readonly locations = computed(() =>
        Array.from({ length: 5000 }, (_, index) => ({
            value: 'location-' + index,
            label: 'Location ' + index,
            group: 'Zone ' + Math.floor(index / 1000),
            keywords: ['alias-' + index],
            disabled: index === 4998,
        })),
    );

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

    protected readonly frameworks = [
        { value: 'angular', label: 'Angular', disabled: false },
        { value: 'react', label: 'React', disabled: false },
        { value: 'vue', label: 'Vue', disabled: false },
        { value: 'svelte', label: 'Svelte', disabled: false },
        { value: 'solid', label: 'Solid', disabled: false },
        { value: 'legacy', label: 'Outdated version', disabled: true },
    ];
    protected readonly people = [
        { value: 'anna', label: 'Anna Petrova', initials: 'AP', email: 'anna@example.com' },
        { value: 'ivan', label: 'Ivan Smirnov', initials: 'IS', email: 'ivan@example.com' },
    ];
    protected readonly multiple = signal<UiComboboxValue>(['angular', 'vue']);
    protected readonly control = new FormControl<UiComboboxValue>('react');
    protected readonly formModel = signal<{ framework: UiComboboxValue }>({ framework: null });
    protected readonly signalForm = form(this.formModel, (schema) => required(schema.framework));
    protected readonly globe = Globe;
    protected readonly dark = signal(false);

    /**
     * Looks up a chip label by its stable model ID.
     */
    protected label(value: string): string {
        return this.frameworks.find((item) => item.value === value)?.label ?? value;
    }

    /**
     * Changes the local theme for the examples and their portals.
     */
    protected readonly toggle = (value: boolean): boolean => !value;
}

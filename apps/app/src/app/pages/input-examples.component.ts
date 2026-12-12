import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { UiIconComponent } from '@ui/utils';
import { Info } from '@lucide/icons';

import {
    inputSizeVariants,
    UiInputDirective,
    UiInputOverlayLabelDirective,
    UiTextInputComponent,
} from '@ui/components/input';
import type { UiInputSize } from '@ui/components/input';
import { UiButtonComponent } from '@ui/components/button';
import { UiPasswordInputComponent } from '@ui/components/password-input';
import {
    UiCommandComponent,
    UiCommandInputComponent,
    UiCommandListComponent,
    UiCommandItemComponent,
    UiCommandEmptyComponent,
} from '@ui/components/command';
import {
    UiComboboxComponent,
    UiComboboxInputComponent,
    UiComboboxContentComponent,
    UiComboboxListComponent,
    UiComboboxItemComponent,
    UiComboboxEmptyComponent,
    UiComboboxChipsComponent,
    UiComboboxChipComponent,
    UiComboboxChipsInputComponent,
    UiComboboxTriggerComponent,
} from '@ui/components/combobox';
import type { UiComboboxValue } from '@ui/components/combobox';
import { UiDatePickerComponent } from '@ui/components/date-picker';
import { UiTextareaDirective } from '@ui/components/textarea';
import { UiButtonGroupComponent } from '@ui/components/button-group';
import { UiBadgeComponent } from '@ui/components/badge';
import {
    UiFieldComponent,
    UiFieldDescriptionComponent,
    UiFieldGroupComponent,
    UiFieldLabelDirective,
} from '@ui/components/field';
import {
    UiInputGroupComponent,
    UiInputGroupInputDirective,
    UiInputGroupAddonComponent,
    UiInputGroupTextComponent,
} from '@ui/components/input-group';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';

/**
 * Two independent colors for a custom input palette.
 *
 * CSS inheritance lets all fields use the palette without per-field classes.
 */
interface InputExamplePalette {
    readonly border: string;
    readonly background: string;
}

/**
 * Demonstrates native Input features in a consistent form layout.
 *
 * Fields use typed Angular adapters or native browser values. Actions validate locally. The
 * file example displays only the selected filename and never uploads the file.
 */
@Component({
    selector: 'iex-input-examples',
    imports: [
        ReactiveFormsModule,
        UiIconComponent,
        UiInputDirective,
        UiTextInputComponent,
        UiInputOverlayLabelDirective,
        UiButtonComponent,
        UiButtonGroupComponent,
        UiPasswordInputComponent,
        UiCommandComponent,
        UiCommandInputComponent,
        UiCommandListComponent,
        UiCommandItemComponent,
        UiCommandEmptyComponent,
        UiComboboxComponent,
        UiComboboxInputComponent,
        UiComboboxContentComponent,
        UiComboboxListComponent,
        UiComboboxItemComponent,
        UiComboboxEmptyComponent,
        UiComboboxChipsComponent,
        UiComboboxChipComponent,
        UiComboboxChipsInputComponent,
        UiComboboxTriggerComponent,
        UiDatePickerComponent,
        UiTextareaDirective,
        UiBadgeComponent,
        UiFieldComponent,
        UiFieldDescriptionComponent,
        UiFieldGroupComponent,
        UiFieldLabelDirective,
        UiInputGroupComponent,
        UiInputGroupInputDirective,
        UiInputGroupAddonComponent,
        UiInputGroupTextComponent,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    template: `
        <div
            [class.dark]="dark()"
            [class]="sizeClasses()"
            [style.--input]="palette()?.border ?? null"
            [style.--input-background]="palette()?.background ?? null"
            class="min-w-0 rounded-xl bg-background text-foreground"
        >
            <div
                class="mb-6 flex flex-wrap items-center gap-2"
                role="group"
                aria-label="Input size"
            >
                @for (option of sizes; track option.value) {
                    <button
                        uiButton
                        variant="outline"
                        [attr.aria-pressed]="selectedSize() === option.value"
                        (click)="selectedSize.set(option.value)"
                    >
                        {{ option.label }}
                    </button>
                }
            </div>
            <div class="grid min-w-0 gap-8 md:grid-cols-2">
                <section class="min-w-0 space-y-3" data-example="input-basic">
                    <h3 class="text-sm font-medium">Default input</h3>
                    <input
                        uiInput
                        [uiSize]="selectedSize()"
                        placeholder="Enter text"
                        aria-label="Basic input"
                    />
                    <ui-field>
                        <label uiFieldLabel for="input-username">Username</label>
                        <input
                            uiInput
                            [uiSize]="selectedSize()"
                            id="input-username"
                            name="username"
                            autocomplete="username"
                            placeholder="Enter your name"
                            aria-describedby="input-username-description"
                        />
                        <ui-field-description id="input-username-description">
                            A unique name for your account.
                        </ui-field-description>
                    </ui-field>
                </section>

                <section class="min-w-0 space-y-3" data-example="input-states">
                    <h3 class="text-sm font-medium">States</h3>
                    <ui-field disabled>
                        <label uiFieldLabel for="input-disabled">Disabled input</label>
                        <input
                            uiInput
                            [uiSize]="selectedSize()"
                            id="input-disabled"
                            disabled
                            placeholder="Email"
                            aria-describedby="input-disabled-description"
                        />
                        <ui-field-description id="input-disabled-description">
                            Editing is currently unavailable.
                        </ui-field-description>
                    </ui-field>
                    <ui-field invalid>
                        <label uiFieldLabel for="input-invalid">Error</label>
                        <input
                            uiInput
                            [uiSize]="selectedSize()"
                            id="input-invalid"
                            value="Invalid value"
                            aria-invalid="true"
                            aria-describedby="input-invalid-description"
                        />
                        <ui-field-description id="input-invalid-description">
                            Check the value you entered.
                        </ui-field-description>
                    </ui-field>
                    <ui-field>
                        <label uiFieldLabel for="input-readonly">Read only</label>
                        <input
                            uiInput
                            [uiSize]="selectedSize()"
                            id="input-readonly"
                            readonly
                            value="Text can be selected and copied"
                        />
                    </ui-field>
                </section>

                <section class="min-w-0 space-y-3" data-example="input-field-group">
                    <h3 class="text-sm font-medium">Field group</h3>
                    <form [formGroup]="contact" (ngSubmit)="submitContact()">
                        <ui-field-group>
                            <ui-field
                                [invalid]="
                                    contact.controls.name.invalid && contact.controls.name.touched
                                "
                            >
                                <label uiFieldLabel for="input-contact-name">Name</label>
                                <input
                                    uiInput
                                    [uiSize]="selectedSize()"
                                    id="input-contact-name"
                                    formControlName="name"
                                    autocomplete="name"
                                    placeholder="Anna"
                                    [attr.aria-invalid]="
                                        contact.controls.name.invalid &&
                                        contact.controls.name.touched
                                            ? 'true'
                                            : null
                                    "
                                />
                            </ui-field>
                            <ui-field
                                [invalid]="
                                    contact.controls.email.invalid && contact.controls.email.touched
                                "
                            >
                                <label uiFieldLabel for="input-contact-email">Email</label>
                                <input
                                    uiInput
                                    [uiSize]="selectedSize()"
                                    id="input-contact-email"
                                    formControlName="email"
                                    type="email"
                                    autocomplete="email"
                                    placeholder="name@example.com"
                                    aria-describedby="input-contact-hint"
                                    [attr.aria-invalid]="
                                        contact.controls.email.invalid &&
                                        contact.controls.email.touched
                                            ? 'true'
                                            : null
                                    "
                                />
                                <ui-field-description id="input-contact-hint">
                                    Notifications will be sent to this address.
                                </ui-field-description>
                            </ui-field>
                            <ui-field orientation="horizontal" class="flex-wrap">
                                <button uiButton type="reset" variant="outline">Reset form</button>
                                <button uiButton type="submit">Save contact</button>
                            </ui-field>
                        </ui-field-group>
                    </form>
                </section>

                <section class="min-w-0 space-y-3" data-example="input-file">
                    <h3 class="text-sm font-medium">File and required value</h3>
                    <ui-field>
                        <label uiFieldLabel for="input-picture">Image</label>
                        <input
                            #picture
                            uiInput
                            [uiSize]="selectedSize()"
                            id="input-picture"
                            type="file"
                            accept="image/*"
                            aria-describedby="input-picture-description"
                            (change)="showFile(picture)"
                        />
                        <ui-field-description id="input-picture-description">
                            {{ fileName() || 'Choose an image. The file stays on your device.' }}
                        </ui-field-description>
                    </ui-field>
                    <ui-field>
                        <label uiFieldLabel for="input-required">
                            Required input
                            <span class="text-destructive" aria-hidden="true">*</span>
                        </label>
                        <input
                            uiInput
                            [uiSize]="selectedSize()"
                            id="input-required"
                            required
                            placeholder="Enter a value"
                            aria-describedby="input-required-description"
                        />
                        <ui-field-description id="input-required-description">
                            This field is required.
                        </ui-field-description>
                    </ui-field>
                </section>

                <section class="min-w-0 space-y-3" data-example="input-grid">
                    <h3 class="text-sm font-medium">Grid and badge</h3>
                    <div class="grid min-w-0 gap-4 sm:grid-cols-2">
                        <ui-field>
                            <label uiFieldLabel for="input-first-name">Name</label>
                            <input
                                uiInput
                                [uiSize]="selectedSize()"
                                id="input-first-name"
                                autocomplete="given-name"
                                placeholder="Anna"
                            />
                        </ui-field>
                        <ui-field>
                            <label uiFieldLabel for="input-last-name">Last name</label>
                            <input
                                uiInput
                                [uiSize]="selectedSize()"
                                id="input-last-name"
                                autocomplete="family-name"
                                placeholder="Ivanova"
                            />
                        </ui-field>
                    </div>
                    <ui-field>
                        <label uiFieldLabel for="input-webhook" class="flex items-center gap-2">
                            Webhook URL
                            <span uiBadge variant="secondary" class="ms-auto">Beta</span>
                        </label>
                        <input
                            uiInput
                            [uiSize]="selectedSize()"
                            id="input-webhook"
                            type="url"
                            placeholder="https://api.example.com/webhook"
                        />
                    </ui-field>
                </section>

                <section class="min-w-0 space-y-3" data-example="input-composition">
                    <h3 class="text-sm font-medium">Buttons and addons</h3>
                    <ui-field orientation="horizontal" class="items-center">
                        <input
                            #inlineSearch
                            uiInput
                            [uiSize]="selectedSize()"
                            type="search"
                            placeholder="Search…"
                            aria-label="Search with an adjacent button"
                        />
                        <button
                            uiButton
                            class="h-[var(--ui-input-control-height)]"
                            (click)="search(inlineSearch.value)"
                        >
                            Search
                        </button>
                    </ui-field>
                    <ui-button-group aria-label="Combined search" class="w-full">
                        <input
                            #groupSearch
                            uiInput
                            [uiSize]="selectedSize()"
                            placeholder="Enter a search query"
                            aria-label="Combined search query"
                        />
                        <button uiButton variant="outline" (click)="search(groupSearch.value)">
                            Search
                        </button>
                    </ui-button-group>
                    <ui-field>
                        <label uiFieldLabel for="input-website">Website address</label>
                        <ui-input-group [size]="selectedSize()">
                            <input uiInputGroupInput id="input-website" placeholder="example.com" />
                            <ui-input-group-addon>
                                <ui-input-group-text>https://</ui-input-group-text>
                            </ui-input-group-addon>
                            <ui-input-group-addon align="inline-end">
                                <ui-icon [icon]="infoIcon" />
                            </ui-input-group-addon>
                        </ui-input-group>
                    </ui-field>
                </section>

                <section class="min-w-0 space-y-3" data-example="input-form">
                    <h3 class="text-sm font-medium">Form with country selection</h3>
                    <form
                        #addressForm
                        class="space-y-4 [--control-height:var(--ui-input-control-height)]"
                        (submit)="submitAddress($event, addressForm)"
                    >
                        <ui-field>
                            <label uiFieldLabel for="input-address-name">Recipient name</label>
                            <input
                                uiInput
                                [uiSize]="selectedSize()"
                                id="input-address-name"
                                name="recipient"
                                autocomplete="name"
                                required
                                placeholder="Anna Ivanova"
                            />
                        </ui-field>
                        <div class="grid min-w-0 gap-4 sm:grid-cols-2">
                            <ui-field>
                                <label uiFieldLabel for="input-phone">Phone</label>
                                <input
                                    uiInput
                                    [uiSize]="selectedSize()"
                                    id="input-phone"
                                    name="phone"
                                    type="tel"
                                    autocomplete="tel"
                                    placeholder="+7 (000) 000-00-00"
                                />
                            </ui-field>
                            <ui-field>
                                <label uiFieldLabel for="input-country">Country</label>
                                <ui-select
                                    searchable
                                    searchPlaceholder="Search countries"
                                    name="country"
                                    [(value)]="country"
                                >
                                    <ui-select-trigger id="input-country">
                                        <ui-select-value placeholder="Choose a country" />
                                    </ui-select-trigger>
                                    <ui-select-content [searchSize]="selectedSize()">
                                        <ui-select-item value="ae">UAE</ui-select-item>
                                        <ui-select-item value="kz">Kazakhstan</ui-select-item>
                                        <ui-select-item value="ge">Georgia</ui-select-item>
                                    </ui-select-content>
                                </ui-select>
                            </ui-field>
                        </div>
                        <ui-field>
                            <label uiFieldLabel for="input-address">Address</label>
                            <input
                                uiInput
                                [uiSize]="selectedSize()"
                                id="input-address"
                                name="address"
                                autocomplete="street-address"
                                placeholder="Street, building"
                            />
                        </ui-field>
                        <div class="flex flex-wrap gap-2">
                            <button uiButton variant="outline" type="reset">Clear address</button>
                            <button uiButton type="submit">Accept address</button>
                        </div>
                    </form>
                </section>

                <section class="min-w-0 space-y-3" data-example="input-clear">
                    <h3 class="text-sm font-medium">Clearing and custom height</h3>
                    <ui-field>
                        <label uiFieldLabel for="input-clearable">Clearable input</label>
                        <ui-text-input
                            [size]="selectedSize()"
                            id="input-clearable"
                            clearable
                            [(value)]="clearableText"
                            autocomplete="off"
                        />
                    </ui-field>
                    <ui-field>
                        <label uiFieldLabel for="input-custom-height">40 px input</label>
                        <input
                            uiInput
                            [uiSize]="selectedSize()"
                            id="input-custom-height"
                            class="h-10"
                            placeholder="Custom size"
                        />
                    </ui-field>
                    <ui-text-input
                        [size]="selectedSize()"
                        id="input-overlay"
                        clearable
                        [(value)]="overlayText"
                    >
                        <label uiInputOverlayLabel for="input-overlay">Floating label</label>
                    </ui-text-input>
                </section>

                <section class="min-w-0 space-y-3" data-example="input-search-sizes">
                    <h3 class="text-sm font-medium">Search and related controls</h3>
                    <ui-combobox clearable placeholder="Currency" [(value)]="currency">
                        <ui-combobox-input
                            [size]="selectedSize()"
                            aria-label="Currency in the selected size"
                        />
                        <ui-combobox-content>
                            <ui-combobox-list>
                                <ui-combobox-empty>No results found</ui-combobox-empty>
                                <ui-combobox-item value="usd">USD</ui-combobox-item>
                                <ui-combobox-item value="eur">EUR</ui-combobox-item>
                            </ui-combobox-list>
                        </ui-combobox-content>
                    </ui-combobox>
                    <label uiFieldLabel for="input-sized-password">
                        Password in the selected size
                    </label>
                    <ui-password-input
                        id="input-sized-password"
                        [size]="selectedSize()"
                        value="example-password"
                        toggleMask
                        clearable
                    />
                    <ui-command class="rounded-lg border">
                        <ui-command-input
                            [size]="selectedSize()"
                            aria-label="Command search in the selected size"
                            placeholder="Search commands…"
                        />
                        <ui-command-list>
                            <ui-command-empty>Command not found</ui-command-empty>
                            <ui-command-item value="orders">Orders</ui-command-item>
                            <ui-command-item value="clients">Customers</ui-command-item>
                        </ui-command-list>
                    </ui-command>
                </section>

                <section class="min-w-0 space-y-3" data-example="input-rtl">
                    <h3 class="text-sm font-medium">RTL direction</h3>
                    <div dir="rtl" class="space-y-4">
                        <ui-field>
                            <label uiFieldLabel for="input-rtl">اسم المستخدم</label>
                            <input
                                uiInput
                                [uiSize]="selectedSize()"
                                id="input-rtl"
                                placeholder="أدخل الاسم"
                                autocomplete="username"
                            />
                            <ui-field-description>اختر اسماً فريداً لحسابك.</ui-field-description>
                        </ui-field>
                        <ui-text-input
                            [size]="selectedSize()"
                            id="input-rtl-clear"
                            clearable
                            [(value)]="rtlText"
                            aria-label="حقل قابل للمسح"
                        />
                    </div>
                </section>

                <section class="min-w-0 space-y-3" data-example="input-palette">
                    <h3 class="text-sm font-medium">Consistent input palette</h3>
                    <p class="text-sm text-muted-foreground">
                        --input sets the border color; --input-background sets the background. The
                        custom palette applies to every input in this example.
                    </p>
                    <ui-field>
                        <label uiFieldLabel for="input-palette-message">Comment</label>
                        <textarea
                            uiTextarea
                            id="input-palette-message"
                            placeholder="Write a comment"
                        ></textarea>
                    </ui-field>
                    <ui-field>
                        <label uiFieldLabel for="input-palette-currencies">Currencies</label>
                        <ui-combobox
                            #paletteBox="uiCombobox"
                            id="input-palette-currencies"
                            multiple
                            [items]="paletteCurrencies"
                            [(value)]="selectedCurrencies"
                        >
                            <ui-combobox-chips [size]="selectedSize()">
                                @for (value of paletteBox.getSelectedValues(); track value) {
                                    <ui-combobox-chip [value]="value">{{ value }}</ui-combobox-chip>
                                }
                                <ui-combobox-chips-input placeholder="Add currency" />
                            </ui-combobox-chips>
                            <ui-combobox-content>
                                <ui-combobox-empty>No results found</ui-combobox-empty>
                                <ui-combobox-list>
                                    @for (item of paletteCurrencies; track item.value) {
                                        <ui-combobox-item [value]="item.value">
                                            {{ item.label }}
                                        </ui-combobox-item>
                                    }
                                </ui-combobox-list>
                            </ui-combobox-content>
                        </ui-combobox>
                    </ui-field>
                    <ui-field>
                        <label uiFieldLabel for="input-palette-popup">Search in a dropdown</label>
                        <ui-combobox
                            id="input-palette-popup"
                            [items]="paletteCurrencies"
                            [(value)]="popupCurrency"
                        >
                            <ui-combobox-trigger
                                [size]="selectedSize()"
                                aria-label="Currency in a panel"
                            />
                            <ui-combobox-content>
                                <ui-combobox-input
                                    aria-label="Search currencies in the panel"
                                    [showTrigger]="false"
                                />
                                <ui-combobox-empty>No results found</ui-combobox-empty>
                                <ui-combobox-list>
                                    @for (item of paletteCurrencies; track item.value) {
                                        <ui-combobox-item [value]="item.value">
                                            {{ item.label }}
                                        </ui-combobox-item>
                                    }
                                </ui-combobox-list>
                            </ui-combobox-content>
                        </ui-combobox>
                    </ui-field>
                    <ui-field>
                        <label uiFieldLabel for="input-palette-date">Date</label>
                        <ui-date-picker
                            locale="en-US"
                            id="input-palette-date"
                            [size]="selectedSize()"
                            aria-label="Date with a custom palette"
                        />
                    </ui-field>
                </section>
            </div>
            <div class="mt-8 flex flex-wrap items-center gap-3">
                <button
                    uiButton
                    variant="outline"
                    [attr.aria-pressed]="dark()"
                    (click)="dark.set(!dark())"
                >
                    Dark Input theme
                </button>
                <button
                    uiButton
                    variant="outline"
                    [attr.aria-pressed]="customPalette()"
                    (click)="customPalette.set(!customPalette())"
                >
                    Custom input palette
                </button>
                <p role="status" class="min-w-0 text-sm text-muted-foreground">{{ status() }}</p>
            </div>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InputExamplesComponent {
    protected readonly selectedSize = signal<UiInputSize>('default');
    protected readonly sizes: readonly { readonly value: UiInputSize; readonly label: string }[] = [
        { value: 'xs', label: 'XS · 28 px' },
        { value: 'sm', label: 'SM · 32 px' },
        { value: 'default', label: 'Standard · 40 px' },
        { value: 'lg', label: 'LG · 48 px' },
        { value: 'xl', label: 'XL · 56 px' },
    ];
    protected readonly sizeClasses = computed(() => inputSizeVariants(this.selectedSize()));
    protected readonly dark = signal(false);
    protected readonly customPalette = signal(false);

    /**
     * Returns a high-contrast palette for the current demo theme.
     *
     * A null value removes local overrides and restores inheritance. Both colors change
     * together so users can compare them with the page background and semantic focus and error
     * colors.
     */
    protected readonly palette = computed<InputExamplePalette | null>(() => {
        if (!this.customPalette()) {
            return null;
        }

        return this.dark()
            ? { border: '#60a5fa', background: '#172554' }
            : { border: '#2563eb', background: '#eff6ff' };
    });

    protected readonly selectedCurrencies = signal<UiComboboxValue>(['USD']);
    protected readonly popupCurrency = signal<UiComboboxValue>('USD');
    protected readonly paletteCurrencies = [
        { value: 'USD', label: 'USD' },
        { value: 'EUR', label: 'EUR' },
    ];
    protected readonly status = signal('Try the form inputs and actions.');
    protected readonly fileName = signal('');
    protected readonly clearableText = signal('Editable text');
    protected readonly overlayText = signal('');
    protected readonly rtlText = signal('نص قابل للمسح');
    protected readonly country = signal('ae');
    protected readonly currency = signal('usd');
    protected readonly infoIcon = Info;
    protected readonly contact = new FormGroup({
        name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        email: new FormControl('', {
            nonNullable: true,
            validators: [Validators.required, Validators.email],
        }),
    });

    /**
     * Shows the selected filename without reading or uploading its contents. Canceling
     * selection clears the label.
     *
     * @param input Native file input.
     */
    protected showFile(input: HTMLInputElement): void {
        this.fileName.set(input.files?.item(0)?.name ?? '');
    }

    /**
     * Validates the typed contact form and shows its result locally. markAllAsTouched exposes
     * ARIA errors after the first submit attempt.
     */
    protected submitContact(): void {
        this.contact.markAllAsTouched();
        this.status.set(
            this.contact.valid
                ? 'Contact saved in this demo'
                : 'Enter a name and valid email address',
        );
    }

    /**
     * Handles the local address form using native constraint validation.
     *
     * @param event Form submission event.
     * @param form Native form whose constraints the browser checks.
     */
    protected submitAddress(event: Event, form: HTMLFormElement): void {
        event.preventDefault();
        this.status.set(
            form.reportValidity() ? 'Address accepted in this demo' : 'Complete the required field',
        );
    }

    /**
     * Connects a field to an external button for local search.
     *
     * @param value Current search query.
     */
    protected search(value: string): void {
        this.status.set(value.trim() ? `Search: ${value.trim()}` : 'Enter a search query');
    }
}

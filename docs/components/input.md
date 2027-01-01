# Input

Style a native text input on its own or as part of a composite field.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add input` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add input` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add input` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add input` | `bun install` |

Import from `@ui/components/input`.

## Anatomy

- `input[uiInput]` → [`UiInputDirective`](../../packages/ui/components/input/input.directive.ts)
- `ui-text-input` → [`UiTextInputComponent`](../../packages/ui/components/input/text-input.component.ts)
- `input[uiInputMask]` → [`UiInputMaskDirective`](../../packages/ui/components/input/input-mask.directive.ts)

## API

### UiInputDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom utility classes for the native field. Override the default size and padding without adding a wrapper. |
| uiSize | input | import("@angular/core").InputSignal&lt;UiInputSize&gt; | Sets the field density independently of the native `size` attribute. Defaults to the nearest configured input size or `default`. For example, `uiSize="lg"` sets a 48 px height, while `[size]="30"` still sets the native width in characters and works with Angular Forms. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shorthand for marking an error with `invalid` or `[invalid]`. When enabled, sets `aria-invalid="true"` and applies error styles. |
| aria-invalid | input | import("@angular/core").InputSignal&lt;UiInputAriaInvalid \| null \| undefined&gt; | Native ARIA state, including `grammar` and `spelling`. Preserves static attributes and `[aria-invalid]` bindings during initialization. Direct `[attr.aria-invalid]` updates made later survive clearing `invalid`. Use this input for repeated writes of the same value, since identical native writes are indistinguishable. |

### UiTextInputComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | model | import("@angular/core").ModelSignal&lt;string&gt; | String model for `[(value)]` and the Signal Forms adapter. Programmatic updates emit no synthetic input events. |
| touch | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | Notifies Signal Forms when editing ends on blur. Keeping this separate from `valueChange` supports validation and updates on blur. |
| size | input | import("@angular/core").InputSignal&lt;UiInputSize&gt; | Field and clear button size. Choose `xs`, `sm`, `default`/`md`, `lg`, or `xl`. The default 40 px height gives standard forms more room. Omit this setting to inherit the nearest configured input size. |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | ID of the underlying input for native label association. The wrapper omits the ID so the label targets the focusable element. |
| name | input | import("@angular/core").InputSignal&lt;string&gt; | Native field name used in `FormData`. An absent name omits the attribute instead of rendering the string `"null"`. |
| type | input | import("@angular/core").InputSignal&lt;UiTextInputType&gt; | Text input type compatible with the string model and clear action. Apply `uiInput` directly to file, date, and number inputs. |
| placeholder | input | import("@angular/core").InputSignal&lt;string&gt; | Hint for an empty field. Supply the accessible name separately with a label or ARIA. A single space enables `:placeholder-shown` for an overlay label. |
| autocomplete | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Native autocomplete hint, such as `email` or `given-name`. Defaults to the browser's own autofill policy. |
| inputmode | input | import("@angular/core").InputSignal&lt;UiTextInputMode \| null&gt; | Hints which on-screen keyboard to display without changing the field value. The clear button's logical position is independent of the keyboard layout. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Prevents editing and user actions in combination with the form's disabled state. Disabled fields leave the native tab order, while read-only fields remain focusable. |
| readonly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Allows focus, selection, and copying while preventing editing and clearing. Read-only fields retain the standard field styles. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Standalone error state. When `uiFormControl` is connected, the form bridge determines when to show errors. Native `aria-invalid` and error colors update together. |
| required | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Enables the native required constraint. Form metadata can also make the field required. |
| clearable | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shows a compact clear button only for an editable, nonempty field. The button and its spacing scale with the selected Input density. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Accessible name passed directly to the focusable input. Prefer a `for`/`id` association when a visible label is available. |
| aria-labelledby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | IDs of elements that name the inner input. The attribute is removed from the nonfocusable wrapper. |
| aria-describedby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Description IDs are combined with messages from the connected form. The shared form adapter utility removes duplicate IDs. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Wrapper classes for width and grid placement. Use `inputClass` to size the field itself. |
| inputClass | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Utilities that override the default Input styles on the native field. The clear button stays vertically centered at custom heights. |

### UiInputMaskDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| uiInputMask | input | import("@angular/core").InputSignal&lt;string&gt; | Punctuation separates # digit, A letter and * alphanumeric slots. |
| rawValue | model | import("@angular/core").ModelSignal&lt;string&gt; | Unformatted input characters, emitted after a complete composition or edit. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/input-examples.component.ts) for imports, state, and event handlers.

```html
<div
    [class.dark]="dark()"
    [class]="sizeClasses()"
    [style.--input]="palette()?.border ?? null"
    [style.--input-background]="palette()?.background ?? null"
    class="min-w-0 rounded-xl bg-background text-foreground"
>
    <div class="mb-6 flex flex-wrap items-center gap-2" role="group" aria-label="Input size">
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
                        [invalid]="contact.controls.name.invalid && contact.controls.name.touched"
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
                                contact.controls.name.invalid && contact.controls.name.touched
                                    ? 'true'
                                    : null
                            "
                        />
                    </ui-field>
                    <ui-field
                        [invalid]="contact.controls.email.invalid && contact.controls.email.touched"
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
                                contact.controls.email.invalid && contact.controls.email.touched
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
            <label for="input-caption">Clearable text</label>
            <ui-text-input
                [size]="selectedSize()"
                id="input-caption"
                clearable
                [(value)]="captionText"
            />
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
            <label uiFieldLabel for="input-sized-password">Password in the selected size</label>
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
                --input sets the border color; --input-background sets the background. The custom
                palette applies to every input in this example.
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
                    <ui-combobox-trigger [size]="selectedSize()" aria-label="Currency in a panel" />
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
        <button uiButton variant="outline" [attr.aria-pressed]="dark()" (click)="dark.set(!dark())">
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
```

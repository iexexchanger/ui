# Checkbox

Toggle a choice or show a partially selected group.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add checkbox` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add checkbox` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add checkbox` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add checkbox` | `bun install` |

Import from `@ui/components/checkbox`.

## Anatomy

- `ui-checkbox` → [`UiCheckboxComponent`](../../packages/ui/components/checkbox/checkbox.component.ts)

## API

### UiCheckboxComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | ID of the input targeted by an external `label[for]`. Removes the host ID to prevent duplicates. |
| checked | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Boolean model shared by `[(checked)]`, ControlValueAccessor, and Signal Forms. The mixed state never introduces a string value. |
| defaultChecked | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Initial selection and native reset value for a standalone checkbox. Explicit `checked` and Angular Forms take precedence. Later input changes preserve user selections. |
| indeterminate | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Indicates partial selection, such as a table header with some rows selected. The first allowed activation checks the box and clears the mixed state. |
| name | input | import("@angular/core").InputSignal&lt;string&gt; | Field name for FormData and Signal Forms. As with a native input, an empty name excludes the field from submission. |
| value | input | import("@angular/core").InputSignal&lt;string&gt; | Value submitted when checked. Defaults to the native `"on"`. The TypeScript property is `submissionValue` because Signal Forms reserves `value` for nonboolean controls. |
| uncheckedValue | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Optional value submitted when unchecked. The hidden input is enabled only when `checked=false` so FormData receives a single entry. |
| form | input | import("@angular/core").InputSignal&lt;string \| null&gt; | ID of the owning form when the control sits outside its DOM tree. Both inputs and the reset handler use this association. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Blocks pointer and keyboard input alongside Angular Forms. Disabled fieldsets still apply. |
| required | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Enables native required validation before form submission. `uiFormControl` metadata can also require a selection. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Flags errors outside forms. When `uiFormControl` is present, the form adapter controls when to show them. |
| readonly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Prevents toggling while keeping the control focusable and including its value in form submission. |
| touched | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Updates on focus loss to support `updateOn: 'blur'`. |
| touch | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | Reports the end of an interaction to Angular Signal Forms 22. Emits on blur independently of changes to the boolean value. |
| checkedChangeDetails | output | import("@angular/core").OutputEmitterRef&lt;UiCheckboxChangeEvent&gt; | Requests a change before updating the model or ControlValueAccessor. Call `cancel()` to preserve the existing selection. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Accessible name for checkboxes without a visible label, such as row selectors. Use native `for` and `id` associations for visible labels. |
| aria-labelledby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | IDs of elements that name the checkbox. The focusable input owns this attribute. |
| aria-describedby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Combines custom hints with the `uiFormControl` description and error. The shared forms utility removes duplicate IDs. |
| aria-invalid | input | import("@angular/core").InputSignal&lt;UiCheckboxAriaInvalid \| null&gt; | Native invalid state, including `grammar` and `spelling`. Reaches the input and works with Field styling. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Controls the checkbox's appearance, size, and placement. `size-*` now resizes the square itself. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/checkbox-examples.component.ts) for imports, state, and event handlers.

```html
<div [class.dark]="dark()" class="min-w-0 rounded-xl bg-background text-foreground">
    <div class="grid min-w-0 gap-8 md:grid-cols-2">
        <section class="space-y-4">
            <h3 class="text-sm font-medium">Default checkbox with description</h3>
            <ui-field-group>
                <ui-field orientation="horizontal">
                    <ui-checkbox id="checkbox-terms" name="terms" [(checked)]="terms" />
                    <label uiLabel for="checkbox-terms" class="leading-4">I accept the terms</label>
                </ui-field>
                <ui-field orientation="horizontal">
                    <ui-checkbox
                        id="checkbox-description"
                        defaultChecked
                        aria-describedby="checkbox-description-text"
                    />
                    <ui-field-content>
                        <label uiFieldLabel for="checkbox-description">Order notifications</label>
                        <ui-field-description id="checkbox-description-text">
                            Notify me about status changes and important events.
                        </ui-field-description>
                    </ui-field-content>
                </ui-field>
            </ui-field-group>
        </section>

        <section class="space-y-4">
            <h3 class="text-sm font-medium">States</h3>
            <ui-field orientation="horizontal" disabled>
                <ui-checkbox id="checkbox-disabled" disabled />
                <label uiFieldLabel for="checkbox-disabled">Disabled checkbox</label>
            </ui-field>
            <ui-field orientation="horizontal" disabled>
                <ui-checkbox id="checkbox-disabled-checked" disabled defaultChecked />
                <label uiFieldLabel for="checkbox-disabled-checked">Disabled and selected</label>
            </ui-field>
            <ui-field orientation="horizontal" invalid>
                <ui-checkbox
                    id="checkbox-invalid"
                    aria-invalid="true"
                    aria-describedby="checkbox-invalid-hint"
                />
                <ui-field-content>
                    <label uiFieldLabel for="checkbox-invalid">Consent required</label>
                    <ui-field-description id="checkbox-invalid-hint">
                        Accept the terms to continue.
                    </ui-field-description>
                </ui-field-content>
            </ui-field>
            <ui-field orientation="horizontal">
                <ui-checkbox id="checkbox-readonly" readonly defaultChecked />
                <label uiFieldLabel for="checkbox-readonly">Read only</label>
            </ui-field>
        </section>

        <section class="space-y-4">
            <h3 class="text-sm font-medium">Select the entire card</h3>
            <label uiFieldLabel class="cursor-pointer">
                <ui-field orientation="horizontal">
                    <ui-checkbox
                        id="checkbox-card"
                        aria-labelledby="checkbox-card-title"
                        aria-describedby="checkbox-card-description"
                    />
                    <ui-field-content>
                        <ui-field-title id="checkbox-card-title">
                            Enable notifications
                        </ui-field-title>
                        <ui-field-description id="checkbox-card-description">
                            Click anywhere on the card to change the setting.
                        </ui-field-description>
                    </ui-field-content>
                </ui-field>
            </label>
        </section>

        <section class="space-y-4">
            <h3 class="text-sm font-medium">Sizes and padding</h3>
            <div class="flex flex-wrap items-center gap-6">
                <label
                    class="flex cursor-pointer flex-col items-center gap-3 text-xs text-muted-foreground"
                >
                    <ui-checkbox class="size-3" defaultChecked aria-label="Small checkbox" />
                    12 px
                </label>
                <label
                    class="flex cursor-pointer flex-col items-center gap-3 text-xs text-muted-foreground"
                >
                    <ui-checkbox defaultChecked aria-label="Standard checkbox" />
                    16 px
                </label>
                <label
                    class="flex cursor-pointer flex-col items-center gap-3 text-xs text-muted-foreground"
                >
                    <ui-checkbox class="size-5" defaultChecked aria-label="Large checkbox" />
                    20 px
                </label>
            </div>
            <ui-field-description>
                The checkmark keeps its padding as the checkbox size changes.
            </ui-field-description>
        </section>

        <section class="space-y-4">
            <fieldset uiFieldSet>
                <legend uiFieldLegend>Show on desktop</legend>
                <ui-field-description>Choose the sections you need.</ui-field-description>
                <ui-field-group class="gap-4">
                    @for (item of sections; track item.id) {
                        <ui-field orientation="horizontal">
                            <ui-checkbox
                                [id]="'checkbox-section-' + item.id"
                                [name]="item.id"
                                [defaultChecked]="item.checked"
                            />
                            <label
                                uiFieldLabel
                                [for]="'checkbox-section-' + item.id"
                                class="font-normal"
                            >
                                {{ item.label }}
                            </label>
                        </ui-field>
                    }
                </ui-field-group>
            </fieldset>
        </section>

        <section class="min-w-0 space-y-4 md:col-span-2">
            <h3 class="text-sm font-medium">Table and indeterminate selection</h3>
            <div class="min-w-0 overflow-x-auto rounded-lg border">
                <table class="w-full text-sm">
                    <thead class="border-b">
                        <tr>
                            <th class="w-10 p-3 text-start">
                                <ui-checkbox
                                    aria-label="Select all rows"
                                    [checked]="allSelected()"
                                    [indeterminate]="partiallySelected()"
                                    (checkedChange)="selectAll($event)"
                                />
                            </th>
                            <th class="p-3 text-start font-medium">Name</th>
                            <th class="hidden p-3 text-start font-medium md:table-cell">Email</th>
                            <th class="p-3 text-start font-medium">Role</th>
                        </tr>
                    </thead>
                    <tbody>
                        @for (row of rows; track row.id) {
                            <tr
                                class="border-b last:border-0 data-[state=selected]:bg-muted/50"
                                [attr.data-state]="selected().has(row.id) ? 'selected' : null"
                            >
                                <td class="p-3">
                                    <ui-checkbox
                                        [aria-label]="'Select ' + row.name"
                                        [checked]="selected().has(row.id)"
                                        (checkedChange)="selectRow(row.id, $event)"
                                    />
                                </td>
                                <td class="break-words p-3">{{ row.name }}</td>
                                <td
                                    class="hidden break-all p-3 text-muted-foreground md:table-cell"
                                >
                                    {{ row.email }}
                                </td>
                                <td class="break-words p-3 text-muted-foreground">
                                    {{ row.role }}
                                </td>
                            </tr>
                        }
                    </tbody>
                </table>
            </div>
            <p class="text-sm text-muted-foreground" role="status">
                Selected rows: {{ selected().size }} of {{ rows.length }}
            </p>
        </section>

        <section class="space-y-4">
            <h3 class="text-sm font-medium">Native form and reset</h3>
            <form #nativeForm (submit)="submitNative($event, nativeForm)" class="space-y-4">
                <ui-field orientation="horizontal">
                    <ui-checkbox
                        id="checkbox-native"
                        name="notifications"
                        value="enabled"
                        uncheckedValue="disabled"
                        defaultChecked
                    />
                    <label uiFieldLabel for="checkbox-native">Receive notifications</label>
                </ui-field>
                <ui-field orientation="horizontal">
                    <ui-checkbox id="checkbox-required" name="consent" value="accepted" required />
                    <label uiFieldLabel for="checkbox-required">Required consent</label>
                </ui-field>
                <div class="flex flex-wrap gap-2">
                    <button uiButton type="submit">Validate form</button>
                    <button uiButton variant="outline" type="reset">Reset checkboxes</button>
                </div>
            </form>
        </section>

        <section class="space-y-4">
            <h3 class="text-sm font-medium">Angular Forms</h3>
            <ui-field orientation="horizontal" [invalid]="consent.invalid && consent.touched">
                <ui-checkbox
                    id="checkbox-reactive"
                    [formControl]="consent"
                    [invalid]="consent.invalid && consent.touched"
                />
                <label uiFieldLabel for="checkbox-reactive">Consent with FormControl</label>
            </ui-field>
            <ui-field orientation="horizontal">
                <ui-checkbox id="checkbox-signal" [formField]="preferences.news" />
                <label uiFieldLabel for="checkbox-signal">Newsletter with Signal Forms</label>
            </ui-field>
            <p class="text-sm text-muted-foreground">
                Consent: {{ consent.value ? 'yes' : 'no' }}. Newsletter:
                {{ model().news ? 'yes' : 'no' }}.
            </p>
            <button uiButton variant="outline" (click)="consent.markAsTouched()">
                Validate consent
            </button>
        </section>

        <section class="space-y-4">
            <h3 class="text-sm font-medium">Change canceled</h3>
            <ui-field orientation="horizontal">
                <ui-checkbox
                    id="checkbox-cancel"
                    defaultChecked
                    (checkedChangeDetails)="keepEnabled($event)"
                />
                <label uiFieldLabel for="checkbox-cancel">Protected setting</label>
            </ui-field>
            <ui-field-description>
                Example handler that prevents the checkbox from being cleared.
            </ui-field-description>
        </section>

        <section class="space-y-4" dir="rtl">
            <h3 class="text-sm font-medium">اتجاه من اليمين إلى اليسار</h3>
            <ui-field orientation="horizontal">
                <ui-checkbox
                    id="checkbox-rtl"
                    defaultChecked
                    aria-describedby="checkbox-rtl-hint"
                />
                <ui-field-content>
                    <label uiFieldLabel for="checkbox-rtl">تفعيل الإشعارات</label>
                    <ui-field-description id="checkbox-rtl-hint">
                        يمكنك تغيير هذا الاختيار في أي وقت.
                    </ui-field-description>
                </ui-field-content>
            </ui-field>
        </section>
    </div>
    <div class="mt-8 flex flex-wrap items-center gap-3">
        <button uiButton variant="outline" [attr.aria-pressed]="dark()" (click)="dark.set(!dark())">
            Dark Checkbox theme
        </button>
        <p class="min-w-0 text-sm text-muted-foreground" role="status">{{ status() }}</p>
    </div>
</div>
```

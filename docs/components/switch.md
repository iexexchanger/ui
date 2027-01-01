# Switch

Turn a setting on or off.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add switch` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add switch` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add switch` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add switch` | `bun install` |

Import from `@ui/components/switch`.

## Anatomy

- `ui-switch` → [`UiSwitchComponent`](../../packages/ui/components/switch/switch.component.ts)

## API

### UiSwitchComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| size | input | import("@angular/core").InputSignal&lt;UiSwitchSize&gt; | Track and thumb size. The default track is 32 px wide and `sm` is 24 px. The hit area extends beyond the visible track. |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Native input ID for an external `label[for]`. The wrapper adds no duplicate ID or extra tab stop. |
| checked | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Boolean model for `[(checked)]`, classic forms, and Signal Forms. The separate `value` input controls the submitted string. |
| defaultChecked | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Initial standalone state and native reset target. Applied once. An explicit `checked=false` or a form value takes precedence. |
| name | input | import("@angular/core").InputSignal&lt;string&gt; | Entry name in `FormData`. An empty string omits the switch from submission. |
| value | input | import("@angular/core").InputSignal&lt;string&gt; | Native submission value when checked. Defaults to `"on"`. The property name `submissionValue` avoids a conflict with Signal Forms. |
| uncheckedValue | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Optional `FormData` string for the unchecked state. Disable the hidden input when `checked=true` to avoid duplicate entries. |
| form | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Owner form ID for a switch outside the form. Changes update both native submission and the reset listener. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Blocks interaction and focus in combination with Angular Forms. An enclosing `fieldset[disabled]` also disables the native input. |
| readonly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Prevents changes while preserving focus and value submission. Blocks activation through the associated label and the Space key. |
| required | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Requires the switch to be on for native form submission. The `uiFormControl` adapter can also supply this constraint. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Enables error styling outside a form adapter. Within `uiFormControl`, form state determines when errors appear. |
| touched | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Updates touched state on blur. Changes to `checked` preserve deferred `updateOn: 'blur'` updates. |
| touch | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | Notifies Signal Forms when interaction ends, even when the user leaves the value unchanged. |
| checkedChangeDetails | output | import("@angular/core").OutputEmitterRef&lt;UiSwitchChangeEvent&gt; | Emits a cancelable request before updating the model and notifying the form. Programmatic `checked` updates bypass this user event. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | The accessible name belongs to the focusable input. |
| aria-labelledby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Links the switch to its visible label, including labels inside cards. |
| aria-describedby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Adds the switch's own description to form descriptions and errors without duplicate IDs. |
| aria-invalid | input | import("@angular/core").InputSignal&lt;UiSwitchAriaInvalid \| null&gt; | Forwards the exact ARIA error state. An explicit `false` leaves error styling off. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional track classes that override the default styling. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/switch-examples.component.ts) for imports, state, and event handlers.

```html
<div [class.dark]="dark()" class="min-w-0 rounded-xl bg-background text-foreground">
    <div class="grid min-w-0 gap-8 md:grid-cols-2">
        <section class="space-y-4" data-example="switch-basic">
            <h3 class="text-sm font-medium">Default switch</h3>
            <ui-field orientation="horizontal" class="items-center">
                <ui-switch id="switch-airplane" [(checked)]="airplane" />
                <label uiLabel for="switch-airplane">Airplane mode</label>
            </ui-field>
        </section>

        <section class="space-y-4" data-example="switch-description">
            <h3 class="text-sm font-medium">Label and description</h3>
            <ui-field orientation="horizontal">
                <ui-field-content>
                    <label uiFieldLabel for="switch-devices">On every device</label>
                    <ui-field-description id="switch-devices-description">
                        Sync this setting across your devices.
                    </ui-field-description>
                </ui-field-content>
                <ui-switch
                    id="switch-devices"
                    defaultChecked
                    aria-describedby="switch-devices-description"
                />
            </ui-field>
        </section>

        <section class="space-y-4" data-example="switch-cards">
            <h3 class="text-sm font-medium">Select the entire card</h3>
            @for (option of cardOptions; track option.id) {
                <label uiFieldLabel [for]="'switch-card-' + option.id" class="cursor-pointer">
                    <ui-field orientation="horizontal">
                        <ui-field-content>
                            <ui-field-title [id]="'switch-card-title-' + option.id">
                                {{ option.label }}
                            </ui-field-title>
                            <ui-field-description [id]="'switch-card-description-' + option.id">
                                {{ option.description }}
                            </ui-field-description>
                        </ui-field-content>
                        <ui-switch
                            [id]="'switch-card-' + option.id"
                            [defaultChecked]="option.checked"
                            [aria-labelledby]="'switch-card-title-' + option.id"
                            [aria-describedby]="'switch-card-description-' + option.id"
                        />
                    </ui-field>
                </label>
            }
        </section>

        <section class="space-y-4" data-example="switch-states">
            <h3 class="text-sm font-medium">States</h3>
            <ui-field orientation="horizontal" disabled class="items-center">
                <ui-switch id="switch-disabled" disabled />
                <label uiFieldLabel for="switch-disabled">Disabled</label>
            </ui-field>
            <ui-field orientation="horizontal" disabled class="items-center">
                <ui-switch id="switch-disabled-checked" disabled defaultChecked />
                <label uiFieldLabel for="switch-disabled-checked">Disabled and enabled</label>
            </ui-field>
            <ui-field orientation="horizontal" class="items-center">
                <ui-switch id="switch-readonly" readonly defaultChecked />
                <label uiFieldLabel for="switch-readonly">Read only</label>
            </ui-field>
            <ui-field orientation="horizontal" invalid>
                <ui-field-content>
                    <label uiFieldLabel for="switch-invalid">Confirm setting</label>
                    <ui-field-description id="switch-invalid-description">
                        Enable the setting to continue.
                    </ui-field-description>
                </ui-field-content>
                <ui-switch
                    id="switch-invalid"
                    aria-invalid="true"
                    aria-describedby="switch-invalid-description"
                />
            </ui-field>
        </section>

        <section class="space-y-4" data-example="switch-sizes">
            <h3 class="text-sm font-medium">Sizes</h3>
            <ui-field orientation="horizontal" class="items-center">
                <ui-switch id="switch-small" size="sm" defaultChecked />
                <label uiFieldLabel for="switch-small">Compact</label>
            </ui-field>
            <ui-field orientation="horizontal" class="items-center">
                <ui-switch id="switch-default" defaultChecked />
                <label uiFieldLabel for="switch-default">Standard</label>
            </ui-field>
        </section>

        <section class="space-y-4" data-example="switch-native-form">
            <h3 class="text-sm font-medium">Native form and reset</h3>
            <form #nativeForm (submit)="submitNative($event, nativeForm)" class="space-y-4">
                <ui-field orientation="horizontal" class="items-center">
                    <ui-switch
                        id="switch-native"
                        name="notifications"
                        value="enabled"
                        uncheckedValue="disabled"
                        defaultChecked
                    />
                    <label uiFieldLabel for="switch-native">Receive notifications</label>
                </ui-field>
                <div class="flex flex-wrap gap-2">
                    <button uiButton type="submit">Validate setting</button>
                    <button uiButton type="reset" variant="outline">Reset setting</button>
                </div>
            </form>
        </section>

        <section class="space-y-4" data-example="switch-angular-forms">
            <h3 class="text-sm font-medium">Angular Forms</h3>
            <ui-field
                orientation="horizontal"
                class="items-center"
                [invalid]="notifications.invalid && notifications.touched"
            >
                <ui-switch
                    id="switch-reactive"
                    [formControl]="notifications"
                    [invalid]="notifications.invalid && notifications.touched"
                />
                <label uiFieldLabel for="switch-reactive">With FormControl</label>
            </ui-field>
            <ui-field orientation="horizontal" class="items-center">
                <ui-switch id="switch-signal" [formField]="preferences.sync" />
                <label uiFieldLabel for="switch-signal">With Signal Forms</label>
            </ui-field>
            <p class="text-sm text-muted-foreground">
                Notifications: {{ notifications.value ? 'yes' : 'no' }}. Sync:
                {{ model().sync ? 'yes' : 'no' }}.
            </p>
            <button uiButton variant="outline" (click)="notifications.reset()">
                Reset FormControl
            </button>
        </section>

        <section class="space-y-4" data-example="switch-cancel">
            <h3 class="text-sm font-medium">Change canceled</h3>
            <ui-field orientation="horizontal" class="items-center">
                <ui-switch
                    id="switch-cancel"
                    defaultChecked
                    (checkedChangeDetails)="keepEnabled($event)"
                />
                <label uiFieldLabel for="switch-cancel">Required notifications</label>
            </ui-field>
            <ui-field-description>
                The handler prevents this setting from being disabled.
            </ui-field-description>
        </section>

        <section class="space-y-4" dir="rtl" data-example="switch-rtl">
            <h3 class="text-sm font-medium">اتجاه من اليمين إلى اليسار</h3>
            <ui-field orientation="horizontal">
                <ui-field-content>
                    <label uiFieldLabel for="switch-rtl">المشاركة عبر الأجهزة</label>
                    <ui-field-description id="switch-rtl-description">
                        مزامنة الإعداد بين أجهزتك.
                    </ui-field-description>
                </ui-field-content>
                <ui-switch
                    id="switch-rtl"
                    defaultChecked
                    aria-describedby="switch-rtl-description"
                />
            </ui-field>
        </section>
    </div>
    <div class="mt-8 flex flex-wrap items-center gap-3">
        <button uiButton variant="outline" [attr.aria-pressed]="dark()" (click)="dark.set(!dark())">
            Dark Switch theme
        </button>
        <p class="min-w-0 text-sm text-muted-foreground" role="status">{{ status() }}</p>
    </div>
</div>
```

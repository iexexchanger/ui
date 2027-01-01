# Radio Group

Choose one option from a set of visible choices.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add radio-group` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add radio-group` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add radio-group` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add radio-group` | `bun install` |

Import from `@ui/components/radio-group`.

## Anatomy

- `ui-radio-group` → [`UiRadioGroupComponent`](../../packages/ui/components/radio-group/radio-group.component.ts)
- `ui-radio-group-item` → [`UiRadioGroupItemComponent`](../../packages/ui/components/radio-group/radio-group-item.component.ts)

## API

### UiRadioGroupComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | model | import("@angular/core").ModelSignal&lt;string \| null&gt; | Value for `[(value)]`, CVA, and Signal Forms. `null` clears the selection. An empty string remains a valid option value. |
| defaultValue | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Applies the initial selection once if no external value is set. Clearing the model later never reapplies `defaultValue`. |
| name | input | import("@angular/core").InputSignal&lt;string&gt; | Native group name and `FormData` key. Generated names isolate groups when the caller omits a name. |
| form | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Form owner for the radios, including forms outside their ancestor tree. Rebind the native reset listener when the owner changes. |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Group ID for ARIA. Individual `label[for]` elements reference option IDs. Use `aria-labelledby` to name the group. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom container classes that override the default layout. |
| orientation | input | import("@angular/core").InputSignal&lt;UiRadioGroupOrientation&gt; | Controls layout. Both arrow key pairs navigate between options. Horizontal arrows follow the text direction. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disables all options in addition to form-level restrictions. Individual options can also disable themselves. |
| readonly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Preserves focus and submission of the current value while blocking changes, including native label and keyboard activation. |
| required | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Enables native `required` on the radio inputs. `uiFormControl` metadata can also make the group required. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shows errors directly outside the adapter. Inside `uiFormControl`, the external form determines when to show them. |
| aria-invalid | input | import("@angular/core").InputSignal&lt;UiRadioGroupAriaInvalid \| null&gt; | Forwards the standard ARIA error state to the group and focusable options. Explicit `false` leaves error styling off. |
| aria-describedby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Appends descriptions and errors from `uiFormControl` to the hint list and removes duplicate IDs. |
| aria-labelledby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Combines local ARIA naming with the registered form label. A `label[for]` cannot name a `radiogroup`, so this association is also needed during SSR. |
| touched | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Touched model and event for Signal Forms 22. Selecting an option leaves the group untouched until focus exits. |
| touch | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | An output to emit when the user finishes interacting with the control, marking the field as touched. Emit this in response to the native `blur` event (when focus leaves the control), not `focus`. The `Field` directive listens to this output to update the field's touched status, which blur-based rules such as `debounce('blur')` rely on. |
| valueChangeDetails | output | import("@angular/core").OutputEmitterRef&lt;UiRadioGroupChangeEvent&gt; | Allows cancellation before the model and CVA update. Programmatic form writes never emit a user selection event. |

### UiRadioGroupItemComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | input | import("@angular/core").InputSignal&lt;string&gt; | String value for this option. The group tracks binding changes immediately without registering again or retaining the old value. |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Native radio ID for an external `label[for]`. The wrapper adds neither a duplicate ID nor a second focus target. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom utilities for the outer circle and its states. An explicit class can override the base size. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disables this option independently of the group. |
| readonly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Prevents selection while preserving native focus and the current value. |
| required | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Enables native required validation. The browser validates all radio buttons with the same `name` as a group. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Marks this option invalid independently of the group error. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Forwards the standard accessible name to the input. |
| aria-labelledby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Associates the option with visible text on a card or external label. |
| aria-describedby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Combines option hints with the group's description and error. |
| aria-invalid | input | import("@angular/core").InputSignal&lt;UiRadioGroupAriaInvalid \| null&gt; | Passes through the exact ARIA error state. `null` inherits the group state and an explicit `false` clears the local ARIA indication. |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `End`, `Home`.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/radio-group-examples.component.ts) for imports, state, and event handlers.

```html
<div
    class="samples"
    [class.dark]="inverted() && !theme.isDarkTheme()"
    [class.example-light]="inverted() && theme.isDarkTheme()"
>
    <section data-example="radio-basic">
        <h3 id="radio-basic-title">Horizontal layout</h3>
        <p>
            Use
            <code>orientation="horizontal"</code>
            for short labels.
        </p>
        <ui-radio-group
            aria-labelledby="radio-basic-title"
            defaultValue="list"
            orientation="horizontal"
        >
            <label uiLabel>
                <ui-radio-group-item value="list" />
                List
            </label>
            <label uiLabel>
                <ui-radio-group-item value="grid" />
                Grid
            </label>
            <label uiLabel>
                <ui-radio-group-item value="board" />
                Board
            </label>
        </ui-radio-group>
    </section>

    <section data-example="radio-rtl">
        <h3 id="radio-rtl-title">Right to left</h3>
        <p>
            Set
            <code>dir="rtl"</code>
            for Arabic labels.
        </p>
        <ui-radio-group
            dir="rtl"
            lang="ar"
            aria-label="طريقة التوصيل"
            defaultValue="standard"
            orientation="horizontal"
        >
            <label uiLabel>
                <ui-radio-group-item value="standard" />
                قياسي
            </label>
            <label uiLabel>
                <ui-radio-group-item value="express" />
                سريع
            </label>
        </ui-radio-group>
    </section>

    <section data-example="radio-description">
        <h3 id="radio-description-title">Option descriptions</h3>
        <p>
            Use
            <code>aria-describedby</code>
            to link each hint to its own option.
        </p>
        <ui-radio-group
            aria-labelledby="radio-description-title"
            defaultValue="standard"
            class="descriptions"
        >
            @for (option of deliveryOptions; track option.value) {
                <ui-field orientation="horizontal">
                    <ui-radio-group-item
                        [id]="'radio-description-' + option.value"
                        [value]="option.value"
                        [aria-describedby]="'radio-description-hint-' + option.value"
                        class="mt-0.5"
                    />
                    <ui-field-content>
                        <label uiFieldLabel [for]="'radio-description-' + option.value">
                            {{ option.label }}
                        </label>
                        <ui-field-description [id]="'radio-description-hint-' + option.value">
                            {{ option.description }}
                        </ui-field-description>
                    </ui-field-content>
                </ui-field>
            }
        </ui-radio-group>
    </section>

    <section data-example="radio-cards">
        <h3 id="radio-cards-title">Selectable cards</h3>
        <p>Wrap each field in a label to make the entire card clickable.</p>
        <ui-radio-group aria-labelledby="radio-cards-title" defaultValue="personal" class="cards">
            @for (option of plans; track option.value) {
                <label uiFieldLabel [for]="'radio-card-' + option.value" class="cursor-pointer">
                    <ui-field orientation="horizontal">
                        <ui-radio-group-item
                            [id]="'radio-card-' + option.value"
                            [value]="option.value"
                            class="mt-0.5"
                            [aria-labelledby]="'radio-card-title-' + option.value"
                            [aria-describedby]="'radio-card-description-' + option.value"
                        />
                        <ui-field-content>
                            <ui-field-title [id]="'radio-card-title-' + option.value">
                                {{ option.label }}
                            </ui-field-title>
                            <ui-field-description [id]="'radio-card-description-' + option.value">
                                {{ option.description }}
                            </ui-field-description>
                        </ui-field-content>
                    </ui-field>
                </label>
            }
        </ui-radio-group>
    </section>

    <section data-example="radio-disabled">
        <h3 id="radio-disabled-title">Disabled group</h3>
        <p>Disabled options cannot receive focus and are left out of form data.</p>
        <ui-radio-group disabled defaultValue="weekly" aria-labelledby="radio-disabled-title">
            <label uiLabel>
                <ui-radio-group-item value="daily" />
                Daily digest
            </label>
            <label uiLabel>
                <ui-radio-group-item value="weekly" />
                Weekly digest
            </label>
        </ui-radio-group>
    </section>

    <section data-example="radio-readonly">
        <h3 id="radio-readonly-title">Read only</h3>
        <p>The current value stays focusable and is included in form data.</p>
        <ui-radio-group readonly defaultValue="weekly" aria-labelledby="radio-readonly-title">
            <label uiLabel>
                <ui-radio-group-item value="daily" />
                Daily digest
            </label>
            <label uiLabel>
                <ui-radio-group-item value="weekly" />
                Weekly digest
            </label>
        </ui-radio-group>
    </section>

    <section data-example="radio-invalid">
        <h3 id="radio-invalid-title">Required choice</h3>
        <p>Pick a delivery method to clear the error. Pickup is disabled.</p>
        <ui-radio-group
            aria-labelledby="radio-invalid-title"
            [aria-describedby]="shipping() ? null : 'radio-invalid-description'"
            required
            [(value)]="shipping"
            [invalid]="!shipping()"
        >
            @for (option of deliveryOptions; track option.value) {
                <label uiLabel>
                    <ui-radio-group-item [value]="option.value" />
                    {{ option.label }}
                </label>
            }
            <label uiLabel>
                <ui-radio-group-item value="unavailable" disabled aria-invalid="false" />
                Pickup unavailable
            </label>
        </ui-radio-group>
        @if (!shipping()) {
            <p id="radio-invalid-description" class="error" role="alert">
                Select a delivery method.
            </p>
        }
    </section>

    <section data-example="radio-cancel">
        <h3 id="radio-cancel-title">Cancel a change</h3>
        <p id="radio-cancel-description">
            Try express delivery. Calling
            <code>event.cancel()</code>
            keeps the previous selection.
        </p>
        <ui-radio-group
            defaultValue="standard"
            aria-labelledby="radio-cancel-title"
            aria-describedby="radio-cancel-description"
            (valueChangeDetails)="validateDelivery($event)"
        >
            @for (option of deliveryOptions; track option.value) {
                <label uiLabel>
                    <ui-radio-group-item [value]="option.value" />
                    {{ option.label }}
                </label>
            }
        </ui-radio-group>
        <p role="status">{{ cancellation() }}</p>
    </section>

    <section data-example="radio-angular-forms">
        <h3 id="radio-reactive-title">Reactive Forms</h3>
        <p>
            Use
            <code>updateOn: 'blur'</code>
            to commit the value when focus leaves the group.
        </p>
        <ui-radio-group
            [formControl]="deliveryControl"
            [invalid]="deliveryControl.invalid && deliveryControl.touched"
            aria-labelledby="radio-reactive-title"
        >
            @for (option of deliveryOptions; track option.value) {
                <label uiLabel>
                    <ui-radio-group-item [value]="option.value" />
                    {{ option.label }}
                </label>
            }
        </ui-radio-group>
        <p role="status">
            Form value:
            <code>{{ deliveryControl.value ?? 'null' }}</code>
        </p>
        <button type="button" uiButton variant="outline" (click)="deliveryControl.reset()">
            Clear value
        </button>
    </section>

    <section data-example="radio-signal">
        <h3 id="radio-signal-title">Signal Forms</h3>
        <p>
            Bind the group with
            <code>[formField]</code>
            to update the model immediately.
        </p>
        <ui-radio-group [formField]="preferences.density" aria-labelledby="radio-signal-title">
            @for (option of densityOptions; track option.value) {
                <label uiLabel>
                    <ui-radio-group-item [value]="option.value" />
                    {{ option.label }}
                </label>
            }
        </ui-radio-group>
        <p role="status">
            Density:
            <code>{{ model().density }}</code>
        </p>
    </section>

    <section data-example="radio-native-form">
        <h3 id="radio-native-title">Native form and reset</h3>
        <p>
            Inspect the
            <code>FormData</code>
            entry or reset the group to its initial selection.
        </p>
        <form
            #nativeForm
            (submit)="submitNative($event, nativeForm)"
            (reset)="nativeResult.set('')"
            (change)="nativeResult.set('')"
        >
            <ui-radio-group
                name="delivery"
                required
                defaultValue="standard"
                aria-labelledby="radio-native-title"
            >
                @for (option of deliveryOptions; track option.value) {
                    <label uiLabel>
                        <ui-radio-group-item [value]="option.value" />
                        {{ option.label }}
                    </label>
                }
            </ui-radio-group>
            <div class="actions">
                <button uiButton type="submit">Validate selection</button>
                <button uiButton variant="outline" type="reset">Reset selection</button>
            </div>
            <p role="status">{{ nativeResult() }}</p>
        </form>
    </section>

    <section data-example="radio-fieldset">
        <fieldset uiFieldSet>
            <legend uiFieldLegend id="radio-fieldset-title">Notifications</legend>
            <ui-field-description id="radio-fieldset-description">
                Give the group one legend and a shared hint. Choose which messages to receive.
            </ui-field-description>
            <ui-radio-group
                aria-labelledby="radio-fieldset-title"
                aria-describedby="radio-fieldset-description"
                defaultValue="important"
            >
                <label uiLabel>
                    <ui-radio-group-item value="all" />
                    All messages
                </label>
                <label uiLabel>
                    <ui-radio-group-item value="important" />
                    Important only
                </label>
                <label uiLabel>
                    <ui-radio-group-item value="none" />
                    No notifications
                </label>
            </ui-radio-group>
        </fieldset>
    </section>

    <footer>
        <button
            uiButton
            type="button"
            variant="outline"
            [attr.aria-pressed]="inverted()"
            (click)="inverted.set(!inverted())"
        >
            Invert example theme
        </button>
    </footer>
</div>
```

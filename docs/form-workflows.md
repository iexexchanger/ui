# Forms and precise input

Use [Dynamic Form](#build-a-form-from-a-schema) for fields described by data.
For a hand-written template, start with [Form](#lay-out-a-form-and-review-steps).
You can add [exact amounts](#preserve-an-exact-amount), [server errors](#route-errors-to-the-right-submission)
or [date ranges](#review-dates-across-clock-changes) independently.

## Install the form controls

Run these commands from the Angular workspace root. Skip the first if the
[CLI is installed locally](installation-and-contracts.md#install-from-npm).
Skip `init` if you already have `iex-ui.config.json`, including after a one-off setup.

```sh
npm install --save-dev @iexexchanger/ui-cli
npm exec -- iex-ui init
```

Choose the registry items for your example. The CLI copies their shared dependencies
automatically. The Angular imports below use the default `@ui` alias.

| Example | Items for `iex-ui add` | Angular entry point |
| --- | --- | --- |
| Schema and conditional fields | `dynamic-form` | [`@ui/components/dynamic-form`](components/dynamic-form.md) |
| Steps and draft recovery | `form` | [`@ui/components/form`](components/form.md) |
| Masks, repeated rows and field errors | `form input` | `@ui/components/form`, [`@ui/components/input`](components/input.md) |
| Decimal and amount fields | `decimal-field` | [`@ui/components/decimal-field`](components/decimal-field.md) |
| Dates and time zones | `date-picker` | [`@ui/components/date-picker`](components/date-picker.md) |

For example, preview the schema editor, review the files and install it.
Replace `dynamic-form` with the items from another row if you prefer that example.

```sh
npm exec -- iex-ui add dynamic-form --save-base --dry-run
npm exec -- iex-ui add dynamic-form --save-base
npm install
```

## Build a form from a schema

Start with a local schema in a standalone component. The editor validates the email
and emits the submitted fields. The example displays the result locally.

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
    UiDynamicFormComponent,
    type UiDynamicField,
    type UiDynamicValue,
} from '@ui/components/dynamic-form';

/**
 * Keep the editable draft separate from the last successfully validated address.
 */
@Component({
    selector: 'app-contact-editor',
    imports: [UiDynamicFormComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <form novalidate>
            <ui-dynamic-form
                [fields]="fields"
                [(value)]="draft"
                (submitted)="accepted.set($event)"
            />
        </form>
        @if (accepted(); as contact) {
            <p>Last validated address: {{ contact['email'] }}</p>
        }
    `,
})
export class ContactEditorComponent {
    protected readonly fields: readonly UiDynamicField[] = [
        { type: 'email', name: 'email', label: 'Contact email', required: true },
    ];
    protected readonly draft = signal<UiDynamicValue>({});
    protected readonly accepted = signal<UiDynamicValue | null>(null);
}
```

Import `ContactEditorComponent` in the parent and render `<app-contact-editor />`.
Run `npm start`. Submit an empty address and check the field error. Submit
`person@example.org` and check the displayed address. Editing the draft should leave
the last validated address unchanged until the next successful submission.

### Add steps and conditional fields

For a larger form, keep `draft` and replace the previous template and other members
with the following example.
Import the `UiDynamicValidator` type from `@ui/components/dynamic-form`. Supply your
own `checkAvailability` method, `errors` signal and `save` handler for the server calls.
For unknown JSON, import `parseUiFields` from the same entry point and call
`parseUiFields(payload)` before rendering. Catch invalid payloads at the application
boundary and provide a retry action.

```ts
readonly fields: readonly UiDynamicField[] = [
    { type: 'text', name: 'name', label: 'Name', required: true, validator: 'available' },
    { type: 'select', name: 'kind', label: 'Kind', options: [
        { value: 'team', label: 'Team' },
        { value: 'personal', label: 'Personal' },
    ] },
    { type: 'text', name: 'team', label: 'Team name', when: { field: 'kind', equals: 'team' } },
    { type: 'decimal', name: 'amount', label: 'Budget', scale: 2 },
    { type: 'group', name: 'address', label: 'Address', step: 2, fields: [
        { type: 'text', name: 'city', label: 'City' },
    ] },
    { type: 'repeat', name: 'guests', label: 'Guest', step: 2, fields: [
        { type: 'email', name: 'email', label: 'Email', required: true },
    ] },
];
readonly checks: Record<string, UiDynamicValidator> = {
    available: (value, data, signal) => this.checkAvailability(value, data, signal),
};
```

```html
<form novalidate>
    <ui-dynamic-form #editor [fields]="fields" [(value)]="draft"
        [validators]="checks" [serverErrors]="errors()" (submitted)="save($event, editor)" />
</form>
```

The optional native wrapper enables FormData and reset. Use `novalidate` so the browser
does not try to focus a field on a hidden step. A reactive form can use `[formControl]`
instead of the value binding. The outer form then owns native submission. Call the editor's
`submit()` to run schema validation and save only the `submitted` projection.
Capture `const snapshot = editor.data()` when the submit handler starts. After persistence
succeeds, call `editor.markSaved(snapshot)`. Only a matching draft becomes the next reset
baseline. An edit made during the request stays dirty. The argument is the original draft
reference, distinct from the validated payload emitted by `submitted`. Use `markSaved()`
for an immediate acceptance. Keep pending edits in memory unless the user approves storage.

Use unique names starting with a letter. A condition reads an earlier editor in its group.
Top-level names that shadow native form methods such as “submit” or “reset” are reserved.
Only the documented properties are accepted on conditions and choices. Schemas support
300 field definitions, six nested levels and up to 2,000 choices per select. Each repeat
allows at most 100 rows. An expanded draft has room for 2,000 fields and repeat rows combined
and 20,000 choices across the form. Hidden sections reserve their space. Add becomes
unavailable when the next row would exceed those limits. Check external drafts before use.
Hidden drafts remain editable when the condition becomes true again. Only active fields enter
the submitted object. Native names and server error keys use paths such as `guests.0.email`.
Clear obsolete server errors in the owner. Validators return an error message or null and
may return a promise. Forward the abort signal when making a request. A later edit invalidates
the earlier result. Check authorization and submitted values again on the server.

For a custom editor using `uiInput`, add `input` and import `UiInputDirective` from
`@ui/components/input`. Use `{ type: 'custom', name: 'code', label: 'Code', template: 'code' }`
and supply `[templates]="{ code: codeEditor }"`. Templates and validator functions come
only from trusted application code. Honor the supplied name, ID, disabled state and error ID.

```html
<ng-template #codeEditor let-value let-update="update" let-id="id" let-name="name"
    let-disabled="disabled" let-errorId="errorId">
    <input uiInput #field [id]="id" [name]="name" [value]="value" [disabled]="disabled"
        [attr.aria-describedby]="errorId" [invalid]="!!errorId" (change)="update(field.value)" />
</ng-template>
```

### Version 2 editors and dependent choices

`parseUiFields` accepts a field array or `{ version: 2, fields }`. Unknown versions fail
validation. Groups and repeats retain their structure. Each scalar in `UiDynamicValue`
remains a string, including zero, an empty draft and an incomplete date range.

| Editor | Submitted representation |
| --- | --- |
| `text`, `textarea`, `email`, `password`, `otp` | Text, including leading zeros in a one-time code. |
| `number`, `decimal`, `slider` | Text. Use Decimal Field for exact amounts. The native slider covers 0 to 100. |
| `switch`, `checkbox` | `"true"` or `"false"`. A required toggle must be checked. Native FormData omits unchecked boxes. |
| `select`, `combobox`, `radio` | A single option ID. |
| `multi-select` | A JSON array of unique IDs encoded as text. Read native multiple selections with `FormData.getAll`. |
| `date`, `date-range`, `time`, `color` | `YYYY-MM-DD`, `YYYY-MM-DD/YYYY-MM-DD`, `HH:mm` or a six-digit hex color with a leading hash. |
| `file` | Native FormData or `fileChange` only. No File or file path enters the submitted object. |

### Choose the picker bundle

Dynamic Form uses the shared Field labels and errors, Textarea and Input styles. A choice
field uses a native list until its adapter is registered. For all three families, install `form-editors` and add
`provideUiFormEditors()` from `@ui/integrations/form-editors` to the form's providers.
Use [adaptive controls](adaptive-controls.md) to configure anchored and compact panels.

Each option defaults to `true`. For example, `provideUiFormEditors({ date: false })`
keeps single dates and date ranges native. Options affect rendering. The aggregate
entry point still imports all three families. To ship fewer components, install and
import the individual adapters you use.

| Registry item | Field types | Import from `@ui/integrations/form-editors/` | Eager provider | Deferred provider |
| --- | --- | --- | --- | --- |
| `form-select-editor` | `select`, `multi-select` | `select` | `provideUiSelectEditor()` | `provideUiLazySelectEditor()` |
| `form-combobox-editor` | `combobox` | `combobox` | `provideUiComboboxEditor()` | `provideUiLazyComboboxEditor()` |
| `form-date-editor` | `date`, `date-range` | `date` | `provideUiDateEditor()` | `provideUiLazyDateEditor()` |

Append `/lazy` to the individual import path for deferred loading. For example, install
`form-select-editor` and `form-date-editor` to render Select immediately, defer Date Picker
and leave Combobox native in a subtree without inherited registrations.

```sh
npm exec -- iex-ui add form-select-editor form-date-editor --save-base
npm install
```

```ts
import { provideUiSelectEditor } from '@ui/integrations/form-editors/select';
import { provideUiLazyDateEditor } from '@ui/integrations/form-editors/date/lazy';

export const bookingProviders = [provideUiSelectEditor(), provideUiLazyDateEditor()];
```

Place `bookingProviders` in the component or route providers. Each family inherits its
nearest registration. The last registration in one injector wins for that family.
Avoid importing the same family eagerly elsewhere in the initial bundle when deferring it.

A deferred row starts with a labelled button and retains the draft in native FormData.
Native validation checks required selections before loading the editor. A required date range
needs two valid dates in order. An incomplete draft stays available for editing.
Click, Enter, Space or Arrow Down loads and opens the picker for that row. Escape, blur,
disabling the field, leaving the step or removing the row cancels a pending activation.
A failed import shows the native editor and a retry action. Edits survive a retry.

An optional `UiPickerLoader` accepts an `AbortSignal` and returns a promise for an Angular
component implementing `UiDeferredPicker`. The component receives a `context` input of
type `UiPickerContext` and opens its panel in `activate()` after rendering. Forward the
signal to cancellable requests. A JavaScript module download may finish after cancellation.
Dynamic Form ignores the stale result. Keep loaders and direct `UI_FORM_PICKERS`
registrations in trusted application code. Never construct import paths from schema data.

### Load dependent choices

Import the `UiFieldSource` and `UiDynamicField` types from `@ui/components/dynamic-form`.
Provide a `listCities` method that returns the options for a country.

```ts
readonly delivery: readonly UiDynamicField[] = [
    { type: 'select', name: 'country', label: 'Country', options: [
        { value: 'pt', label: 'Portugal' },
        { value: 'fi', label: 'Finland' },
    ] },
    { type: 'combobox', name: 'city', label: 'City', source: 'cities',
      dependsOn: ['country'], requiredWhen: { field: 'country', equals: 'pt' } },
];
readonly sources: Record<string, UiFieldSource> = {
    cities: (inputs, signal) => this.listCities(inputs['country'] ?? '', signal),
};
```

Bind `[fields]="delivery" [sources]="sources"`. A source returns a promise of up to
200 unique options. Validate server data in the loader and forward the abort signal.
Changing the parent clears the dependent ID in the same repeat row. Sources and calculations
can read declared earlier siblings. Credentials, one-time codes and files are excluded.
Register synchronous `compute` functions in `[calculations]` to derive read-only text, email
or number values. Keep application functions out of schema JSON.

Choose a new draft storage version when changing persisted field formats. Approve only
non-sensitive text fields. Never save the entire draft, passwords, one-time codes, file
selections or temporary upload URLs. Clear application-held file references on reset.

Pass a new `[value]` object when switching records. It becomes the reset snapshot and
clears the previous file selection. Replacing `[fields]` also clears file inputs. Keep the
schema stable during editing and pass the emitted object back unchanged with `[(value)]`.
A native reset restores the saved snapshot, including unchanged controls. With Angular
Forms, the owning control supplies the reset value. Empty or whitespace-only server errors
leave local validation in effect.
The [data and preference guide](angular-configuration.md#read-data-and-present-errors)
covers field errors, stale results and independent layout storage.

## Protect an editor

For a standalone guard, add `behavior-changes` and import the helpers from
`@ui/core/behavior/changes`. Installing `dialog` includes that item. The full
`behavior` item also exports them from `@ui/core/behavior`.

If the application uses [`provideUi`](providers.md#provideui) from `@ui/components/drawer`,
set `forms: { protectUnsavedChanges: true }` to register dirty schema forms
with their nearest dialog, drawer, sheet or page. An individual form can override the setting.
For an existing Angular control or group create `readonly watch = trackUiForm(this.form)`
in the owning component. For a nested section use
`UiUnsavedChangesDirective` with `[uiUnsavedChanges]="watch.unsavedChanges()"`
and the same revision binding. Use a single registration per editor.

```html
<ui-dialog [unsavedChanges]="watch.unsavedChanges()" [editRevision]="watch.editRevision()"
    [saveChanges]="saveDraft">
    <ui-dialog-content>
        <ui-dialog-title>Edit profile</ui-dialog-title>
        <!-- Place the editor here. -->
    </ui-dialog-content>
</ui-dialog>
```

`saveDraft` receives an AbortSignal. Return true only after the write succeeds.
When saving several editors, a new edit during a pending write prevents subsequent writes
and keeps the panel open. A new input cancels the pending decision and allows another
close attempt even when an application callback has yet to settle. Forward the signal to
your transport. The server can still commit a request it has already received.
Without a callback the confirmation offers Discard and Continue editing. A failed save
keeps the editor open. Supply `forms.onError` for feedback or replace the entire prompt with
`forms.confirm` returning `'save'`, `'discard'` or `'cancel'`. The dialog service accepts
`{ ...this.watch, saveChanges: this.saveDraft }` in its configuration. A plain
`unsavedChanges: () => form.dirty` callback is checked on every dismissal. A boolean
cannot distinguish two edits while the control remains dirty. Supply a monotonic
`editRevision` for custom models and silent programmatic writes. Check the same revision
before marking your own control pristine after an asynchronous save.
Use the panel's close method for guarded changes. Direct external writes to `open`,
forced disposal and teardown remain under application control. Handle discarded data in the
owner if a model outlives its view.

For route navigation, provide `UiChanges` on the page component, expose
`readonly changes = inject(UiChanges)` and add `canDeactivate: [uiCanDeactivate]` to its
route. Import both symbols from `@ui/core/behavior/changes`. A dirty scope also requests the native
browser warning on unload. Browser policy controls whether this warning appears. Applications
inside a native shell should connect their [Back adapter](mobile-host.md).

Use `injectUiDraft('profile:account-id', ['displayName'], 3600000)` from `@ui/components/form`
to capture a store factory in an injection context. Invoke it after hydration and consent.
It returns null when storage is disabled or unavailable. The default is disabled.
`persistence: { storage: 'session', version: 1 }` enables the session store for explicitly
selected fields. Choose a unique key per account, clear drafts on logout and handle quota
errors. No provider automatically writes form contents.

## Lay out a form and review steps

Install `form` and import `UiAdaptiveFormComponent` and `UiFormStepComponent` from `@ui/components/form`. Keep one native form. Each label and input can share a single grid cell. With no steps, fields simply reflow. Set `--ui-field-width` on the form to change the preferred minimum column width from 16rem.

```html
<form uiAdaptiveForm method="post" action="/addresses">
    <ui-form-step heading="Address">
        <label>Street <input name="street" autocomplete="street-address" required /></label>
        <label>City <input name="city" autocomplete="address-level2" required /></label>
    </ui-form-step>
    <ui-form-step heading="Delivery">
        <label>Postal code <input name="postal" autocomplete="postal-code" /></label>
        <label>Instructions <textarea name="instructions"></textarea></label>
    </ui-form-step>
    <button type="submit" uiFormActions>Save address</button>
</form>
```

Replace the example endpoint with the application's submission handler. Continue checks native validity before changing groups. The sticky footer provides field navigation, a count of invalid required fields and a slot for the final submit action. The browser includes enabled named fields from earlier groups in `FormData`. Disabled controls stay out of the submission. Keep shared actions outside the steps. Localize `previousFieldLabel`, `nextFieldLabel`, `remainingLabel`, `backLabel` and `nextLabel` on the form.

Press Enter in a plain single-line text field on an intermediate step to continue. The form checks the current fields and keeps the draft out of submit handlers. A native `requestSubmit()` still runs browser validation first. Reserve the submit action for the last step. Use a button with `type="button"` for other actions. Editors with their own suggestion list or IME composition keep their keyboard behavior.

The form keeps field nodes mounted while the user moves between steps. Navigation away from the page can destroy the form. Choose the fields eligible for [draft recovery](#recover-approved-fields) explicitly. Check the footer with the keyboard open and a [host viewport](mobile-host.md) if the form runs inside an app.

## Preserve an exact amount

Decimal Field edits a string of ASCII digits with an optional minus sign and decimal point. Use Number Field for applications that already exchange JavaScript numbers. Keep the original string throughout the request and storage layers when precision matters.

Import `UiAmountFieldComponent` and `UiDecimalFieldComponent` from
`@ui/components/decimal-field` into the standalone component. Use `signal` from
`@angular/core` to define `readonly draft = signal('')` and `readonly unit = signal('g')`
in the component class.

To use the same Select as the Dynamic Form account picker, install `form-select-editor` and register
`provideUiSelectEditor()` from `@ui/integrations/form-editors/select` in the enclosing component
or route. The combined `provideUiFormEditors()` also includes it. With [adaptive controls](adaptive-controls.md),
the unit list opens in a drawer on phones. Enter or Space opens the list from the keyboard.
Escape closes it and returns focus without changing the draft.

With no provider, Amount Field uses Native Select. Use `provideUiFormEditors({ select: false })`
to restore native choices in a subtree. The deferred `provideUiLazySelectEditor()` handles
Dynamic Form rows only and leaves the unit selector unchanged.

```html
<ui-amount-field
    label="Mass"
    unitLabel="Mass unit"
    unitName="unit"
    [units]="['g', 'kg']"
    [(unit)]="unit"
>
    <ui-decimal-field
        #mass="uiDecimalField"
        name="mass"
        aria-label="Mass"
        minimum="0"
        [precision]="24"
        [scale]="8"
        rounding="half-even"
        [(value)]="draft"
        required
    />
    Changing the unit keeps your entry. Confirm a conversion separately.
</ui-amount-field>
```

Enter `001.25` and change the unit from g to kg. The draft should still read `001.25`.
Enter a negative number and verify that `mass.result().kind` is `'minimum'`.

- Precision defaults to 38, including 18 places reserved for the fraction. An entry may use fewer places. Bounds are inclusive decimal strings checked after rounding.
- Excess digits are rejected by default. Choose `truncate` to discard them, `half-up` for ties away from zero or `half-even` for ties to the nearest even digit.
- Standalone controls normalize complete values on blur. Inside Amount Field, switching units preserves the draft, including leading zeros. Override either policy with `[normalizeOnBlur]`. Conversions belong to the application. When the selected unit disappears, the selector stays unselected and omits its name from FormData until the user or application chooses an available unit.
- `mass.result()` distinguishes a valid value from an empty field, an incomplete edit and a rejected input. Native submission uses the canonical string and excludes invalid drafts. With reactive forms or Signal Forms, use a string model and call `parseUiDecimal` with the same rules before sending model data. Only send the value of a valid result. Signal Forms can also use that function in a custom validator. With reactive forms, the decimal validator checks the committed string. Under `updateOn: 'blur'` or `updateOn: 'submit'`, native validity can already reflect a newer draft while the Angular control still holds the previous value.

## Route errors to the right submission

Keep a separate error map for each form. Use stable DOM ids for focus and typed paths for your API. Translate messages in the application.

```ts
import { UiFormErrors } from '@ui/components/form';

const errors = new UiFormErrors<'address.postal'>([
    { path: 'address.postal', id: 'shipping-code', label: 'Postal code' },
]);

const revision = errors.begin();
// Capture the revision before the request. Validate the response shape at the API boundary.
errors.accept(revision, [{ path: 'address.postal', message: 'Check the postal code.' }]);
```

Bind the map to a summary and to the matching field.

```html
<ui-form-error-summary
    heading="Check your entries"
    [submitted]="errors.submitted()"
    [issues]="errors.issues()"
    (reveal)="openSection($event.path)"
/>
<ui-form-field
    name="address.postal"
    validationTiming="blur"
    [error]="errors.error('address.postal')"
    [errorRevision]="errors.revision()"
>
    <ui-form-item>
        <label uiFormLabel for="shipping-code">Canadian postal code</label>
        <input
            uiInput
            uiFormControl
            id="shipping-code"
            [uiInputMask]="masks.postal"
            [rawValue]="postal()"
            (rawValueChange)="editPostal($event)"
        />
        <input type="hidden" name="postal" [value]="postal()" />
        <ui-form-message />
    </ui-form-item>
</ui-form-field>
```

Expose `UI_INPUT_MASKS` from the Input family as `masks`. In `editPostal`, call `errors.edit('address.postal')` before updating the signal. Do this for every committed edit, including programmatic corrections while a response is pending. Reset the map with `errors.reset()`. A superseded response returns false from `accept`. Unknown paths stay visible as form-wide messages. The summary opens enclosing native details elements automatically. For a custom step, render the requested field synchronously in `openSection` so focus can move after Angular renders.

When an external write replaces the active decimal or masked value during IME composition, the newer model value takes precedence at composition end.

Local validation defaults to `interaction`, which reveals settled errors after editing, leaving the control or submitting. Choose `change`, `blur` or `submit` to narrow the initial trigger. Submission reveals settled local errors under every policy. The field delays local errors during IME composition and pending checks. Explicit server errors appear immediately.

The optional mask directive accepts text or telephone inputs. Its slots accept ASCII digits (`#`), letters (`A`) or either (`*`). The supplied phone, identifier and postal patterns illustrate specific formats. Validate completeness and regional rules separately. A named visible input submits formatted text. The example names only the hidden control to submit raw characters. Mirror disabled state on the hidden control when disabling the visible input independently.

## Recover approved fields

Import `UiFormDraft` from `@ui/components/form` and create it after rendering, only when the user and application allow storage. Use an account-specific key, an explicit field list and an expiration in milliseconds. Exclude passwords, verification codes and private data.

```ts
const draft = new UiFormDraft(
    sessionStorage,
    'editor:current-account',
    ['title', 'note'],
    2,
    900_000,
);
const recovery = draft.recover(initialValues, currentValues);
```

The draft factory captures field permissions when it is configured. Each approved field
must be an own string value. Missing or nested values cause a write to fail before it can
replace the last saved draft.

Offer `recovery.values` for review before applying them. The adapter leaves values edited since the initial snapshot untouched and returns their keys in `recovery.conflicts`. Recover before scheduling the first `draft.save(currentValues)`. Call `draft.discard()` after successful submission or explicit discard. Expired, corrupt and incompatible drafts are removed. Removing a saved field from the approved list invalidates that snapshot, even when the schema version is unchanged. Handle storage access and quota errors in the application or supply an in-memory `UiDraftStore`.

## Keep repeated and conditional groups predictable

Add `UiFormRepeatComponent`, `UiRepeatRowDirective` and `UiConditionalSectionDirective`
from `@ui/components/form` to the component's `imports`, along with `UiInputDirective` from
`@ui/components/input` and `ReactiveFormsModule` from `@angular/forms`.

```html
<ui-form-repeat [(rows)]="rows" [create]="createRow" [labels]="actions">
    <ng-template [uiRepeatRow]="rows()" let-item let-key="key">
        <label>
            City
            <input uiInput [name]="'city-' + key" [formControl]="item.city" />
        </label>
    </ng-template>
</ui-form-repeat>
```

Supply a unique stable key and the row's control group in each `UiRepeatRow`. The factory receives the source value when duplicating. Build a new set of controls for the copy. Moving a row retains its controls, validation and element identity. Localize `item`, `add`, `duplicate`, `remove`, `up` and `down` in the action labels.

```html
<fieldset
    [uiConditionalSection]="shipping()"
    #section="uiConditionalSection"
    clearInactive
    (clear)="city.reset()"
>
    <label>
        City
        <input
            uiInput
            [name]="section.nameFor('city')"
            [required]="section.requiredFor()"
            [formControl]="city"
        />
    </label>
</fieldset>
```

Inactive sections hide and disable the fieldset by default. Their contents remain available for reactivation. Use `hideInactive`, `disableInactive`, `excludeInactive` and `validateInactive` to choose visibility, native availability, naming and required constraints independently. HTML always omits disabled controls from validation and FormData. Keep the section enabled to submit hidden controls. The optional clear event fires only on an active-to-inactive transition. Keep the Angular form model's disabled state and validators consistent with the same policy when sending Angular model data.

## Review dates across clock changes

Import `UiDateTimeRangeComponent`, `resolveRangeEndpoint` and the `UiDateTimeRangeLabels`
type from `@ui/components/date-picker`. Import `CalendarDate` from `@internationalized/date`.

Use `UiDateTimeRangeComponent` with a named IANA `timeZone`, localized `UiDateTimeRangeLabels`, two `CalendarDate` models and local `HH:mm` strings. A skipped time requires correction. A repeated time presents both UTC instants. Editing a reviewed value requires review again. Persist only the `confirmed` event. A completed native reset restores the initial clocks and clears offset choices and any pending review.

Use `[dateOnly]="true"` for inclusive calendar days. The confirmed result has kind `date` and preserves both ISO days. Timed ranges emit kind `instant` with UTC timestamps and the selected display zone. The pure `resolveRangeEndpoint` helper supports the same checks outside the component.

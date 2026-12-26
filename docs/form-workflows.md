# Forms and precise input

Use the standalone components from the installed `@ui/components/decimal-field`, `@ui/components/form`, `@ui/components/input` and `@ui/components/date-picker` families. Each can be installed separately. The Decimal Field, Form and Date Picker pages in the showcase include interactive examples.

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

Create `UiFormDraft` after rendering, only when the user and application allow storage. Use an account-specific key, an explicit field list and an expiration in milliseconds. Exclude passwords, verification codes and private data.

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

Offer `recovery.values` for review before applying them. The adapter leaves values edited since the initial snapshot untouched and returns their keys in `recovery.conflicts`. Recover before scheduling the first `draft.save(currentValues)`. Call `draft.discard()` after successful submission or explicit discard. Expired, corrupt and incompatible drafts are removed. Removing a saved field from the approved list invalidates that snapshot, even when the schema version is unchanged. Handle storage access and quota errors in the application or supply an in-memory `UiDraftStore`.

## Keep repeated and conditional groups predictable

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

Use `UiDateTimeRangeComponent` with a named IANA `timeZone`, localized `UiDateTimeRangeLabels`, two `CalendarDate` models and local `HH:mm` strings. A skipped time requires correction. A repeated time presents both UTC instants. Editing a reviewed value requires review again. Persist only the `confirmed` event. A completed native reset restores the initial clocks and clears offset choices and any pending review.

Use `[dateOnly]="true"` for inclusive calendar days. The confirmed result has kind `date` and preserves both ISO days. Timed ranges emit kind `instant` with UTC timestamps and the selected display zone. The pure `resolveRangeEndpoint` helper supports the same checks outside the component.

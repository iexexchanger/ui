# Angular configuration and interaction

Each family imports its own providers. Add the optional `@iex-ui/behavior` registry item for
preferences, command definitions, asynchronous options, the inspector or the unstyled listbox.
Use `@ui/core/behavior` in TypeScript. A standalone Button needs none of these features.
See [installation and entry points](installation-and-contracts.md) and [icon providers](icons.md).

## Choose a provider

Use the [provider reference](providers.md#provider-reference) to find the import, signature, defaults and a copyable example. In the showcase, open `/docs/providers` and search by function or setting, such as `searchThreshold`.

- Add `provideUi()` to your existing application providers to enable adaptive panels, layout and preferences together. Use [adaptive controls](adaptive-controls.md#install-and-enable) to set up the viewport and install the required registry items.
- Use `provideUiAdaptiveControls()` from `@ui/components/drawer` for panels alone. Pass options directly. With `provideUi()`, put those options under `adaptive` instead.
- Place `provideUi({ adaptive: false })` on a route to opt out of inherited picker adaptation. The route keeps its layout and preferences.
- Use [family defaults](#choose-defaults-for-a-feature) to configure a group of components. For one instance, bind the input on that instance.
- Register `provideTheme()` at application startup. Install the optional [UI SDK integration](ui-sdk.md) only when you need it. Choose one of its typeahead entry points per environment injector.

## Choose defaults for a feature

Register each provider once per injector. A setting starts with its built-in default, then
inherits overrides from the application, route and component subtree, in that order. The
component's explicit input wins. Siblings keep their own nearest providers. Omit a property
to inherit it. A new injector resolves a new snapshot.

```ts
import { provideUiButtonDefaults } from '@ui/components/button';
import { provideUiInputDefaults } from '@ui/components/input';
import { provideUiTableDefaults } from '@ui/components/table';
import { provideUiDataTableDefaults } from '@ui/components/data-table';

export const operationsProviders = [
    provideUiButtonDefaults({ size: 'sm', variant: 'outline' }, 'operations'),
    provideUiInputDefaults({ uiSize: 'sm' }, 'operations'),
    provideUiTableDefaults({ density: 'compact', stickyHeader: true }, 'operations'),
    provideUiDataTableDefaults({ searchable: false, pageSize: 0, emptyText: '' }, 'operations'),
];
```

Pass this array to a route or component's `providers`. A table with `[stickyHeader]="false"`
retains compact density. A data table inherits density. An explicit `query.pageSize` wins
over the data table default. Zero disables local pagination. Use a positive size for
server pages. An empty string leaves the empty message blank. The Input provider covers
native `uiSize`, Text Input, Select Trigger, Combobox Trigger and Combobox Input.

To investigate one setting, call `inspectUiDefault` in an injection context. Supply the
library fallback and, if the host binds a value, the binding as the fourth argument.

```ts
import { inspectUiDefault } from '@ui/core/behavior';
import { UI_TABLE_DEFAULTS } from '@ui/components/table';

// Inside a component in the operations route
readonly density = inspectUiDefault(UI_TABLE_DEFAULTS, 'density', 'default');
```

A development build returns `{ value: 'compact', origin: 'operations', reason: 'provider' }`.
Other reasons are `input` and `built-in`. Origins are recorded only in development. The
inspector returns `null` in optimized Angular builds. Keep diagnostics out of rendering logic.

## Scope layout and touch settings

Register [`provideUi()`](adaptive-controls.md#install-and-enable) from `@ui/components/drawer` for adaptive panels, layout defaults and preferences. To override just layout policy on a route, import `provideUiLayout` from `@ui/core/behavior`. It merges local settings with the parent injector's layout. This example keeps comparison tables intact and turns off both swipe shortcuts and host feedback for one route.

```ts
import { provideUiLayout } from '@ui/core/behavior';

export const comparisonProviders = [
    provideUiLayout({
        table: 'table',
        swipeActions: false,
        haptics: 'off',
        touchTargets: 'comfortable',
        contrast: 'more',
    }),
];
```

| Setting | Choices and effect |
| --- | --- |
| `mobile`, `desktop` | Defaults of 640 and 1024 local CSS pixels. The picker breakpoint belongs to `adaptive` and defaults to 768. |
| `navigation` | `auto`, `bottom`, `rail` or `side` for App Shell. |
| `table` | `auto` uses metadata or a summary template. `cards` enables summaries under the threshold. `table` keeps the native table. |
| `tabs` | `provideUi()` enables `auto`. Choose `select` or `scroll` for horizontal tabs. An unconfigured tab list retains its strip. |
| `touchTargets` | Use `auto` for adaptive panels, `comfortable` for larger targets or `inherit` for the surrounding task. |
| `contrast` | `system` or `more`. Reflect contrast and task settings through `uiPreferences` on the surrounding element. |
| `swipeActions`, `haptics` | Set `swipeActions: false` to keep explicit commands without a swipe. Choose `haptics: 'off'` to suppress optional [host feedback](mobile-host.md). |

## Change preferences while a panel is open

Use a signal for settings that change within the same injector. Supply a literal or signal
to `provideUiPreferences` at the application or route boundary. Import
`UiPreferencesDirective` in the view and attach it to a container.

```html
<section uiPreferences>…</section>
<section
    [uiPreferences]="{ density: 'compact', motion: 'reduced', language: 'ar', direction: 'rtl' }"
>
    …
</section>
```

Descendants can read `inject(UI_PREFERENCES)()`. An empty object restores inherited
settings. The host reflects `data-ui-density`, `data-ui-task`, `data-ui-motion`, `lang`
and `dir`. Open overlays that inherit portal context follow changes. Task values are
`operator`, `account` and `touch`. Density accepts `compact`, `default` or `comfortable`.
Use `system` or `reduced` for motion. The application still owns translation, number
formatting, storage and the initial per-request server values. Where no local or inherited
setting exists, static attributes on the element remain in place. Clearing the last
override restores the template attribute, including a native value such as `dir="auto"`.

## Style supported parts

The [generated contract](component-contracts.json) describes each component family.
`variants` lists literal choices for typed appearance inputs, `parts` lists public
`data-slot` names, `projection` lists content selectors, `variables` lists documented
custom properties and `contexts` names exported context types. Empty arrays mean no
entries are declared for that category. The generated family references describe the
corresponding inputs and examples. Strict Angular templates check variant bindings.

Place overrides in a stylesheet that reaches the public parts. Scope them to your own
container so neighboring controls keep their appearance.

```css
.operations [data-slot='select-trigger'][data-state='open'] {
    border-color: var(--ring);
}

.operations [data-slot='select-trigger-indicator'] {
    color: var(--foreground);
}
```

## Own state at one boundary

Use a model binding such as `[(value)]` to keep the parent and widget in sync. For
an explicit input and output pair, update the owning signal when you accept the event.
A one-way input alone does not undo a widget's local model writes. Omit the binding to
use the family's local state where supported. A `default*` input supplies initial state
or a documented reset value. Use the current binding to drive subsequent changes.

The contract's `models` entries give the owning class, binding, change event, type and
declared initializer. A required model needs a parent value. See the family reference for
computed initializers, nullable sentinels and explicit input/output pairs. Treat change
outputs as notifications. Cancel synchronously only at a documented request hook.
For workflows that require approval, keep a separate draft and commit it on confirmation.

| Families                                                                                                            | Owner and initial state                                                                                       | User action and cancellation                                                                                   |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Accordion, Navigation Menu, Stepper, Toggle Group                                                                   | Bind `value` or use `defaultValue`.                                                                           | Activation updates the selection. Gate unavailable choices before activation.                                  |
| Tabs, Collapsible                                                                                                   | Bind `value` or `open`, with `defaultValue` or `defaultOpen` for local state.                                 | Cancel the corresponding change-details request before the change output.                                      |
| Alert Dialog, Dialog, Context Menu, Dropdown Menu, Menubar, Popover, Responsive Overlay, Hover Card, Tooltip, Trace | Bind `open`. Use `defaultOpen` where declared. Keep menu values separate from visibility.                     | Trigger and dismissal update visibility. Apply the family's dismissal options before allowing a close.         |
| Drawer, Sheet                                                                                                       | Own `open` and `snapPoint` separately or use their defaults.                                                  | Cancel the relevant open or snap-point request in its details handler.                                         |
| Checkbox, Switch, Toggle, Radio Group                                                                               | Use `checked`, `pressed` or `value` and the matching default.                                                 | The matching change-details handler can cancel the request.                                                    |
| Select, Combobox, Cascade Select                                                                                    | Bind `value`. Select and Combobox also provide `defaultValue` and open state.                                 | Use Select's `valueChangeDetails` or Combobox's `canSelect`. Cascade Select reports a selection independently. |
| Calendar, Range Calendar, Date Picker                                                                               | Own the date or range. Calendar month, popup state and time fields have separate bindings where supported.    | Restrict allowed dates before selection. Closing a panel alone does not roll back an accepted edit.            |
| Input, Input OTP, Password Input, Number Field, Decimal Field, Token Input                                          | Start from the parent value, form control or declared initializer. Keep raw input, units and tokens distinct. | Follow committed edits. Apply each control's validation or read-only options before editing.                   |
| Color Picker, Rating, Segmented Control, Image Cropper                                                              | Bind the selected value or crop.                                                                              | Keep a draft when selection or cropping needs confirmation.                                                    |
| Form, Questionnaire                                                                                                 | Supply required rows. Keep question, answer and checked state in the relevant model.                          | The form owner decides whether to submit or discard edits.                                                     |
| Command, Data Table, Pagination, Tree                                                                               | Own search, query, column state, page or key sets independently. Use `defaultPage` for local pagination.      | Reconcile change events and cancel stale data requests. A command selection is a separate event.               |
| Breadcrumb, Code Block, Chart, Sidebar, Resizable                                                                   | Bind expansion, table visibility, collapse, mobile visibility or size as appropriate.                         | Toggle or resize updates the relevant model. Restore a saved snapshot to undo a change.                        |

### Distinguish parent writes, edits and native resets

A form's `writeValue` must leave the registered CVA change callback silent. An Angular
model can still report an internal write. A canceled native reset is ignored. Allow the
browser and Angular to settle before checking the final rendered value.

| Control    | Parent write                                                                               | User edit                                                                                                       | Accepted native reset                                                                       |
| ---------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Select     | A bound selection overrides the initial default. A CVA write bypasses the request handler. | `valueChangeDetails` fires before the model and form callback. Calling `cancel()` keeps the previous selection. | Without a CVA owner, restore `defaultValue`, clear touched state and close.                 |
| Combobox   | A CVA write normalizes the supplied selection and clears the query.                        | Returning false from `canSelect` rejects the choice. A committed selection updates the form.                    | Without a CVA owner, restore the captured initial selection, clear touched state and close. |
| Text Input | A new bound string updates the native input.                                               | A committed input updates the string model.                                                                     | Read the native value after reset. Signal Forms keeps its final model value authoritative.  |

## Compose an unstyled listbox

Import `UiListboxDirective` and `UiListboxOptionDirective` from the behavior entry point.
Provide unique string keys, a list name, plain option content and visible focus styles.

```html
<div uiListbox aria-label="City" [(value)]="city" class="cities">
    @for (item of cities(); track item.value) {
    <div [uiListboxOption]="item.value" [label]="item.label" [disabled]="item.disabled">
        {{ item.label }}
    </div>
    }
</div>
```

Use `:focus-visible` on the list, `[data-highlighted]` for navigation and
`[aria-selected='true']` for selection. Focus stays on the list. Arrows, Home, End and
typeahead move the highlight. Enter, Space or a click select. Disabled options are
skipped. Tab and Escape remain available to the enclosing UI. Both plain rows and
cards use this same interaction model. Space continues a matching multiword prefix during
typeahead. When no label matches that longer prefix, Space selects the highlighted option.
Selection, blur and disabling the list end the current typeahead sequence.

[Angular Aria](https://angular.dev/guide/aria/overview) offers another set of headless
directives for projects using its widget conventions. This single-select prototype
reuses iEX UI's typeahead provider, application-scoped IDs and keyboard rules. It needs
no additional adapter. Pick one owner for keyboard handling, focus and ARIA on a list.

## Load options by query and cursor

Create one session per independently searchable list inside an injection context.
The application's loader receives `{ query, cursor, signal }` and returns a promise of
`{ items, next? }`. Validate remote data in the loader. Use unique string values and
labels so the same response shape works with all three virtual lists.

```ts
import { createUiAsyncOptions } from '@ui/core/behavior';
import type { UiSelectOption } from '@ui/components/select';

// Inside a component with a directory service
readonly cities = createUiAsyncOptions<UiSelectOption>((request) => this.directory.page(request));
```

```html
<ui-combobox
    #finder
    virtualScroll
    [items]="cities.items()"
    [filter]="false"
    (inputValueChange)="finder.isOpen() && cities.search($event)"
    (openChange)="$event ? cities.search('') : cities.cancel()"
>
    <ui-combobox-input aria-label="City" />
    <ui-combobox-content><ui-combobox-list /></ui-combobox-content>
</ui-combobox>
@if (cities.status() === 'loading') {
<span role="status">Loading cities…</span>
} @if (cities.status() === 'empty') {
<span role="status">No cities found</span>
} @if (cities.status() === 'error') {
<button type="button" (click)="cities.retry()">Retry</button>
} @if (cities.hasMore()) {
<button type="button" (click)="cities.more()">Load more</button>
}
```

For Select use `virtualScroll`, `[items]="cities.items()"` and a separate search input
for server queries. For Command use `virtualScroll`, the same items binding,
`[shouldFilter]="false"` and `(searchChange)="cities.search($event)"`.
Preserve selected labels separately if they must survive an unloaded page.
Guard the query handler because closing Combobox clears its input. Cancel when the
owning panel closes, including closures driven directly by the parent.
Destruction cancels automatically. A new query invalidates all pending results even if
the transport ignores the abort signal. A failed continuation preserves previous pages.
An omitted or null cursor ends pagination. A repeated cursor reports an error.

If a signal drives the search, an effect can call `void cities.search(term())`. Only the
inputs you read in the effect become dependencies. A page cursor returned by the server
never restarts the search. Read any filters that should trigger a new search explicitly
in the effect. If an abort listener closes the panel or starts another search, that newer
operation takes precedence.

Combobox and Command keep IME candidates local to the native input. Their search models
receive the committed string once. A composition ending after Combobox closes leaves the
list closed and restores the field's display value.

## Share commands across views

Create commands once per feature. Read permissions or current selection from signals
in the definition callback. Keep execution in the application.

```ts
import { createUiActions } from '@ui/core/behavior';

// Inside a component with a selection signal and an export handler
readonly actions = createUiActions<'export'>(
    () => [{ id: 'export', label: 'Export', shortcut: 'Alt+E', disabled: !this.selection() }],
    () => this.exportSelection(),
);
```

- Pass `[actions]="actions.items()"` to `ui-toolbar-overflow`, supply `moreLabel` and dispatch
  `(invoked)="actions.invoke($event)"`.
- Render `actions.items()` in the menu, tracking each ID. Give each `ui-dropdown-menu-item`
  its visible label, `[disabled]="item.disabled"` and `(selected)="actions.invoke(item.id)"`.
- Pass `[items]="actions.options()"` to `ui-command virtualScroll` and dispatch
  `(selected)="actions.invoke($event)"`.

The action set checks current availability again at dispatch. It rejects unknown or
disabled IDs, and reports duplicate IDs or blank labels when evaluating the definitions.
Shortcuts are searchable metadata. The host owns key bindings and their lifetime.

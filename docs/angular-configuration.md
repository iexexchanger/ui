# Angular configuration and interaction

Each family imports its own providers. Add the optional `@iex-ui/behavior` registry item for
preferences, command definitions, asynchronous options or the unstyled listbox.
Use `@ui/core/behavior` in TypeScript. A standalone Button needs none of these features.
See [installation and entry points](installation-and-contracts.md) and [icon providers](icons.md).

## Choose a provider

Use the [provider reference](providers.md#provider-reference) to find the import, signature, defaults and a copyable example. In the showcase, open `/docs/providers` and search by function or setting, such as `searchThreshold`.

- Add `provideUi()` to your existing application providers to enable adaptive panels, layout and preferences together. Use [adaptive controls](adaptive-controls.md#install-and-enable) to set up the viewport and install the required registry items.
- Use `provideUiAdaptiveControls()` from `@ui/components/drawer` for panels alone. Pass options directly. With `provideUi()`, put those options under `adaptive` instead.
- Place `provideUi({ adaptive: false })` on a route to opt out of inherited picker adaptation. The route keeps its layout and preferences.
- Use [family defaults](#choose-defaults-for-a-feature) to configure a group of components. For one instance, bind the input on that instance.
- Register `provideTheme()` at application startup. Install the optional [UI SDK integration](ui-sdk.md) only when you need it. Choose one of its typeahead entry points per environment injector.

## Choose a smaller installation

The [CLI](installation-and-contracts.md) follows the imports of each component. Keep using `@ui/core/behavior` with the aggregate `behavior` item. To install a single feature, choose its focused registry item and import the matching module. The registry installs transitive dependencies automatically.

| Registry item | TypeScript import | Purpose |
| --- | --- | --- |
| `behavior-errors` | `@ui/core/behavior/errors` | Localized errors without overlay controls |
| `behavior-resources` | `@ui/core/behavior/resource` | Reads, cancellation and shared requests |
| `behavior-profile` | `@ui/core/behavior/profile` | Scoped user and application preferences |
| `behavior-performance` | `@ui/core/behavior/performance` | Rendering policies for a route or application |
| `behavior-layout` | `@ui/core/behavior/layout` | Container breakpoints and presentation |
| `behavior-actions` | `@ui/core/behavior/shortcuts` | Action and shortcut registrations |
| `behavior-changes` | `@ui/core/behavior/changes` | Pending edits and leave confirmation |
| `behavior-listbox` | `@ui/core/behavior/listbox` | [Single selection with custom markup](headless-navigation.md) |

For example, run `pnpm exec iex-ui add behavior-errors` in your Angular workspace and import `provideUiErrors` from `@ui/core/behavior/errors`. See [rendering profiles](rendering-performance.md), [selective and deferred form editors](form-workflows.md#choose-the-picker-bundle), [indexed search](indexed-search.md), [layout](../packages/ui/components/layout/README.md) and [adaptive panels](../packages/ui/components/page-panel/README.md).

### Keep the application shell small

The [showcase and SSR site](../apps/app/src/app/app.config.ts) register adaptive controls,
layout and preferences individually. With `drawer` installed, these providers reproduce
the default panel, tab and preference settings of `provideUi()`.

```ts
import { provideUiAdaptiveControls } from '@ui/components/drawer';
import { provideUiLayout } from '@ui/core/behavior/layout';
import { provideUiPreferences } from '@ui/core/behavior/preferences';

export const providers = [
    provideUiAdaptiveControls(),
    provideUiLayout({ tabs: 'auto' }),
    provideUiPreferences({}),
];
```

Choose one registration style per injector. Keep feature providers with the routes
that use them. An eager import elsewhere can still pull that code into the initial bundle.
Check the production build before and after moving a provider. The registry controls which
source files the CLI installs. The bundler determines which of those files a browser loads.

## Read data and present errors

Install `behavior` for the individual providers or use the matching `resources`, `errors`
and `profile` options on `provideUi` from `@ui/components/drawer`. Construct the account
signal per application or SSR request. Use a stable, non-secret tenant and account identifier.

```ts
import { signal } from '@angular/core';
import { provideUi } from '@ui/components/drawer';

const account = signal<string | null>(null);
const providers = provideUi({
    profile: { application: 'console', account, storage: 'session', version: 2 },
    resources: { deduplicate: true, cacheTime: 15000 },
    errors: { map: (error, target) => {
        if (target === 'form' && error === 'duplicate-name') {
            return { target: 'field', path: 'name', message: 'Choose a different name.' };
        }
        return undefined;
    } },
});
```

Create the resource in a component's injection context. A loader owns transport and
response validation. Return `{ items, next }`, using null or an absent cursor at the end.
Use a stable loader reference for equivalent reads. Do not use read retries for writes.

```ts
import { injectUiErrors, injectUiResource, injectUiWorkspace } from '@ui/core/behavior';

readonly feedback = injectUiErrors();
readonly workspace = injectUiWorkspace('venues');
readonly venues = injectUiResource({
    key: 'venues',
    loader: this.directory.listVenues,
    debounce: 150,
    reconnect: true,
});
```

Start with `venues.search('')` or bind search input. Call `more()` to append, `retry()` to
repeat the failed page, `refresh()` to replace existing results after success and `cancel()`
on close. Destruction cancels outstanding reads. Install `load-more` and import
`UiResourceViewComponent` for the built-in progress, empty, retry and pagination controls.

```html
<ui-resource-view [resource]="venues">
    @for (venue of venues.items(); track venue.id) {
        <p>{{ venue.name }}</p>
    }
</ui-resource-view>
```

Sharing and caching are off by default. Equivalent reads include loader identity, key,
application, account, optional `scope` signal, language, query and cursor. Set `scope` for
other request inputs such as a tenant or permission revision. Completed pages are bounded
to 64 per loader. One consumer can stop while another still awaits the page. Scope changes
hide the previous result immediately. Set `reloadOnScopeChange` only for queries safe to
repeat in the new context. Otherwise start a new search after switching accounts. Pending
timers, retries and reconnect events cannot replay the previous query in the new scope.
Automatic `retry` adds at most three read attempts. A shared continuation keeps the same
cursor on retry. If a server returns no rows and a next cursor, the view still offers
Load more. A refresh invalidates cached continuations for that query.

Call `feedback.clear()` before a new submission. On failure call `feedback.report(error, 'form')`.
Bind `[serverErrors]="feedback.fields()"` on Dynamic Form and show `feedback.issue()?.message`
once in the form. Direct field failures can use `report(error, 'field', 'guests.0.email')`.
Other destinations are `list`, `network`, `application` and `notification`. Connect
`errors.notify` to the application's notification service. Return null from the mapper to
suppress a handled failure or undefined for a localized fallback. Cancellation stays silent.
If the notification service throws, the safe message remains available in `feedback.issue()`.
Map only known codes to trusted messages. Keep response bodies and stack traces out of UI text.

## Remember layout settings

Apply `[uiPreferences]="workspace.value()"` to a container. Update with
`workspace.set({ ...workspace.value(), density: 'compact' })` or call `workspace.reset()`.
The workspace accepts language, direction, task, motion, theme, density, sidebar state,
page size, tab ID, expanded IDs and panel sizes. Bind theme and locale to the application's
theme and locale controls. Search text, filters, permissions and drafts stay outside the workspace.

For Data Table use `injectUiTablePreferences('venues', () => this.columns())` from
`@ui/components/data-table`. Bind `[columnState]="layout.value()"` and
`(columnStateChange)="layout.set($event)"`. Pass the currently authorized definitions.
The helper restores order, visibility, width and pinning against those definitions.
Choose a distinct feature key for each saved view.

`provideUiProfile` supports `memory`, `session`, `local` and a custom adapter with
`read`, `write` and `remove`. The adapter may be asynchronous. Check `ready()` and
`failed()` when displaying persistence status. Values remain usable after quota or access
errors. Storage starts after rendering. A delayed read cannot overwrite user input.
Use `injectUiPreference(feature, initial, decode)` for a custom setting. Validate unknown
data in `decode(raw, version)`, migrate older versions and return undefined on rejection.
The reader ignores future versions without deleting them. Expired entries and documents
longer than 65,536 characters are rejected. A new write invalidates outstanding reads of
that key in the same provider. A storage failure leaves the current value in memory.
Use `lifetimeMs` for expiry. Setting the account to null clears mounted keys by default.
Set `clearOnLogout: false` to retain those keys across sessions. The server must authorize
remote reads and writes independently of the client key.

## Configure a multilingual editor

Install `drawer` for the combined provider. Install `devtools` separately for development inspection.
An application using only language, shortcuts or form policies can install `behavior` and use
the individual [providers](providers.md) instead.

```ts
import { signal } from '@angular/core';
import { provideUi } from '@ui/components/drawer';
import { provideUiDevtools } from '@ui/integrations/devtools';
import type { UiLocaleOptions } from '@ui/core/behavior';

export function editorSettings() {
    const locale = signal<UiLocaleOptions>({
        locale: 'ru-RU',
        fallback: 'en',
        timezone: 'Europe/Moscow',
        currency: 'RUB',
        firstDayOfWeek: 1,
    });
    const providers = provideUi({
        locale,
        adaptive: { breakpoint: 768, widthSource: 'container' },
        layout: { navigation: 'auto', table: 'auto', touchTargets: 'auto' },
        forms: { protectUnsavedChanges: true, focusFirstError: true },
        shortcuts: {
            enabled: true,
            bindings: { 'mod+s': 'save', 'mod+k': 'search' },
        },
        persistence: { storage: 'session', version: 1 },
        devtools: provideUiDevtools(),
    });
    return { locale, providers };
}
```

Create the settings once per application or server request. Pass `settings.providers` to Angular.
Use `settings.locale.update(current => ({ ...current, locale: 'en-GB' }))` to update mounted
controls. Use the same initial settings on the server and client. Restore a saved language only
after hydration. Apply `uiPreferences` to the surrounding container to reflect `lang` and `dir`.
Authored direction and language take precedence over the locale's script and language.

English and Russian library messages are included with their respective controls. For other
languages provide a plain string dictionary under `messages`. For example,
`{ locale: 'de-AT', messages: { de: { 'ui.pagination.label': 'Seiten' } } }` first checks
`de-AT`, then `de`, then the fallback language. A nested dictionary overrides individual keys.
An invalid saved language tag falls back to the configured fallback, the parent language
or English. Invalid dictionary tags are skipped. Unsupported time zones and malformed currency
codes leave inherited settings in effect.
Names match the Angular translation IDs. Keep placeholders such as `{count}` and `{total}` in
the table selection message. Without a locale the existing Angular translations remain active.
Translate application content such as schema labels, table headers and server errors in the host.

For labels resolved by `uiLabel`, a value equal to the original component label follows the
active language. Any different value, including an empty string, stays as supplied. To keep
the same wording across languages, set the message ID in each language's dictionary.
Explicit calendar locale, time zone and weekday inputs take precedence even when their
values coincide with the original defaults.

Calendars and date pickers read the time zone and first weekday. Sunday is 0 and Saturday is 6.
Date-time ranges still require a zone to disambiguate their endpoints. Number Field inherits
the currency code only with `[formatOptions]="{ style: 'currency' }"`. Decimal Field accepts
the regional decimal separator and keeps exact text with a dot in the application model.
Use [schema forms and change protection](form-workflows.md#build-a-form-from-a-schema) for
submission, saved drafts and navigation.

## Share actions and keyboard shortcuts

Create the action set in an injection context with `injectUiActions`. The standalone
`createUiActions` helper also remains available outside Angular. Import `UiShortcutsDirective`
where the keyboard scope lives. This example uses the editor keymap above.

```ts
readonly actions = injectUiActions(
    () => [
        { id: 'save', label: 'Save', disabled: !this.dirty() },
        { id: 'search', label: 'Find a record' },
    ],
    (id) => {
        if (id === 'save') this.save();
        else this.openSearch();
    },
);
```

```html
<section [uiShortcuts]="actions">
    @for (action of actions.items(); track action.id) {
        <button uiButton [disabled]="!!action.disabled" (click)="actions.invoke(action.id)">
            {{ action.label }} <kbd>{{ action.shortcut }}</kbd>
        </button>
    }
</section>
```

Use `actions.options()` for command search. Keyboard events must bubble through a scope.
Place the directive inside portaled content if the panel owns commands. The nearest handler
gets the first chance to dispatch. A handled action prevents the browser default. Repeat,
IME, AltGraph and keys owned by another overlay are ignored. Text controls keep their keys
unless `allowInEditable` enables modified shortcuts. `mod` accepts Ctrl or Meta.
On non-Latin keyboard layouts a Ctrl or Meta chord can also use the physical Latin letter.
An explicit local binding or a reserved key takes precedence. Plain typing, composition and
AltGraph input never use this fallback.
Use `provideUiShortcuts({ 'mod+s': 'save' })` for a fixed map or pass a signal of options
to remap shortcuts. A null binding removes the inherited combination. Keep one binding
per action and avoid overlapping `mod` and platform-specific shortcuts.

## Preserve form edits during hydration

In an SSR application, configure hydration in the providers shared by the server and
the browser. If the Angular CLI already added `provideClientHydration()`, update that call
and keep your existing features and other providers.

```ts
import type { ApplicationConfig } from '@angular/core';
import {
    provideClientHydration,
    withEventReplay,
    withI18nSupport,
} from '@angular/platform-browser';

export const appConfig: ApplicationConfig = {
    providers: [
        provideClientHydration(withEventReplay(), withI18nSupport()),
    ],
};
```

Angular can [recreate components that contain translated blocks](https://angular.dev/guide/hydration#i18n)
when i18n hydration is off. This can replace a focused input before its handler runs, even
when your application uses only one language. Enable `withI18nSupport()` to reuse the form
controls. Event replay delivers the edits to the owning component.

Keep the initial values, option order and locale consistent on both platforms. A binding
that writes directly to an input's live `value` can erase a draft before replay. For a
native text field whose value is read on submit, use `[defaultValue]` for the initial text.
Keep later application writes and form resets separate from user input.

To check your build, delay the main browser script and edit a field in the server HTML.
Release the script, then check the selection, the model and the value received on submit.
Repeat after clearing a nonempty field. The CLI leaves the application's providers intact.

## Open a panel during hydration

Use Angular client hydration with event replay to accept clicks on server-rendered
Dialog, Drawer, Sheet and Popover triggers. Keep the initial trigger and its ID stable.
The replay handler respects disabled controls, destroyed views and canceling template
handlers. Once hydration finishes, subsequent native clicks use the regular listener.
Keyboard navigation in the wheel can replay without canceling a completed browser action.
Shortcut scopes ignore commands typed before hydration because the original focus and
selection may have changed.

## Inspect a local build

Register `provideUiDevtools()` once at application bootstrap, either independently or through
the `devtools` setting above. Press Alt+Shift+I in a development build, then hover or focus a
control. The panel shows dimensions, direction, theme, density, selected CSS variables,
open layers and focus. Button, Input and Data Table report supported setting origins.
Open a picker to see its placement reason, measured width and breakpoint. An explicit value
equal to the inherited value displays the inherited origin. Accessibility hints identify
potential missing names and broken ID references. Check semantics and keyboard behavior
with assistive technology as well.

The panel loads on demand and stays local. It does not serialize form values or send a report.
Close it with the same shortcut or its close button. Optimized builds install no inspector
providers. Applications omitting `devtools` can omit its registry item entirely.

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
Use `system` or `reduced` for motion. Set regional defaults separately with
`provideUiLocale`. The application supplies its content and initial per-request server values. Where no local or inherited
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

For a [standalone example with filtering and keyboard checks](headless-navigation.md),
install `behavior-listbox`. If you already use `behavior`, import `UiListboxDirective`
and `UiListboxOptionDirective` from the existing entry point.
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
Shortcuts are searchable metadata until a [keyboard scope](#share-actions-and-keyboard-shortcuts)
binds the action set. The scope owns the event listener for its lifetime.

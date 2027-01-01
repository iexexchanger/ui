# Select

Choose a value from a dropdown with optional virtualization for long lists.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add select` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add select` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add select` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add select` | `bun install` |

Import from `@ui/components/select`.

## Anatomy

- `ui-select` → [`UiSelectComponent`](../../packages/ui/components/select/select.component.ts)
- `ui-select-trigger` → [`UiSelectTriggerComponent`](../../packages/ui/components/select/select-trigger.component.ts)
- `ui-select-value` → [`UiSelectValueComponent`](../../packages/ui/components/select/select-value.component.ts)
- `ui-select-scroll-up-button` → [`UiSelectScrollUpButtonComponent`](../../packages/ui/components/select/select-scroll-up-button.component.ts)
- `ui-select-scroll-down-button` → [`UiSelectScrollDownButtonComponent`](../../packages/ui/components/select/select-scroll-down-button.component.ts)
- `ui-select-item` → [`UiSelectItemComponent`](../../packages/ui/components/select/select-item.component.ts)
- `ng-template[uiSelectPanel]` → [`UiSelectPanelDirective`](../../packages/ui/components/select/select-panel.directive.ts)
- `ui-select-content` → [`UiSelectContentComponent`](../../packages/ui/components/select/select-content.component.ts)
- `ui-select-label` → [`UiSelectLabelComponent`](../../packages/ui/components/select/select-label.component.ts)
- `ui-select-group` → [`UiSelectGroupComponent`](../../packages/ui/components/select/select-group.component.ts)
- `ui-select-separator` → [`UiSelectSeparatorComponent`](../../packages/ui/components/select/select-separator.component.ts)

## API

### UiSelectComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Static classes supplied by the consumer. |
| name | input | import("@angular/core").InputSignalWithTransform&lt;string, unknown&gt; | Native field name. An explicit empty string excludes the value from FormData. |
| defaultValue | input | import("@angular/core").InputSignal&lt;UiSelectValue&gt; | Default value. |
| items | input | import("@angular/core").InputSignal&lt;readonly UiSelectOption[]&gt; | Labels are available before the list first renders, including during SSR. Without items, labels come from the registered options' text. |
| virtualScroll | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Virtualizes the full items array without projected Item components. Selection, search, and keyboard navigation use the complete data set regardless of which rows are mounted. |
| form | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Associates hidden values with a native form by ID, even outside its DOM subtree. Use null to inherit the surrounding form or an empty string to opt out of form ownership. |
| placeholder | input | import("@angular/core").InputSignal&lt;string&gt; | Placeholder for `ui-select-value`. |
| density | input | import("@angular/core").InputSignal&lt;UiListDensity&gt; | Controls row height, outer padding, and spacing between options. Use compact for the original density or comfortable for touch targets. |
| multiple | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| staged | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Defers multiple selection until Apply. Cancel, Escape and outside dismissal discard the draft. Single selection and the default live mode keep their existing commit timing. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disabled state supplied by the consumer. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether the current rating is invalid. |
| required | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether a rating is required. |
| readonly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether the rating is read-only. |
| searchable | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shows a search field inside the dropdown. |
| searchPlaceholder | input | import("@angular/core").InputSignal&lt;string&gt; | Search field placeholder. |
| emptySearchText | input | import("@angular/core").InputSignal&lt;string&gt; | Message shown when no options match the search. |
| value | model | import("@angular/core").ModelSignal&lt;UiSelectValue&gt; | Current select value. |
| touched | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Touched state for Signal Forms. |
| open | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Whether the menu is open. |
| defaultOpen | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | The initial open state applies only when open is unbound. Programmatic updates do not notify user selection handlers. |
| loopFocus | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Allows keyboard navigation to wrap from the last option to the first and vice versa. |
| modal | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | A modal list blocks interaction behind a transparent backdrop. With false, the page stays interactive and an outside click closes only the list. |
| highlightItemOnHover | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Lets consumers separate pointer hover from the keyboard focus highlight. |
| valueChangeDetails | output | import("@angular/core").OutputEmitterRef&lt;UiSelectChangeEvent&gt; | Lets consumers cancel a selection before the model or form changes. |

### UiSelectTriggerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| size | input | import("@angular/core").InputSignal&lt;UiInputSize&gt; | Trigger size. Defaults to the scoped input size or the standard field height. |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Associates an external label with the actual trigger button. The wrapper never duplicates an ID supplied by the form adapter. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Forwards the accessible name to the focusable button. For a visible label, prefer an ID with `label[for]` or `aria-labelledby`. |
| aria-labelledby | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| aria-describedby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Combines the caller's description with form adapter messages, preserving existing IDs as errors appear and clear. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether the field is disabled. |
| buttonClass | input | import("@angular/core").InputSignal&lt;string&gt; | Additional classes for the inner button. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Static classes supplied on the host. |

### UiSelectValueComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes supplied by the caller. |
| placeholder | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Placeholder shown when nothing is selected. |
| maxVisibleLabels | input | import("@angular/core").InputSignal&lt;number&gt; | Maximum number of visible labels in multiple-selection mode. |
| template | input | import("@angular/core").InputSignal&lt;TemplateRef&lt;UiSelectValueContext&gt; \| null&gt; | A custom Angular template receives the value and labels for formatting or adding icons. Without a template, the component shows the default text and multi-select count. |

### UiSelectScrollUpButtonComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Styles the indicator while keeping it above the scrollable list. |

### UiSelectScrollDownButtonComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Styles the indicator while keeping it above the scrollable list. |

### UiSelectItemComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes supplied by the caller. |
| value | input | import("@angular/core").InputSignal&lt;string&gt; | Option text or value. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether the item is disabled. |
| label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Explicit label text. |
| optionId | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Stable logical ID for a recycled virtual row. Null preserves the standalone ID of a projected option. |
| optionPosition | input | import("@angular/core").InputSignal&lt;number \| null&gt; | One-based position in the full virtual collection. Projected options omit `aria-posinset`. |
| optionSetSize | input | import("@angular/core").InputSignal&lt;number \| null&gt; | Total number of virtual options for `aria-setsize`. Null omits the attribute when the total is unknown. |

### UiSelectContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| presentation | input | import("@angular/core").InputSignal&lt;UiPanelPresentation \| undefined&gt; | Overrides the adaptive profile for this panel. Omit to use the nearest family policy. |
| panelLabel | input | import("@angular/core").InputSignal&lt;string \| undefined&gt; | Accessible name for a modal presentation. Defaults to the trigger label. |
| applyLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Text for the explicit commit action in staged multiple selection. |
| cancelLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Text for discarding the current staged selection. |
| side | input | import("@angular/core").InputSignal&lt;UiSelectSide&gt; | Preferred placement side. CDK chooses a fallback near the viewport edge. |
| align | input | import("@angular/core").InputSignal&lt;UiSelectAlign&gt; |  |
| sideOffset | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| alignOffset | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| collisionPadding | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| alignItemWithTrigger | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Aligns the selected row with the trigger text when space permits. Touch and search use standard positioning to keep the field visible. |
| searchSize | input | import("@angular/core").InputSignal&lt;UiInputSize&gt; | Optional search input size on the shared field scale. Defaults to 40 px. |
| searchAutoFocus | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Allows search autofocus on open. When false, focus starts on the selected or first enabled option so the mobile keyboard stays hidden until search is requested. Shift+Tab moves from options to search and Tab returns to options. Outer boundaries preserve form tab order. With `virtualScroll`, the stable listbox holds focus and `aria-activedescendant` identifies the option once mounted. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiSelectLabelComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes supplied by the caller. |

### UiSelectGroupComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes supplied by the caller. |

### UiSelectSeparatorComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes supplied by the caller. |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowUp`, `End`, `Enter`, `Escape`, `Home`, `Space`, `Tab`.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/select-examples.component.ts) for imports, state, and event handlers.

```html
<div [class.dark]="dark()" class="min-w-0 rounded-xl bg-background p-3 text-foreground sm:p-4">
    <div class="grid min-w-0 gap-8 md:grid-cols-2">
        @for (density of densities; track density.value) {
            <section class="min-w-0 space-y-3">
                <h3 class="text-sm font-medium">{{ density.label }}</h3>
                <ui-select [density]="density.value">
                    <ui-select-trigger [aria-label]="'Select density: ' + density.label">
                        <ui-select-value placeholder="Choose a fruit" />
                    </ui-select-trigger>
                    <ui-select-content [alignItemWithTrigger]="false" align="start">
                        @for (fruit of fruits; track fruit.value) {
                            <ui-select-item [value]="fruit.value">
                                {{ fruit.label }}
                            </ui-select-item>
                        }
                    </ui-select-content>
                </ui-select>
                <p class="text-sm text-muted-foreground">{{ density.description }}</p>
            </section>
        }
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Selected item aligned with the trigger</h3>
            <ui-select defaultValue="banana" class="w-full max-w-64">
                <ui-select-trigger aria-label="Aligned fruit selection">
                    <ui-select-value placeholder="Choose a fruit" />
                </ui-select-trigger>
                <ui-select-content>
                    <ui-select-group>
                        <ui-select-label>Fruits</ui-select-label>
                        @for (fruit of fruits; track fruit.value) {
                            <ui-select-item [value]="fruit.value">
                                {{ fruit.label }}
                            </ui-select-item>
                        }
                    </ui-select-group>
                </ui-select-content>
            </ui-select>
            <p class="text-sm text-muted-foreground">
                Start typing a name. Tapping opens the list below the input.
            </p>
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">List below input</h3>
            <ui-select class="w-full max-w-64" placeholder="Choose a theme">
                <ui-select-trigger aria-label="Interface theme">
                    <ui-select-value />
                </ui-select-trigger>
                <ui-select-content [alignItemWithTrigger]="false" align="start">
                    <ui-select-item value="light">Light</ui-select-item>
                    <ui-select-item value="dark">Dark</ui-select-item>
                    <ui-select-item value="system">System</ui-select-item>
                </ui-select-content>
            </ui-select>
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Groups and a separator</h3>
            <ui-select>
                <ui-select-trigger aria-label="Project section">
                    <ui-select-value placeholder="Choose a section" />
                </ui-select-trigger>
                <ui-select-content [alignItemWithTrigger]="false">
                    <ui-select-group>
                        <ui-select-label>Product</ui-select-label>
                        <ui-select-item value="design">Design</ui-select-item>
                        <ui-select-item value="development">Development</ui-select-item>
                    </ui-select-group>
                    <ui-select-separator />
                    <ui-select-group>
                        <ui-select-label>Team</ui-select-label>
                        <ui-select-item value="support">Support</ui-select-item>
                        <ui-select-item value="billing" disabled>
                            Billing unavailable
                        </ui-select-item>
                    </ui-select-group>
                </ui-select-content>
            </ui-select>
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Long list</h3>
            <ui-select defaultValue="zone-18">
                <ui-select-trigger aria-label="Time zone">
                    <ui-select-value />
                </ui-select-trigger>
                <ui-select-content class="max-h-64">
                    <ui-select-group>
                        <ui-select-label>Time zones</ui-select-label>
                        @for (zone of zones; track zone.value) {
                            <ui-select-item [value]="zone.value">
                                {{ zone.label }}
                            </ui-select-item>
                        }
                    </ui-select-group>
                </ui-select-content>
            </ui-select>
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Virtual list with 5000 options</h3>
            <p class="text-sm text-muted-foreground">
                Only visible options are rendered. Search covers all 5000 labels; every 25th option
                is unavailable.
            </p>
            @if (virtualOptions(); as options) {
                <label uiLabel>
                    <ui-checkbox [(checked)]="virtualSearch" />
                    Search the virtual list
                </label>
                <ui-select
                    virtualScroll
                    [items]="options"
                    [searchable]="virtualSearch()"
                    [(value)]="virtualValue"
                >
                    <ui-select-trigger aria-label="Virtual selection from 5000 options">
                        <ui-select-value placeholder="Choose an option" />
                    </ui-select-trigger>
                    <ui-select-content />
                </ui-select>
                <p class="text-sm text-muted-foreground">Selected: {{ virtualValue() }}</p>
            } @else {
                <button uiButton type="button" variant="outline" (click)="loadVirtualOptions()">
                    Load 5000 options
                </button>
            }
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Sizes</h3>
            @for (size of sizes; track size) {
                <ui-select defaultValue="comfortable">
                    <ui-select-trigger [size]="size" [aria-label]="'Select size: ' + size">
                        <ui-select-value />
                    </ui-select-trigger>
                    <ui-select-content [alignItemWithTrigger]="false">
                        <ui-select-item value="comfortable">{{ size }} — input size</ui-select-item>
                    </ui-select-content>
                </ui-select>
            }
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Invalid, disabled and read-only states</h3>
            <ui-select invalid required>
                <ui-select-trigger
                    aria-label="Required selection"
                    aria-describedby="select-required-hint"
                >
                    <ui-select-value />
                </ui-select-trigger>
                <ui-select-content>
                    <ui-select-item value="ready">Done</ui-select-item>
                </ui-select-content>
            </ui-select>
            <p id="select-required-hint" class="text-sm text-destructive">
                Select a value to continue.
            </p>
            <ui-select disabled defaultValue="disabled">
                <ui-select-trigger aria-label="Disabled selection">
                    <ui-select-value />
                </ui-select-trigger>
                <ui-select-content>
                    <ui-select-item value="disabled">Disabled</ui-select-item>
                </ui-select-content>
            </ui-select>
            <ui-select readonly defaultValue="readonly">
                <ui-select-trigger aria-label="Read-only selection">
                    <ui-select-value />
                </ui-select-trigger>
                <ui-select-content>
                    <ui-select-item value="readonly">Read only</ui-select-item>
                </ui-select-content>
            </ui-select>
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Multiple values and search</h3>
            <ui-select
                multiple
                searchable
                [(value)]="selectedFruits"
                searchPlaceholder="Search fruits"
            >
                <ui-select-trigger aria-label="Multiple fruits">
                    <ui-select-value />
                </ui-select-trigger>
                <ui-select-content [searchSize]="'sm'">
                    <ui-select-group>
                        @for (fruit of fruits; track fruit.value) {
                            <ui-select-item [value]="fruit.value">
                                {{ fruit.label }}
                            </ui-select-item>
                        }
                    </ui-select-group>
                </ui-select-content>
            </ui-select>
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Angular Forms</h3>
            <label uiLabel for="select-reactive">Currency with FormControl</label>
            <ui-select [formControl]="currency">
                <ui-select-trigger id="select-reactive">
                    <ui-select-value />
                </ui-select-trigger>
                <ui-select-content [alignItemWithTrigger]="false">
                    <ui-select-item value="USD">US dollar</ui-select-item>
                    <ui-select-item value="EUR">Euro</ui-select-item>
                </ui-select-content>
            </ui-select>
            <label uiLabel for="select-signal">Currency with Signal Forms</label>
            <ui-select [formField]="profileForm.currency">
                <ui-select-trigger id="select-signal">
                    <ui-select-value />
                </ui-select-trigger>
                <ui-select-content [alignItemWithTrigger]="false">
                    <ui-select-item value="USD">US dollar</ui-select-item>
                    <ui-select-item value="EUR">Euro</ui-select-item>
                </ui-select-content>
            </ui-select>
            <p class="text-sm text-muted-foreground">Selected: {{ profile().currency }}</p>
            <button
                uiButton
                variant="outline"
                (click)="currency.reset(); profileForm().reset({ currency: 'USD' })"
            >
                Reset values
            </button>
        </section>
        <section class="min-w-0 space-y-3" dir="rtl">
            <h3 class="text-sm font-medium">اتجاه النص</h3>
            <ui-select defaultValue="ar">
                <ui-select-trigger aria-label="اللغة">
                    <ui-select-value />
                </ui-select-trigger>
                <ui-select-content>
                    <ui-select-group>
                        <ui-select-label>اللغات</ui-select-label>
                        <ui-select-item value="ar">العربية</ui-select-item>
                        <ui-select-item value="en">الإنجليزية</ui-select-item>
                    </ui-select-group>
                </ui-select-content>
            </ui-select>
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Native form and reset</h3>
            <form class="space-y-3" (submit)="$event.preventDefault()">
                <ui-select name="plan" defaultValue="standard">
                    <ui-select-trigger aria-label="Plan">
                        <ui-select-value />
                    </ui-select-trigger>
                    <ui-select-content [alignItemWithTrigger]="false">
                        <ui-select-item value="standard">Standard</ui-select-item>
                        <ui-select-item value="pro">Professional</ui-select-item>
                    </ui-select-content>
                </ui-select>
                <button uiButton type="reset" variant="outline">Reset plan</button>
            </form>
        </section>
    </div>
    <button
        uiButton
        variant="outline"
        class="mt-6"
        [attr.aria-pressed]="dark()"
        (click)="dark.set(!dark())"
    >
        Dark Select theme
    </button>
</div>
```

# Combobox

Filter options as you type and select one or more values.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add combobox` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add combobox` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add combobox` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add combobox` | `bun install` |

Import from `@ui/components/combobox`.

## Anatomy

- `ui-combobox` → [`UiComboboxComponent`](../../packages/ui/components/combobox/combobox.component.ts)
- `ui-combobox-input` → [`UiComboboxInputComponent`](../../packages/ui/components/combobox/combobox-input.component.ts)
- `ui-combobox-content` → [`UiComboboxContentComponent`](../../packages/ui/components/combobox/combobox-content.component.ts)
- `ui-combobox-label` → [`UiComboboxLabelComponent`](../../packages/ui/components/combobox/combobox-label.component.ts)
- `ui-combobox-group` → [`UiComboboxGroupComponent`](../../packages/ui/components/combobox/combobox-group.component.ts)
- `ui-combobox-item` → [`UiComboboxItemComponent`](../../packages/ui/components/combobox/combobox-item.component.ts)
- `ui-combobox-list` → [`UiComboboxListComponent`](../../packages/ui/components/combobox/combobox-list.component.ts)
- `ui-combobox-empty` → [`UiComboboxEmptyComponent`](../../packages/ui/components/combobox/combobox-empty.component.ts)
- `ui-combobox-separator` → [`UiComboboxSeparatorComponent`](../../packages/ui/components/combobox/combobox-separator.component.ts)
- `ui-combobox-chips` → [`UiComboboxChipsComponent`](../../packages/ui/components/combobox/combobox-chips.component.ts)
- `ui-combobox-value` → [`UiComboboxValueComponent`](../../packages/ui/components/combobox/combobox-value.component.ts)
- `ui-combobox-chip` → [`UiComboboxChipComponent`](../../packages/ui/components/combobox/combobox-chip.component.ts)
- `ui-combobox-chips-input` → [`UiComboboxChipsInputComponent`](../../packages/ui/components/combobox/combobox-chips-input.component.ts)
- `ui-combobox-trigger` → [`UiComboboxTriggerComponent`](../../packages/ui/components/combobox/combobox-trigger.component.ts)
- `ui-combobox-clear` → [`UiComboboxClearComponent`](../../packages/ui/components/combobox/combobox-clear.component.ts)

## API

### UiComboboxComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| density | input | import("@angular/core").InputSignal&lt;UiListDensity&gt; | Sets row height, outer padding, and option spacing. `compact` preserves the original density and `comfortable` offers larger touch targets. |
| value | model | import("@angular/core").ModelSignal&lt;UiComboboxValue&gt; | Holds a string or null in single mode and an array in multiple mode. A form reset can clear either selection with null. |
| defaultValue | input | import("@angular/core").InputSignal&lt;UiComboboxValue&gt; |  |
| items | input | import("@angular/core").InputSignal&lt;readonly UiComboboxOption[]&gt; |  |
| virtualScroll | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Builds rows from `items` and mounts only the visible window. With virtualization off, `items` still supplies labels for projected options. |
| multiple | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| open | model | import("@angular/core").ModelSignal&lt;boolean \| null&gt; |  |
| defaultOpen | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| inputValue | model | import("@angular/core").ModelSignal&lt;string&gt; |  |
| touched | model | import("@angular/core").ModelSignal&lt;boolean&gt; | An input to receive the touched status for the field. If implemented, the `Field` directive will automatically bind the touched status from the bound field to this input. |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| name | input | import("@angular/core").InputSignal&lt;string&gt; | An input to receive the name for the field. If implemented, the `Field` directive will automatically bind the name from the bound field to this input. |
| placeholder | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| searchPlaceholder | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the disabled status for the field. If implemented, the `Field` directive will automatically bind the disabled status from the bound field to this input. |
| readonly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the readonly status for the field. If implemented, the `Field` directive will automatically bind the readonly status from the bound field to this input. |
| required | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the required status for the field. If implemented, the `Field` directive will automatically bind the required status from the bound field to this input. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the invalid status for the field. If implemented, the `Field` directive will automatically bind the invalid status from the bound field to this input. |
| aria-describedby | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| nullable | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| clearable | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| autoHighlight | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| loopFocus | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| filter | input | import("@angular/core").InputSignal&lt;boolean \| ((label: string, query: string) =&gt; boolean)&gt; | Disable built-in filtering for server results. A custom filter receives the searchable label and the original query. |
| canSelect | input | import("@angular/core").InputSignal&lt;((value: string, query: string) =&gt; boolean) \| undefined&gt; | Checks the value and current query just before selection. A loader can reject a stale row from the previous page before the template updates. |

### UiComboboxInputComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Forward accessible labels to the native input. The shared Input size scale covers both buttons and their icons. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| aria-labelledby | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| aria-describedby | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| placeholder | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| size | input | import("@angular/core").InputSignal&lt;UiInputSize&gt; | Sets the control size. Defaults to the nearest configured input size or `default`. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| showTrigger | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| showClear | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| clearable | input | import("@angular/core").InputSignal&lt;boolean \| null&gt; |  |

### UiComboboxContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| presentation | input | import("@angular/core").InputSignal&lt;UiPanelPresentation \| undefined&gt; | Overrides the adaptive profile for this panel. Omit to use the nearest family policy. |
| panelLabel | input | import("@angular/core").InputSignal&lt;string \| undefined&gt; | Accessible name for a modal presentation. Defaults to the trigger label. |
| side | input | import("@angular/core").InputSignal&lt;UiComboboxSide&gt; | Uses the same positioning options as other overlays. A 6 px gap separates the list from the field. |
| align | input | import("@angular/core").InputSignal&lt;UiComboboxAlign&gt; |  |
| sideOffset | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| alignOffset | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| collisionPadding | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiComboboxLabelComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiComboboxGroupComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Explicit group ID. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiComboboxItemComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | input | import("@angular/core").InputSignal&lt;string&gt; | Value represented by this option. |
| label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Explicit search label. Defaults to the option's `textContent`. |
| keywords | input | import("@angular/core").InputSignal&lt;readonly string[]&gt; | Extra search keywords hidden from the visible row. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Excludes the option from selection and keyboard navigation. |
| variant | input | import("@angular/core").InputSignal&lt;UiComboboxItemVariant&gt; | Standard styling or an accent for destructive actions. |
| inset | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Extra inset to align rows with icons. |
| optionId | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Stable virtual row identity. Projected items use their component's local ID. |
| optionPosition | input | import("@angular/core").InputSignal&lt;number \| null&gt; | One-based row position in the full filtered result set. |
| optionSetSize | input | import("@angular/core").InputSignal&lt;number \| null&gt; | Total row count, including rows temporarily outside the DOM. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiComboboxListComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| maxHeight | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Maximum list height. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiComboboxEmptyComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| text | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiComboboxSeparatorComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiComboboxChipsComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| size | input | import("@angular/core").InputSignal&lt;UiInputSize&gt; | Classes provided by the caller. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiComboboxValueComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiComboboxChipComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | input | import("@angular/core").InputSignal&lt;string&gt; | Value to remove from the model on activation. |
| showRemove | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Controls button visibility independently so read-only selections retain their labels. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiComboboxChipsInputComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| placeholder | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Placeholder for an empty field. Inherits from the root when omitted. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiComboboxTriggerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| size | input | import("@angular/core").InputSignal&lt;UiInputSize&gt; | Sets the control size. Defaults to the nearest configured input size or `default`. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |

### UiComboboxClearComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| aria-label | input | import("@angular/core").InputSignal&lt;string&gt; |  |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowUp`, `Backspace`, `End`, `Enter`, `Escape`, `Home`, `Tab`.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/combobox-examples.component.ts) for imports, state, and event handlers.

```html
<div [class.dark]="dark()" class="min-w-0 rounded-lg bg-background p-2 text-foreground">
    <div class="grid min-w-0 gap-8 md:grid-cols-2 xl:grid-cols-3">
        @for (density of densities; track density.value) {
            <section class="min-w-0 space-y-3">
                <h3 class="text-sm font-medium">{{ density.label }}</h3>
                <ui-combobox [density]="density.value" [items]="frameworks">
                    <ui-combobox-input [aria-label]="'Combobox density: ' + density.label" />
                    <ui-combobox-content>
                        <ui-combobox-list>
                            <ui-combobox-empty />
                            @for (item of frameworks; track item.value) {
                                <ui-combobox-item
                                    [value]="item.value"
                                    [label]="item.label"
                                    [disabled]="item.disabled"
                                >
                                    {{ item.label }}
                                </ui-combobox-item>
                            }
                        </ui-combobox-list>
                    </ui-combobox-content>
                </ui-combobox>
                <p class="text-sm text-muted-foreground">{{ density.description }}</p>
            </section>
        }
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Search and clearing</h3>
            <ui-combobox [items]="frameworks" defaultValue="angular" autoHighlight>
                <ui-combobox-input showClear aria-label="Framework" />
                <ui-combobox-content>
                    <ui-combobox-list>
                        <ui-combobox-empty>No results found</ui-combobox-empty>
                        @for (item of frameworks; track item.value) {
                            <ui-combobox-item
                                [value]="item.value"
                                [label]="item.label"
                                [disabled]="item.disabled"
                            >
                                {{ item.label }}
                            </ui-combobox-item>
                        }
                    </ui-combobox-list>
                </ui-combobox-content>
            </ui-combobox>
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Multiple selection</h3>
            <ui-combobox
                #multipleBox="uiCombobox"
                multiple
                [items]="frameworks"
                [(value)]="multiple"
            >
                <ui-combobox-chips>
                    @for (value of multipleBox.getSelectedValues(); track value) {
                        <ui-combobox-chip [value]="value">
                            {{ label(value) }}
                        </ui-combobox-chip>
                    }
                    <ui-combobox-chips-input aria-label="Add framework" placeholder="Add…" />
                </ui-combobox-chips>
                <ui-combobox-content>
                    <ui-combobox-list>
                        <ui-combobox-empty>No results found</ui-combobox-empty>
                        @for (item of frameworks; track item.value) {
                            <ui-combobox-item
                                [value]="item.value"
                                [label]="item.label"
                                [disabled]="item.disabled"
                            >
                                {{ item.label }}
                            </ui-combobox-item>
                        }
                    </ui-combobox-list>
                </ui-combobox-content>
            </ui-combobox>
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Search within a panel</h3>
            <ui-combobox [items]="frameworks" placeholder="Choose a technology">
                <ui-combobox-trigger aria-label="Technology" />
                <ui-combobox-content>
                    <ui-combobox-input
                        [showTrigger]="false"
                        placeholder="Search technologies"
                        aria-label="Search technologies"
                    />
                    <ui-combobox-list>
                        <ui-combobox-empty>No matches</ui-combobox-empty>
                        @for (item of frameworks; track item.value) {
                            <ui-combobox-item
                                [value]="item.value"
                                [label]="item.label"
                                [disabled]="item.disabled"
                            >
                                {{ item.label }}
                            </ui-combobox-item>
                        }
                    </ui-combobox-list>
                </ui-combobox-content>
            </ui-combobox>
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Groups and addons</h3>
            <ui-combobox placeholder="City">
                <ui-combobox-input aria-label="City">
                    <ui-input-group-addon align="inline-start">
                        <ui-icon [icon]="globe" />
                    </ui-input-group-addon>
                </ui-combobox-input>
                <ui-combobox-content>
                    <ui-combobox-list>
                        <ui-combobox-empty>City not found</ui-combobox-empty>
                        <ui-combobox-group>
                            <ui-combobox-label>Russia</ui-combobox-label>
                            <ui-combobox-item value="moscow">Moscow</ui-combobox-item>
                            <ui-combobox-item value="kazan">Kazan</ui-combobox-item>
                        </ui-combobox-group>
                        <ui-combobox-separator />
                        <ui-combobox-group>
                            <ui-combobox-label>UAE</ui-combobox-label>
                            <ui-combobox-item value="dubai">Dubai</ui-combobox-item>
                            <ui-combobox-item value="abu-dhabi">Abu Dhabi</ui-combobox-item>
                        </ui-combobox-group>
                    </ui-combobox-list>
                </ui-combobox-content>
            </ui-combobox>
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Custom content</h3>
            <ui-combobox [items]="people" placeholder="Member">
                <ui-combobox-input aria-label="Project member" />
                <ui-combobox-content>
                    <ui-combobox-list>
                        @for (person of people; track person.value) {
                            <ui-combobox-item
                                [value]="person.value"
                                [label]="person.label"
                                [keywords]="[person.email]"
                            >
                                <span class="flex items-center gap-2">
                                    <span
                                        class="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs"
                                    >
                                        {{ person.initials }}
                                    </span>
                                    <span class="flex min-w-0 flex-col">
                                        <span>{{ person.label }}</span>
                                        <span class="text-xs text-muted-foreground">
                                            {{ person.email }}
                                        </span>
                                    </span>
                                </span>
                            </ui-combobox-item>
                        }
                    </ui-combobox-list>
                </ui-combobox-content>
            </ui-combobox>
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Signal Forms</h3>
            <ui-combobox [items]="frameworks" [formField]="signalForm.framework">
                <ui-combobox-input aria-label="Technology in a signal form" showClear />
                <ui-combobox-content>
                    <ui-combobox-list>
                        @for (item of frameworks; track item.value) {
                            <ui-combobox-item
                                [value]="item.value"
                                [label]="item.label"
                                [disabled]="item.disabled"
                            >
                                {{ item.label }}
                            </ui-combobox-item>
                        }
                    </ui-combobox-list>
                </ui-combobox-content>
            </ui-combobox>
            <p class="text-xs text-muted-foreground">
                {{ signalForm.framework().valid() ? 'Value selected' : 'Required selection' }}
            </p>
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Reactive Forms</h3>
            <ui-combobox [items]="frameworks" [formControl]="control">
                <ui-combobox-input aria-label="Technology in a reactive form" />
                <ui-combobox-content>
                    <ui-combobox-list>
                        @for (item of frameworks; track item.value) {
                            <ui-combobox-item
                                [value]="item.value"
                                [label]="item.label"
                                [disabled]="item.disabled"
                            >
                                {{ item.label }}
                            </ui-combobox-item>
                        }
                    </ui-combobox-list>
                </ui-combobox-content>
            </ui-combobox>
            <button uiButton type="button" variant="outline" size="sm" (click)="control.reset()">
                Reset selection
            </button>
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Disabled input and error</h3>
            <ui-combobox disabled>
                <ui-combobox-input placeholder="Disabled" aria-label="Disabled search" />
            </ui-combobox>
            <ui-combobox invalid>
                <ui-combobox-input aria-label="Search with an error" />
            </ui-combobox>
        </section>
        <section class="min-w-0 space-y-3" dir="rtl">
            <h3 class="text-sm font-medium">اختيار المدينة</h3>
            <ui-combobox placeholder="اختر مدينة">
                <ui-combobox-input aria-label="المدينة" showClear />
                <ui-combobox-content>
                    <ui-combobox-list>
                        <ui-combobox-item value="dubai">دبي</ui-combobox-item>
                        <ui-combobox-item value="abu-dhabi">أبو ظبي</ui-combobox-item>
                    </ui-combobox-list>
                </ui-combobox-content>
            </ui-combobox>
        </section>
        <section class="min-w-0 space-y-3">
            <h3 class="text-sm font-medium">Virtual list</h3>
            <p class="text-sm text-muted-foreground">
                Use Arrow Up to wrap to the last location or search for alias-4012.
            </p>
            @if (showLocations()) {
                <ui-combobox virtualScroll autoHighlight [items]="locations()">
                    <ui-combobox-input aria-label="Virtual combobox search" />
                    <ui-combobox-content>
                        <ui-combobox-list>
                            <ui-combobox-empty>No locations found</ui-combobox-empty>
                        </ui-combobox-list>
                    </ui-combobox-content>
                </ui-combobox>
            } @else {
                <button uiButton type="button" variant="outline" (click)="showLocations.set(true)">
                    Try 5000 combobox options
                </button>
            }
        </section>
    </div>
    <button uiButton type="button" variant="outline" class="mt-6" (click)="dark.update(toggle)">
        Toggle list theme
    </button>
    <p class="mt-4 text-sm">
        <a routerLink="/docs/ui-sdk" fragment="sdk-remote-options" class="underline">
            Try a Combobox with HTTP search and pagination
        </a>
    </p>
</div>
```

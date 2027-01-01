# Combobox

A searchable selection control based on [shadcn/ui Base Nova](https://ui.shadcn.com/docs/components/base/combobox). It combines Input Group, the shared overlay controller, signals, and native elements. See [combobox.tsx](https://github.com/shadcn-ui/ui/blob/3ba91b1cc83e1bbe4ab35a422ff2a694849c5048/apps/v4/registry/bases/base/ui/combobox.tsx) for the reference styles.

```html
<ui-combobox [(value)]="technology" [items]="technologies" density="default" autoHighlight>
    <ui-combobox-input aria-label="Technology" showClear />
    <ui-combobox-content>
        <ui-combobox-list>
            <ui-combobox-empty>No results found</ui-combobox-empty>
            @for (item of technologies; track item.value) {
                <ui-combobox-item [value]="item.value" [label]="item.label">
                    {{ item.label }}
                </ui-combobox-item>
            }
        </ui-combobox-list>
    </ui-combobox-content>
</ui-combobox>
```

## Size and density

The input supports `size="xs | sm | default | md | lg | xl"`, corresponding to 28, 32, 40, 40, 48, and 56 px. `ui-combobox-chips` and the standalone Trigger also accept size. The root’s `density` sets list spacing independently.

| density | Row height | Panel padding | Row gap |
| --- | --- | --- | --- |
| compact | 28 px | 4 px | 0 px |
| default | 36 px | 6 px | 2 px |
| comfortable | 44 px | 8 px | 4 px |

`compact` matches the original shadcn spacing. `default` allows more room in iEX UI while keeping icon size fixed. Empty results use a dedicated block with 16/24 px padding. The arrow rotates on opening and respects reduced motion. The panel matches the full input or chip container width within viewport bounds. Maximum list height is 252, 320, or 384 px depending on density. Override it with `maxHeight` on List.

## Data and forms

The value is `string | string[] | null`. Enable `multiple` for an array. Represent domain objects with stable string IDs. Supply `[items]` as strings or `{ value, label, disabled?, keywords? }` objects to make labels available before opening, including during SSR. Each Item requires `value`. Use `label` and `keywords` for filtering and `disabled` to block selection. For server search, combine `[filter]="false"` with `(inputValueChange)`. Custom filters receive `(label, query)`.

Supported bindings include `defaultValue`, `[(open)]`, `defaultOpen`, `[(inputValue)]`, CVA, Reactive Forms, `ngModel`, Signal Forms, `uiFormControl`, `name`, `required`, `readonly`, `disabled`, and `invalid`. `name` submits IDs in native FormData. When validation fails, `required` focuses the visible field. Native reset restores the initial standalone value. Angular Forms handles its own reset.

With `[formField]`, Signal Forms supplies the native name from the field path. Angular disallows `name`, `[name]`, and `[attr.name]` alongside that directive. Native and CVA bindings preserve explicit names, including an empty string.

Input defaults to `showTrigger=true` and `showClear=false`. When enabled, the clear control replaces the arrow after selection. `nullable` lets users clear a single selection by choosing it again. Use `ui-combobox-clear` for a separate clear button.

## Composition patterns

- For multiple values, combine `ui-combobox-chips`, `ui-combobox-chip [value]`, and `ui-combobox-chips-input`. Chip accepts `showRemove`.
- For a separate button, place `ui-combobox-trigger` before Content and `ui-combobox-input` inside it. The button anchors the panel. Focus enters search and returns to the button on selection or Escape.
- Organize groups with `ui-combobox-group`, `ui-combobox-label`, and `ui-combobox-separator`.
- Customize options and Input Group add-ons with avatars, supporting text, and Lucide icons.
- Projected options wrap names, addresses and other long labels. Give a text column next to an avatar `min-w-0` so that it can shrink. Use short labels for fixed-height virtual rows.
- Render collections with Angular `@for`. No React Collection component is required.

## Interaction

Arrow Up and Arrow Down move the highlight past disabled options. Focus stays in the input, which references the highlighted option through `aria-activedescendant`. Enter selects, Escape closes, and Tab follows native navigation. Home and End move the caret. Backspace in an empty multiselect input removes the last chip. IME input and system shortcuts pass through. Configure highlighting with `autoHighlight` and `loopFocus`.

Confirming the current single value closes the menu without a duplicate `valueChange`, CVA change, or dirty form state. With `nullable=true` it still clears the selection. Clearing an empty multiple selection emits nothing. The standard list reuses a snapshot of DOM order until its data or element tree changes. Reordered `@for` nodes with stable keys are reflected synchronously. Custom registrations outside the list fall back to DOM order comparisons.

The 100 ms exit keeps the filtered layout in place and makes the panel inert. Reopening cancels removal. Destruction releases subscriptions, observers, and portal references. The overlay inherits RTL direction and the local theme.

See the examples at `/forms#combobox-examples`.

## Virtual scrolling

Pass an immutable array of strings or objects with unique `value` entries and enable `virtualScroll`. The list creates its own options. You can leave an empty-results message inside `ui-combobox-list`. For custom markup or variable-height rows, use regular content projection.

```html
<ui-combobox [items]="cities" virtualScroll autoHighlight [(value)]="cityId">
    <ui-combobox-input aria-label="City" />
    <ui-combobox-content>
        <ui-combobox-list>
            <ui-combobox-empty>No matching city</ui-combobox-empty>
        </ui-combobox-list>
    </ui-combobox-content>
</ui-combobox>
```

`group` prefixes the visible label and participates in search alongside `label`, `value`, and `keywords`. Screen readers receive positions and counts for the entire filtered list. Highlighting tracks the data, while `aria-activedescendant` references only mounted rows. The form stores the original value without the group prefix.

Supply a new array when a server page changes. Use `[filter]="false"` for prefiltered results. Reject stale selections through `canSelect` while waiting for a response. Duplicate `value` entries in a virtual list are invalid.

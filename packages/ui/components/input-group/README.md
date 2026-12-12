# Input Group

Input Group brings [shadcn/ui Base Nova](https://ui.shadcn.com/docs/components/base/input-group) composition, sizing, and states to native fields in Angular. Import all parts from `@ui/components/input-group`.

```html
<label uiLabel for="search">Search</label>
<ui-input-group>
    <input uiInputGroupInput id="search" placeholder="Enter a search term…" />
    <ui-input-group-addon>
        <ui-icon [icon]="searchIcon" />
    </ui-input-group-addon>
    <ui-input-group-addon align="inline-end">
        <button uiInputGroupButton variant="secondary" (click)="search()">Search</button>
    </ui-input-group-addon>
</ui-input-group>
```

Place the field **first in the DOM**, followed by its add-ons. `align` changes the visual order while preserving the natural tab order from the field to its actions. A `placeholder` alone cannot provide a reliable accessible name. Use a native `label` with `for`, `aria-label`, or `aria-labelledby`.

## Parts

| Part | Selectors | Purpose |
| --- | --- | --- |
| `UiInputGroupComponent` | `ui-input-group`, `[uiInputGroup]` | Shared border, `role="group"`, focus, error, and disabled states |
| `UiInputGroupAddonComponent` | `ui-input-group-addon`, `[uiInputGroupAddon]` | Icons, labels, and actions in four positions |
| `UiInputGroupButtonDirective` | `button[uiInputGroupButton]`, `a[uiInputGroupButton]` | Compact native action |
| `UiInputGroupInputDirective` | `input[uiInputGroupInput]` | Native single-line input |
| `UiInputGroupTextareaDirective` | `textarea[uiInputGroupTextarea]` | Native multiline input |
| `UiInputGroupTextComponent` | `ui-input-group-text`, `[uiInputGroupText]` | Currency, domain, counter, or explanatory text |

All six parts accept `class`. `cn` applies custom utilities last. Set native attributes, events, and Angular Forms directives directly on the element. Attribute selectors add no inner DOM wrapper. Angular allows only one component per element.

## Add-on placement

| `align` | Placement |
| --- | --- |
| `inline-start` | Start of the line (default) |
| `inline-end` | End of the line |
| `block-start` | Separate row above the field |
| `block-end` | Separate row below the field |

Inline add-ons typically accompany an `input` and block add-ons accompany a `textarea`. Single-line inputs also support block add-ons. A block add-on stacks the group vertically and lets its height adjust to the content. Applying `border-b` to a top add-on or `border-t` to a bottom add-on adds matching inner padding. For a long action bar, set `class="flex-wrap"` on the add-on.

Clicking an empty part of an add-on focuses an available field in the nearest group. Buttons, links, labels, custom elements with `tabindex`, and editable regions keep their native actions. Call `preventDefault()` in the add-on handler to cancel the focus transfer. Nested groups manage focus independently.

## Action buttons

| Input | Values | Default |
| --- | --- | --- |
| `variant` | `default`, `destructive`, `outline`, `secondary`, `ghost`, `link` | `ghost` |
| `size` | `default`, `icon`, `xs`, `sm`, `icon-xs`, `icon-sm` | `default` |
| `type` | `button`, `submit`, `reset` | `button` |
| `disabled` | Boolean or attribute | `false` |
| `tabIndex` | number, null | Native order or static `tabindex` |

Set `size` on the group. Heights are 28 px for xs, 32 px for sm, 40 px for default/md, 48 px for lg, and 56 px for xl. The standard size uses `--input-container-height` with a 40 px fallback. Explicit compact and large sizes keep their own scale. The field, add-on text, icons, and actions share the Input scale. On mobile, field text stays at 16 px for every size.

The `default` and `icon` buttons scale with the group to 20/24/28/32/36 px. Their respective insets from the outer border are 4/4/6/8/10 px. Font Awesome glyphs measure 10/10/12/14/16 px. Explicit xs/sm buttons stay at 24/32 px. The group grows if necessary to leave at least 4 px between the button and border. These styles also work inside menu or tooltip wrappers without negative margins.

```html
<ui-input-group size="lg">
    <input uiInputGroupInput aria-label="Search" />
    <ui-input-group-addon><ui-icon [icon]="searchIcon" /></ui-input-group-addon>
    <ui-input-group-addon align="inline-end">
        <button uiInputGroupButton size="icon" aria-label="Clear"><ui-icon [icon]="clearIcon" /></button>
    </ui-input-group-addon>
</ui-input-group>
```

Only an explicit `type="submit"` submits the form. A link keeps its `href` and link role. `disabled` removes the action from the tab order and blocks click and auxclick before custom handlers run. Enabling the action again restores the original tabindex. `data-slot="input-group-button"` remains available for compatibility. The internal `data-input-group-button` attribute keeps add-on styles intact when the button also acts as a menu trigger.

## Fields and Angular Forms

The directives style native fields without creating a `ControlValueAccessor`. They support `formControl`, `formControlName`, `ngModel`, number inputs, `readonly`, `disabled`, `required`, `maxlength`, autocomplete, and native events. Set `aria-invalid="true"` on the control to show error styling. Associate the message with the field using `aria-describedby`.

```html
<ui-input-group>
    <input uiInputGroupInput [formControl]="email"
        [attr.aria-invalid]="email.invalid && email.touched ? 'true' : null"
        aria-label="Email" />
    <ui-input-group-addon align="inline-end">
        <button uiInputGroupButton type="submit" variant="secondary">Check</button>
    </ui-input-group-addon>
</ui-input-group>
```

The container responds to the control's `:focus` after a click, touch, or Tab. Input and textarea directives add an independent `data-input-group-control` attribute so focus and disabled styles survive when `uiFormControl` overrides `data-slot`. Button focus shows only the button’s own ring. A disabled control dims the shared border. A disabled `fieldset` follows native browser behavior. Disable sibling actions individually or through a fieldset.

Clicking an empty part of an add-on focuses the nearest group's first eligible control. The search skips elements with `display:none` on themselves or an ancestor, `visibility:hidden/collapse`, `hidden`, `inert`, and disabled fields. A descendant with `visibility:visible` can still receive native focus inside a `visibility:hidden` ancestor.

To keep a composite field's appearance steady on focus, set `[focusRing]="false"` on `ui-input-group` or the element with `uiInputGroup`. This disables the focus ring and border color change. Error styling, native input, and keyboard navigation stay active. `focusRing` defaults to `true`.

## Textareas and custom controls

```html
<ui-input-group>
    <textarea uiInputGroupTextarea [formControl]="message" maxlength="280"
        placeholder="Leave a comment…" aria-label="Comment"></textarea>
    <ui-input-group-addon align="block-start" class="border-b">
        <ui-input-group-text>New message</ui-input-group-text>
    </ui-input-group-addon>
    <ui-input-group-addon align="block-end" class="flex-wrap">
        <ui-input-group-text>{{ message.value.length }}/280</ui-input-group-text>
        <button uiInputGroupButton variant="default" size="sm" class="ms-auto">Send</button>
    </ui-input-group-addon>
</ui-input-group>
```

A textarea has a minimum height of 64 px. `field-sizing: content` lets it grow with its content where supported. Other browsers use the native `rows` height. Limit growth with `max-h-*` to keep scrolling inside the textarea. For autosizing, you can also use `cdkTextareaAutosize` as in the custom control example.

For a custom editor, place `data-input-group-control` on the actual focusable element. The legacy `data-slot="input-group-control"` is still supported. The editor controls its dimensions, value, and accessibility. The group supplies the shared border. A block add-on stacks the parts vertically. Use a single value accessor per field.

## Sizing, icons, and responsive behavior

A standard group inherits `--input-container-height` for height (40 px by default), `--input-border-radius` / `--field-container-radius` for the radius, and `--input` for the border. Padding, text, and Lucide icons scale with the shared Input tokens. On narrow screens, the field keeps 16 px text to prevent mobile Safari from zooming on focus. Override the default icon size with an explicit SVG `size-*` class.

`--input` sets the border. `--input-background` fills the entire group in both themes, including the add-ons. Nested input and textarea elements remain transparent. The disabled state applies `opacity` once, preserving the custom background color. Override `bg-*` on the group for a distinct surface.

Logical spacing mirrors under `dir="rtl"`, including a field with its own `dir="ltr"` inside an RTL group. Colors use iEX UI semantic theme tokens. `prefers-reduced-motion` disables transitions for the group and its buttons. Use `truncate` or adjust the layout for long add-on text. Text length does not affect icon size.

Input Group works with Button Group, menus, tooltips, Kbd, Spinner, and native labels. Put the menu or tooltip trigger on the inner button itself. If dark mode applies locally, set the portal theme on the menu content.

## Migration notes

- Component and directive names stay the same. The root, add-on, and text parts now also support attribute selectors.
- `block-start` adds a fourth placement to the previous three.
- `input-group-input` and `input-group-textarea` now share `data-slot="input-group-control"`. Update your custom attribute selectors.
- The inner button now defaults to `ghost`/`default`. `default` and `icon` inherit the group size. Four compact sizes remain available for explicit selection.
- Place buttons and descriptions inside Addon. The group now leaves `gap`, `px`, and line wrapping to your layout.
- Existing integrations can keep the local `--ui-input-group-height`, `--ui-input-group-padding-y`, and `--ui-input-group-input-height` variables. Block add-ons and textareas adjust their height to fit the content.
- `UiInputGroupOverlayLabelDirective` remains available for compatibility. It requires extra height and field padding. For new templates, use a native label or a block-start caption.

## Sources and verification

The implementation follows the [documentation](https://ui.shadcn.com/docs/components/base/input-group), [Base source](https://github.com/shadcn-ui/ui/blob/3ba91b1cc83e1bbe4ab35a422ff2a694849c5048/apps/v4/registry/bases/base/ui/input-group.tsx), Nova styles, and examples covering all four placements, icons, text, buttons, keys, menus, loading, textareas, custom controls, and RTL. Source revision `3ba91b1cc83e1bbe4ab35a422ff2a694849c5048`. See [LICENSE.upstream.md](./LICENSE.upstream.md) for the MIT license.

Native fields and Angular Forms take the place of the React adapters. Links, labels, and nested groups retain independent focus behavior. Focus changes only on user interaction. The group uses no resize observers, DOM polling, or timers. Try the examples at `/forms#input-group-examples`.

Sizing checks cover standard SVGs scaling from 14 to 24 px with `size` and the 10–16 px optical scale for Font Awesome. A disabled auxiliary button leaves an enabled input at full opacity. Disabling the field dims the outer frame once, without dimming the inner text again.

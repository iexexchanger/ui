# Tabs

iEX UI tabs with shadcn/ui Base Nova styling. Options include standard and line variants, vertical layout, manual and automatic activation, disabled tabs, RTL, and persistent panel content. Import from `@ui/components/tabs`.

```html
<ui-tabs defaultValue="account" class="w-full max-w-md">
    <ui-tabs-list aria-label="Account settings">
        <button uiTabsTrigger value="account">Profile</button>
        <button uiTabsTrigger value="password">Password</button>
    </ui-tabs-list>
    <ui-tabs-content value="account">Profile settings.</ui-tabs-content>
    <ui-tabs-content value="password">Change password.</ui-tabs-content>
</ui-tabs>
```

## Parts and API

| Part | Inputs | Events |
| --- | --- | --- |
| `UiTabsComponent` / `ui-tabs`, `[uiTabs]` | `value?: string \| number \| null`, `defaultValue?`, `orientation: 'horizontal' \| 'vertical'`, `disabled=false`, `animated=false`, `class` | `valueChange`, `valueChangeDetails` |
| `UiTabsListComponent` / `ui-tabs-list`, `[uiTabsList]` | `variant: 'default' \| 'line'`, `activateOnFocus=false`, `loopFocus=true`, `fullWidth=false`, `justify: 'start' \| 'center' \| 'end' \| 'stretch'`, `class` | Native events |
| `UiTabsTriggerComponent` / `ui-tabs-trigger`, `button[uiTabsTrigger]`, `a[uiTabsTrigger]` | Required `value: string \| number`, `id`, `disabled=false`, `align?: 'start' \| 'center' \| 'end'`, `class` | Native events |
| `UiTabsContentComponent` / `ui-tabs-content`, `[uiTabsContent]` | Required `value: string \| number`, `id`, `keepMounted=false`, `tabIndex=0`, `class` | Native events |

The default orientation is horizontal. The list uses the `default` variant with `center` alignment. Every part keeps its `data-slot`, attributes, and classes on the host. The `tabsListVariants({ variant, className })` factory supplies matching styles for custom compositions.

Values must be unique within a root. Tabs compare values without normalization, so `1`, `'1'`, `'\u0410'`, and `'\u0430'` are distinct. The last two values represent uppercase and lowercase Cyrillic A. Give each trigger and its panel the same value. Nested or adjacent sets can reuse keys independently. CDK generates IDs within the application scope. To supply your own, set `id`.

## Selection and forms

Without `value`, Tabs manages its own selection. `defaultValue` applies once. If omitted, the first enabled tab becomes active after rendering. Explicit `null` means no selection. For a specific initial panel during SSR, supply `defaultValue` or `value`. This follows Base UI guidance for parts available only after mounting.

```html
<ui-tabs defaultValue="account">...</ui-tabs>
<ui-tabs [(value)]="selectedTab">...</ui-tabs>
<ui-tabs [value]="selectedTab()" (valueChange)="requestSelection($event)">...</ui-tabs>
<ui-tabs [formControl]="tabControl">...</ui-tabs>
```

With `[value]`, selection changes only when the parent accepts the new value. If the handler leaves `value` unchanged, the current panel stays active. `[(value)]` uses Angular's standard two-way binding. Choose one source of state among `value`, `defaultValue`, and FormControl. Tabs implements ControlValueAccessor for reactive and template-driven forms. `writeValue` skips the onChange callback. The form becomes touched when focus leaves the root, including after a reset.

`valueChangeDetails` fires before selection changes and includes `value`, `reason`, `event`, `isCanceled`, and `cancel()`.

- `none` covers user selection or a call to `select(value)`. You can cancel it.
- `initial` marks the first automatic selection without defaultValue, including when a previously empty list gains items.
- `disabled` indicates that the active tab in an uncontrolled root was disabled.
- `missing` indicates that the selected tab was removed or the supplied defaultValue has no matching tab.

Automatic selection picks the first enabled tab or `null` if none are enabled. Selection resumes as enabled tabs appear. Automatic changes cannot be canceled. Tabs leaves external controlled values and form values intact. Calling native `preventDefault()` on a click also cancels user selection.

## Keyboard controls and accessibility

| Key | Action |
| --- | --- |
| Tab / Shift+Tab | Enter or leave the list through its single tab stop |
| ← / → | Previous or next horizontal tab, reversed in RTL |
| ↑ / ↓ | Previous or next vertical tab |
| Home / End | First or last enabled tab |
| Enter / Space | Activate the focused tab |

By default, arrow keys move focus while leaving the active panel in place, following Base UI. `activateOnFocus` opens the panel as soon as a tab receives focus. `loopFocus=false` stops navigation at the edges. Navigation skips disabled tabs. Native triggers receive `type="button"` to avoid submitting an enclosing form.

The root tracks insertions, removals, and reordering in `@for`. ARIA relationships update as keys change. Each trigger has `role="tab"`, `aria-selected`, and `aria-controls`. The list has `role="tablist"` and `aria-orientation`. Give the list a descriptive `aria-label`. Each panel has `role="tabpanel"` and `aria-labelledby`. Inactive panels use `hidden`, `inert`, and `tabindex=-1`. If an external change hides a focused panel, focus moves to the selected trigger.

Prefer `button uiTabsTrigger`. The legacy `ui-tabs-trigger` supports Enter and Space release. Its host now receives focus directly without an inner button. Use `a uiTabsTrigger` for links and RouterLink to retain native navigation. Avoid placing uiTabsTrigger and another Angular component such as uiButton on the same element.

## Panels and state retention

```html
<ui-tabs-content value="account">
    <ng-template><app-account-editor /></ng-template>
</ui-tabs-content>
<ui-tabs-content value="settings" keepMounted>
    <ng-template><app-settings-editor /></ng-template>
</ui-tabs-content>
```

Place a direct `ng-template` child inside a panel to create its content on selection. By default, closing destroys the view and returning creates it again. With keepMounted, the view is created immediately and retained even while hidden, matching Base UI. For expensive panels, leave keepMounted off.

Angular keeps the component host in the DOM to preserve ARIA relationships while hiding the content. Ordinary `<ng-content>` nodes belong to the parent template. Conditional display still creates their components. Use `ng-template` for lazy creation and teardown.

## Styling, motion, and responsive layout

The list is 32 px tall with 3 px of padding and `rounded-lg` corners. Triggers use 14 px text, a 6 px gap, 6 px of horizontal padding, and a 3 px focus ring. The default variant highlights the selected tab with a background and subtle shadow. The line variant uses a 2 px line. In a vertical list, the line sits at the logical end of the trigger, including in RTL. An enclosing Card keeps its own density without extra panel spacing.

Standard SVGs measure 16 px. Denser Font Awesome glyphs measure 12 px. Mark icons with `aria-hidden="true"` and give icon-only buttons an `aria-label`. The styles load no icon set. Examples use Lucide. An explicit SVG `size-*` class keeps your preferred size.

Color and line transitions take 150 ms. By default, panels appear without animation, matching shadcn. Enable `animated` on the root for the previous 180 ms iEX UI animation. All built-in transitions respect `prefers-reduced-motion`. For custom motion, `data-activation-direction` reports `left/right/up/down/none`. Like the shadcn wrapper, Tabs omits Base UI's separate floating Indicator.

On narrow screens, the root and panels can shrink. Wrap a long list in a local `overflow-x-auto` region with a little padding for the focus ring to keep the page within the viewport. Use short labels. Set `fullWidth` for an evenly distributed wide list. In vertical layouts, leave enough room for the adjacent panel.

## Migration notes

- Component names, selectors, and ControlValueAccessor support are unchanged.
- New options include the line variant, native host elements, RTL, numeric values, keepMounted, activation mode, and cancelable events.
- Set `activateOnFocus` for the previous arrow-key activation behavior and `animated` for the previous animation.
- Animation is now optional, the extra panel margin is gone, and list height has decreased from 36 to 32 px.
- `value` is now an InputSignal. Write programmatically through a binding or the form's `writeValue`. Request user selection through `select`. A reactive content query replaces the internal registerTrigger/unregisterTrigger methods.
- Move CSS targeting `ui-tabs-trigger > button` or a panel's inner `div` to the corresponding host with `data-slot`.

## Source

The implementation follows [shadcn/ui Tabs](https://ui.shadcn.com/docs/components/base/tabs), the [Base source](https://github.com/shadcn-ui/ui/blob/3ba91b1cc83e1bbe4ab35a422ff2a694849c5048/apps/v4/registry/bases/base/ui/tabs.tsx), and the [Nova styles](https://github.com/shadcn-ui/ui/blob/3ba91b1cc83e1bbe4ab35a422ff2a694849c5048/apps/v4/registry/styles/style-nova.css) at revision `3ba91b1cc83e1bbe4ab35a422ff2a694849c5048`, along with the [current Base UI Tabs API](https://base-ui.com/react/components/tabs). Examples cover standard, line, vertical, disabled, icon, and RTL layouts.

The Angular API uses strictly typed string or numeric keys, signal inputs and outputs, CVA, and native composition in place of React render. See [LICENSE.upstream.md](./LICENSE.upstream.md) for the design license.

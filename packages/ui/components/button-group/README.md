# Button Group

This Angular adaptation of [shadcn/ui Base Button Group](https://ui.shadcn.com/docs/components/base/button-group) uses the `base-nova` style from commit `ec762842adec04518a70bbe258f7aa1486e53357`. See `LICENSE.upstream.md` for licensing. Dimensions, tokens, focus, and states match `@ui/components/button`.

## Parts

```ts
import {
    UiButtonGroupComponent,
    UiButtonGroupSeparatorComponent,
    UiButtonGroupTextComponent,
    buttonGroupVariants,
} from '@ui/components/button-group';
```

- `ui-button-group` or `[uiButtonGroup]` creates a container with `role="group"`. It accepts `orientation` (`horizontal` by default or `vertical`) and `class`.
- `ui-button-group-text` or `[uiButtonGroupText]` places text, an icon, or a label inside the shared border. It accepts `class`. A native `<label uiButtonGroupText for="…">` retains its association with the field.
- `ui-button-group-separator` draws a 1 px line. It defaults to `orientation="vertical"` and accepts `decorative` and `class`. Set the line direction explicitly. A vertical group usually needs a horizontal line. Decorative lines stay out of the accessibility tree. Other lines expose `role="separator"` and `aria-orientation`.

A group organizes actions without introducing selection. Use Tab and Shift+Tab between buttons. Arrow keys remain available to nested selects and menus. Give each group an `aria-label` or `aria-labelledby` and each icon-only button an accessible name.

```html
<ui-button-group aria-label="Record actions">
    <button uiButton variant="outline">Edit</button>
    <button uiButton variant="outline">Archive</button>
</ui-button-group>

<ui-button-group orientation="vertical" aria-label="Zoom">
    <button uiButton variant="outline" size="icon" aria-label="Zoom in">+</button>
    <button uiButton variant="outline" size="icon" aria-label="Zoom out">−</button>
</ui-button-group>

<ui-button-group aria-label="Clipboard">
    <button uiButton variant="secondary">Copy</button>
    <ui-button-group-separator decorative />
    <button uiButton variant="secondary">Paste</button>
</ui-button-group>
```

## Sizing and composition

Set `size` on each button. Match `xs` with `icon-xs`, `sm` with `icon-sm`, `default` with `icon`, and `lg` with `icon-lg`. Heights are 24/28/32/36 px at a 16 px root font. Group text stretches to match adjacent elements. Vertical groups fit their contents by default. Set `class="w-full"` to fill the available width.

Nested groups have an 8 px gap and manage their own borders. On phones, split long toolbars into logical groups and allow the outer group to wrap with `class="flex-wrap"`. Groups neither create scroll regions nor clip focus rings. Adjust long labels and fixed-width content to fit.

```html
<ui-button-group aria-label="Username" class="w-full">
    <label uiButtonGroupText for="name">Name</label>
    <input uiInput id="name" placeholder="Anna" />
</ui-button-group>

<ui-button-group aria-label="Subscription">
    <button uiButton variant="outline">Subscribe</button>
    <ui-dropdown-menu>
        <button uiButton uiDropdownMenuTrigger variant="outline" size="icon" aria-label="More actions">
            <ui-icon [icon]="chevron" />
        </button>
        <ui-dropdown-menu-portal>
            <ui-dropdown-menu-content align="end">
                <ui-dropdown-menu-item>Unsubscribe</ui-dropdown-menu-item>
            </ui-dropdown-menu-content>
        </ui-dropdown-menu-portal>
    </ui-dropdown-menu>
</ui-button-group>
```

Direct children with `data-slot`, nested groups, and the iEX UI wrappers for `Select`, `Dropdown Menu`, `Popover`, and `Input Group` are supported. Menu triggers have their own `data-slot`, which the styles use to target the visible button. Native helper elements without `data-slot`, elements with `[hidden]`, and portal content do not affect the group edges. For an extra HTML wrapper, place `[uiButtonGroup]` on the intended container or move the provider outside the group.

Fields keep their own size. At a 16 px root font, Input and Input Group default to 40 px. Use `size="sm"` on Input Group for a 32 px row alongside a separate default button. A single-line Input Group shares the remaining row width with adjacent actions. If there is too little space to type, an action can wrap to the next row. The outer borders return at each line break without changing tab order. Textareas and block add-ons retain flexible height. Select fits its content unless a width utility such as `w-28`, `w-full`, or `sm:w-40` takes precedence. The focused control rises above its neighbors to keep the focus ring visible.

In a horizontal group, adjacent buttons stretch to match an Input, Input Group, or Select without a spacer. This includes a direct Select Trigger whose provider sits outside the group. Select keeps its specified size or height. Vertical groups preserve individual heights.

An ancestor with `dir="rtl"` mirrors edges, shared borders, and spacing. A field’s direction does not affect the joins, so a numeric input can keep `dir="ltr"` inside an RTL group. Colors, fonts, and radius follow the iEX UI theme. Style dark portals as you would standalone Select, Menu, and Popover panels. Local CSS context does not automatically cross the DOM boundary.

## Class factory

`buttonGroupVariants({ orientation, className })` returns classes without DOM reads, measurements, timers, or observers. For a custom container, set `data-slot="button-group"`, `data-orientation`, and `role="group"`. Its layout lives in `button-group.component.scss`. If you do not otherwise use the component, include that SCSS in your global styles. The normal `[uiButtonGroup]` selector loads the styles automatically.

Try sizing, fields, nesting, Select, menus, Popover, pagination, RTL, and dark mode at `/foundations#button-group-examples`. Find the source in `apps/app/src/app/pages/button-group-examples.component.ts`.

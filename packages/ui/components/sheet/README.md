# Sheet

A modal panel that slides in from a viewport edge. Sheet shares Drawer's portal, focus management, modality, nesting, and cleanup logic.

```html
<ui-sheet>
    <button uiButton uiSheetTrigger variant="outline">Settings</button>
    <ui-sheet-content side="right">
        <ui-sheet-header>
            <ui-sheet-title>Profile settings</ui-sheet-title>
            <ui-sheet-description>Confirm to save your changes.</ui-sheet-description>
        </ui-sheet-header>
        <div class="grid gap-2 px-6">
            <label for="profile-name">Name</label>
            <input id="profile-name" uiInput value="Anna" />
        </div>
        <ui-sheet-footer>
            <button uiButton uiSheetClose>Save</button>
        </ui-sheet-footer>
    </ui-sheet-content>
</ui-sheet>
```

Import the parts from `@ui/components/sheet` and add button, field, and label styles separately. For CLI installation, the `sheet` item includes the shared Drawer dependency.

## Parts and state

- `UiSheetComponent` / `ui-sheet` owns the state. It supports `[(open)]`, `defaultOpen`, `disabled`, `modal`, and the shared Drawer root's `openChangeDetails` / `openChangeComplete` events. Defaults are `direction="right"`, `variant="default"`, and `modal=true`.
- `UiSheetTriggerDirective` / `[uiSheetTrigger]` opens the sheet. It accepts `id` and `disabled` and works with a native button or `uiButton`.
- `UiSheetCloseDirective` / `[uiSheetClose]` closes the sheet. You can cancel with `preventDefault` or through `openChangeDetails`.
- `UiSheetPortalComponent` / `ui-sheet-portal` is optional. It sets `container: HTMLElement | null` and `keepMounted` on the shared portal.
- `UiSheetHeaderComponent`, `UiSheetFooterComponent`, `UiSheetTitleComponent`, and `UiSheetDescriptionComponent` define the structure. Each accepts `class`. The title and description also accept a reactive `id` and register ARIA relationships.

Place one `ui-sheet-content` per root. Give separate or nested sheets their own roots. Angular DI isolates IDs and state. Server rendering creates no browser portal.

## Content

`UiSheetContentComponent` / `ui-sheet-content` accepts the following options.

| Option | Default | Behavior |
| --- | --- | --- |
| `side` | `null` | `top`, `right`, `bottom`, or `left`. `null` inherits the root direction, usually `right`. Physical sides stay the same in RTL. You can change sides while open. |
| `class`, `overlayClass` | `''` | Panel and backdrop classes. Panel classes override the default utilities. |
| `aria-label` | `null` | Accessible name when `ui-sheet-title` cannot supply it. |
| `showCloseButton` | `true` | Built-in accessible close button. |
| `closeOnOutsideClick`, `closeOnEscape` | `true` | Dismiss on outside click or Escape. |
| `lockBodyScroll` | `true` | Locks page scrolling when `modal=true`. |
| `initialFocus` | `true` | Focuses the first eligible element. `false` disables focus transfer. Also accepts a DOM element or a callback returning `HTMLElement \| null`. |
| `finalFocus` | `undefined` | Returns focus to the trigger after closing. Also accepts an element, a callback, or `false`. |
| `keepMounted` | `false` | Keeps closed content mounted and noninteractive. Can also be set on Portal. |
| `scrollMode` | `'viewport'` | Scrolls all content natively, including Header and Footer. Use `content` for a custom inner scroll region. |
| `width`, `height` | `null` | CSS panel dimensions. `null` keeps Drawer's standard size. |
| `maxHeight` | `'100dvh'` | Maximum panel height in CSS units. |

The default Sheet sits flush with the edge and uses square corners and a vertical layout. Left and right sheets take 75% of the viewport width, switching to 24rem at 640 px. Top and bottom sheets fit their content. Override dimensions with inputs or classes. Sheet disables the handle and swipe dismissal. Use Drawer for gestures and snap points. The shared portal context carries local theme, direction, language, and density.

The inner popup keeps Drawer's `data-slot="drawer-popup"` DOM contract. The Sheet panel also has the `.ui-sheet-content` class. The separate `data-slot="sheet-content-host"` attribute belongs to the declarative component.

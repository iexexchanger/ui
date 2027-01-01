# Dropdown Menu

Open a list of actions from a button.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add dropdown-menu` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add dropdown-menu` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add dropdown-menu` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add dropdown-menu` | `bun install` |

Import from `@ui/components/dropdown-menu`.

## Anatomy

- `ui-dropdown-menu` → [`UiDropdownMenuComponent`](../../packages/ui/components/dropdown-menu/dropdown-menu.component.ts)
- `[uiDropdownMenuTrigger]` → [`UiDropdownMenuTriggerDirective`](../../packages/ui/components/dropdown-menu/dropdown-menu-trigger.directive.ts)
- `ui-dropdown-menu-content` → [`UiDropdownMenuContentComponent`](../../packages/ui/components/dropdown-menu/dropdown-menu-content.component.ts)
- `ui-dropdown-menu-portal` → [`UiDropdownMenuPortalComponent`](../../packages/ui/components/dropdown-menu/dropdown-menu-portal.component.ts)
- `ui-dropdown-menu-group` → [`UiDropdownMenuGroupComponent`](../../packages/ui/components/dropdown-menu/dropdown-menu-group.component.ts)
- `ui-dropdown-menu-label` → [`UiDropdownMenuLabelComponent`](../../packages/ui/components/dropdown-menu/dropdown-menu-label.component.ts)
- `ui-dropdown-menu-separator` → [`UiDropdownMenuSeparatorComponent`](../../packages/ui/components/dropdown-menu/dropdown-menu-separator.component.ts)
- `ui-dropdown-menu-shortcut` → [`UiDropdownMenuShortcutComponent`](../../packages/ui/components/dropdown-menu/dropdown-menu-shortcut.component.ts)
- `ui-dropdown-menu-item` → [`UiDropdownMenuItemComponent`](../../packages/ui/components/dropdown-menu/dropdown-menu-item.component.ts)
- `ui-dropdown-menu-checkbox-item` → [`UiDropdownMenuCheckboxItemComponent`](../../packages/ui/components/dropdown-menu/dropdown-menu-checkbox-item.component.ts)
- `ui-dropdown-menu-radio-group` → [`UiDropdownMenuRadioGroupComponent`](../../packages/ui/components/dropdown-menu/dropdown-menu-radio-group.component.ts)
- `ui-dropdown-menu-radio-item` → [`UiDropdownMenuRadioItemComponent`](../../packages/ui/components/dropdown-menu/dropdown-menu-radio-item.component.ts)
- `ui-dropdown-menu-sub` → [`UiDropdownMenuSubComponent`](../../packages/ui/components/dropdown-menu/dropdown-menu-sub.component.ts)
- `ui-dropdown-menu-sub-trigger` → [`UiDropdownMenuSubTriggerComponent`](../../packages/ui/components/dropdown-menu/dropdown-menu-sub-trigger.component.ts)
- `ui-dropdown-menu-sub-content` → [`UiDropdownMenuSubContentComponent`](../../packages/ui/components/dropdown-menu/dropdown-menu-sub-content.component.ts)

## API

### UiDropdownMenuComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | External ID and state. Without `open`, use the saved `defaultOpen` value. |
| defaultOpen | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| open | model | import("@angular/core").ModelSignal&lt;boolean \| null&gt; |  |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| loop | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Returns this level's keyboard wrapping setting or inherits it from the parent. |
| modal | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | A modal menu blocks scrolling and background clicks until dismissal. Set to `false` for use in nonmodal toolbars. |

### UiDropdownMenuTriggerDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Trigger-specific ID that can change without reregistration. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disables this trigger independently of the root panel. |

### UiDropdownMenuContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| presentation | input | import("@angular/core").InputSignal&lt;UiPanelPresentation \| undefined&gt; | Overrides the adaptive profile for this panel. Omit to use the nearest family policy. |
| panelLabel | input | import("@angular/core").InputSignal&lt;string \| undefined&gt; | Accessible name for a modal presentation. Defaults to the trigger label. |
| side | input | import("@angular/core").InputSignal&lt;UiDropdownMenuSide&gt; | Preferred position. Fallback sides are selected automatically. |
| align | input | import("@angular/core").InputSignal&lt;UiDropdownMenuAlign&gt; |  |
| sideOffset | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| alignOffset | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| collisionPadding | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiDropdownMenuGroupComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original custom classes. |

### UiDropdownMenuLabelComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| inset | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Aligns the label with items that have a leading icon. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original custom classes. |

### UiDropdownMenuSeparatorComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original custom classes. |

### UiDropdownMenuShortcutComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original custom classes. |

### UiDropdownMenuItemComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Prevents selection and excludes the item from arrow key navigation. |
| variant | input | import("@angular/core").InputSignal&lt;UiDropdownMenuItemVariant&gt; | Color for a standard or destructive action. |
| href | input | import("@angular/core").InputSignal&lt;string \| null&gt; | A URL renders a native link that supports opening in a new tab. Without a URL, the item renders a button. Neither requires a nested interactive element. |
| target | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| rel | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| inset | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Adds padding to align the item with adjacent icons. |
| hidden | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Hides the item and removes it from keyboard navigation. |
| closeOnClick | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Closes the entire menu tree on selection. Checkbox items keep it open by default. |
| textValue | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Typeahead label. Defaults to the item text excluding keyboard shortcuts. |
| selectEvent | output | import("@angular/core").OutputEmitterRef&lt;Event&gt; | Cancelable event before selection. `preventDefault` blocks both the change and dismissal. |
| selected | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | Notifies the application after an accepted selection. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original caller-supplied classes. |

### UiDropdownMenuCheckboxItemComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| checked | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Externally supplied checkbox value. |
| indeterminate | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Displays a distinct indicator and `aria-checked="mixed"` for the mixed state. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Prevents selection and excludes the item from arrow key navigation. |
| variant | input | import("@angular/core").InputSignal&lt;UiDropdownMenuItemVariant&gt; | Color for a standard or destructive action. |
| inset | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Aligns the label with items that have leading icons. |
| hidden | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Hides the item and removes it from keyboard navigation. |
| closeOnClick | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Closes the entire menu tree on selection. Checkbox items keep it open by default. |
| textValue | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Typeahead label. Defaults to the item text excluding keyboard shortcuts. |
| selectEvent | output | import("@angular/core").OutputEmitterRef&lt;Event&gt; | Cancelable event before selection. `preventDefault` blocks both the change and dismissal. |
| checkedChange | output | import("@angular/core").OutputEmitterRef&lt;boolean&gt; | Emits the new boolean value. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original caller-supplied classes. |

### UiDropdownMenuRadioGroupComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | model | import("@angular/core").ModelSignal&lt;string \| null&gt; | Current group value.  Supports `[(value)]`. |

### UiDropdownMenuRadioItemComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | input | import("@angular/core").InputSignal&lt;string&gt; | Value assigned to the group on selection. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Prevents selection and excludes the item from arrow key navigation. |
| variant | input | import("@angular/core").InputSignal&lt;UiDropdownMenuItemVariant&gt; | Color for a standard or destructive action. |
| inset | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Aligns the label with items that have leading icons. |
| hidden | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Hides the item and removes it from keyboard navigation. |
| closeOnClick | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Closes the entire menu tree on selection. Checkbox items keep it open by default. |
| textValue | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Typeahead label. Defaults to the item text excluding keyboard shortcuts. |
| selectEvent | output | import("@angular/core").OutputEmitterRef&lt;Event&gt; | Cancelable event before selection. `preventDefault` blocks both the change and dismissal. |
| selected | output | import("@angular/core").OutputEmitterRef&lt;string&gt; | Emits the selected value to the application. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Original caller-supplied classes. |

### UiDropdownMenuSubTriggerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disabled or hidden triggers cannot open the branch through any interaction. |
| hidden | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| inset | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| variant | input | import("@angular/core").InputSignal&lt;UiDropdownMenuItemVariant&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiDropdownMenuSubContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| side | input | import("@angular/core").InputSignal&lt;UiDropdownMenuSide&gt; | Preferred position. Fallback sides are selected automatically. |
| align | input | import("@angular/core").InputSignal&lt;UiDropdownMenuAlign&gt; |  |
| sideOffset | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| alignOffset | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| collisionPadding | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowUp`, `End`, `Enter`, `Escape`, `Home`, `Space`, `Tab`.

## Example

Open `/overlays` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/dropdown-menu-examples.component.ts) for imports, state, and event handlers.

```html
<div [class.dark]="dark()" class="min-w-0 space-y-8 rounded-xl bg-background text-foreground">
    <div class="flex flex-wrap items-center gap-3">
        <button
            uiButton
            variant="outline"
            size="sm"
            [attr.aria-pressed]="dark()"
            (click)="dark.set(!dark())"
        >
            Dark Dropdown Menu theme
        </button>
        <p role="status" class="text-sm text-muted-foreground">{{ status() }}</p>
    </div>
    <div class="grid min-w-0 gap-8 md:grid-cols-2">
        <section data-example="menu-basic" class="space-y-3">
            <h3 class="text-sm font-medium">Actions and keyboard shortcuts</h3>
            <ui-dropdown-menu>
                <button uiButton variant="outline" uiDropdownMenuTrigger>My account</button>
                <ui-dropdown-menu-content class="w-56">
                    <ui-dropdown-menu-label>Account</ui-dropdown-menu-label>
                    <ui-dropdown-menu-group>
                        <ui-dropdown-menu-item (selected)="record('Profile')">
                            <ui-icon [icon]="userIcon" />
                            Profile
                            <ui-dropdown-menu-shortcut>⇧⌘P</ui-dropdown-menu-shortcut>
                        </ui-dropdown-menu-item>
                        <ui-dropdown-menu-item (selected)="record('Payment')">
                            <ui-icon [icon]="cardIcon" />
                            Payment
                            <ui-dropdown-menu-shortcut>⌘B</ui-dropdown-menu-shortcut>
                        </ui-dropdown-menu-item>
                        <ui-dropdown-menu-item (selected)="record('Settings')">
                            <ui-icon [icon]="settingsIcon" />
                            Settings
                            <ui-dropdown-menu-shortcut>⌘S</ui-dropdown-menu-shortcut>
                        </ui-dropdown-menu-item>
                        <ui-dropdown-menu-item disabled>API unavailable</ui-dropdown-menu-item>
                    </ui-dropdown-menu-group>
                    <ui-dropdown-menu-separator />
                    <ui-dropdown-menu-item
                        variant="destructive"
                        (selected)="record('Delete selected')"
                    >
                        <ui-icon [icon]="deleteIcon" />
                        Delete account
                    </ui-dropdown-menu-item>
                </ui-dropdown-menu-content>
            </ui-dropdown-menu>
        </section>
        <section data-example="menu-checkbox" class="space-y-3">
            <h3 class="text-sm font-medium">Independent selection</h3>
            <ui-dropdown-menu>
                <button uiButton variant="outline" uiDropdownMenuTrigger>Panel visibility</button>
                <ui-dropdown-menu-content class="w-56">
                    <ui-dropdown-menu-label>Display</ui-dropdown-menu-label>
                    <ui-dropdown-menu-checkbox-item [(checked)]="toolbar">
                        Toolbar
                    </ui-dropdown-menu-checkbox-item>
                    <ui-dropdown-menu-checkbox-item [(checked)]="sidebar">
                        Sidebar
                    </ui-dropdown-menu-checkbox-item>
                    <ui-dropdown-menu-checkbox-item
                        [indeterminate]="mixed()"
                        (checkedChange)="mixed.set(false)"
                    >
                        All sections
                    </ui-dropdown-menu-checkbox-item>
                    <ui-dropdown-menu-separator />
                    <ui-dropdown-menu-checkbox-item
                        [closeOnClick]="true"
                        (checkedChange)="record('Menu closed after selection')"
                    >
                        Select and close
                    </ui-dropdown-menu-checkbox-item>
                </ui-dropdown-menu-content>
            </ui-dropdown-menu>
        </section>
        <section data-example="menu-radio" class="space-y-3">
            <h3 class="text-sm font-medium">Single option</h3>
            <ui-dropdown-menu>
                <button uiButton variant="outline" uiDropdownMenuTrigger>Panel placement</button>
                <ui-dropdown-menu-content class="w-48">
                    <ui-dropdown-menu-label>Placement</ui-dropdown-menu-label>
                    <ui-dropdown-menu-radio-group [(value)]="position">
                        @for (value of positions; track value) {
                            <ui-dropdown-menu-radio-item [value]="value">
                                {{ value }}
                            </ui-dropdown-menu-radio-item>
                        }
                    </ui-dropdown-menu-radio-group>
                </ui-dropdown-menu-content>
            </ui-dropdown-menu>
        </section>
        <section data-example="menu-nested" class="space-y-3">
            <h3 class="text-sm font-medium">Three menu levels</h3>
            <ui-dropdown-menu>
                <button uiButton variant="outline" uiDropdownMenuTrigger>Export</button>
                <ui-dropdown-menu-content class="w-52">
                    <ui-dropdown-menu-label inset>Document format</ui-dropdown-menu-label>
                    <ui-dropdown-menu-item (selected)="record('Export PDF')">
                        <ui-icon [icon]="exportIcon" />
                        PDF
                    </ui-dropdown-menu-item>
                    <ui-dropdown-menu-sub>
                        <ui-dropdown-menu-sub-trigger inset>Tables</ui-dropdown-menu-sub-trigger>
                        <ui-dropdown-menu-sub-content class="w-44">
                            <ui-dropdown-menu-item (selected)="record('Export CSV')">
                                CSV
                            </ui-dropdown-menu-item>
                            <ui-dropdown-menu-sub>
                                <ui-dropdown-menu-sub-trigger>
                                    Additional options
                                </ui-dropdown-menu-sub-trigger>
                                <ui-dropdown-menu-sub-content class="w-40">
                                    <ui-dropdown-menu-item (selected)="record('Export JSON')">
                                        JSON
                                    </ui-dropdown-menu-item>
                                    <ui-dropdown-menu-item (selected)="record('Export XML')">
                                        XML
                                    </ui-dropdown-menu-item>
                                </ui-dropdown-menu-sub-content>
                            </ui-dropdown-menu-sub>
                        </ui-dropdown-menu-sub-content>
                    </ui-dropdown-menu-sub>
                    <ui-dropdown-menu-item inset (selected)="record('Copy link')">
                        Copy link
                    </ui-dropdown-menu-item>
                </ui-dropdown-menu-content>
            </ui-dropdown-menu>
        </section>
        <section data-example="menu-long" class="space-y-3">
            <h3 class="text-sm font-medium">Long lists and typeahead</h3>
            <ui-dropdown-menu>
                <button uiButton variant="outline" uiDropdownMenuTrigger>Choose a section</button>
                <ui-dropdown-menu-content class="w-56">
                    @for (item of sections; track item) {
                        <ui-dropdown-menu-item (selected)="record(item)">
                            {{ item }}
                        </ui-dropdown-menu-item>
                    }
                </ui-dropdown-menu-content>
            </ui-dropdown-menu>
        </section>
        <section data-example="menu-multiple" class="space-y-3">
            <h3 class="text-sm font-medium">Multiple triggers</h3>
            <ui-dropdown-menu [modal]="false">
                <div class="flex flex-wrap gap-2">
                    <button uiButton variant="outline" uiDropdownMenuTrigger>First button</button>
                    <button uiButton variant="outline" uiDropdownMenuTrigger>Second button</button>
                </div>
                <ui-dropdown-menu-content>
                    <ui-dropdown-menu-item (selected)="record('Shared action')">
                        Shared action
                    </ui-dropdown-menu-item>
                </ui-dropdown-menu-content>
            </ui-dropdown-menu>
        </section>
        <section data-example="menu-rtl" dir="rtl" class="space-y-3">
            <h3 class="text-sm font-medium">RTL direction</h3>
            <ui-dropdown-menu>
                <button uiButton variant="outline" uiDropdownMenuTrigger>RTL menu</button>
                <ui-dropdown-menu-content class="w-48">
                    <ui-dropdown-menu-item>
                        Profile
                        <ui-dropdown-menu-shortcut>⌘P</ui-dropdown-menu-shortcut>
                    </ui-dropdown-menu-item>
                    <ui-dropdown-menu-sub>
                        <ui-dropdown-menu-sub-trigger>
                            Additional options
                        </ui-dropdown-menu-sub-trigger>
                        <ui-dropdown-menu-sub-content>
                            <ui-dropdown-menu-item>Settings</ui-dropdown-menu-item>
                        </ui-dropdown-menu-sub-content>
                    </ui-dropdown-menu-sub>
                </ui-dropdown-menu-content>
            </ui-dropdown-menu>
        </section>
        <section data-example="menu-dialog" class="space-y-3">
            <h3 class="text-sm font-medium">Menu inside a dialog</h3>
            <ui-dialog>
                <button uiButton variant="outline" uiDialogTrigger>Dialog with a menu</button>
                <ui-dialog-content>
                    <ui-dialog-title>Document settings</ui-dialog-title>
                    <ui-dialog-description>
                        Escape closes the nested menu first.
                    </ui-dialog-description>
                    <ui-dropdown-menu>
                        <button uiButton variant="outline" uiDropdownMenuTrigger>
                            Document actions
                        </button>
                        <ui-dropdown-menu-content>
                            <ui-dropdown-menu-item (selected)="record('Document saved')">
                                Save
                            </ui-dropdown-menu-item>
                            <ui-dropdown-menu-item>Duplicate</ui-dropdown-menu-item>
                        </ui-dropdown-menu-content>
                    </ui-dropdown-menu>
                </ui-dialog-content>
            </ui-dialog>
        </section>
    </div>
    <section data-example="menu-sides" class="space-y-3">
        <h3 class="text-sm font-medium">Placement sides</h3>
        <div class="flex flex-wrap gap-2">
            @for (side of sides; track side) {
                <ui-dropdown-menu>
                    <button uiButton variant="outline" uiDropdownMenuTrigger>
                        {{ side }}
                    </button>
                    <ui-dropdown-menu-content [side]="side">
                        <ui-dropdown-menu-item>{{ side }}</ui-dropdown-menu-item>
                        <ui-dropdown-menu-item>Second item</ui-dropdown-menu-item>
                    </ui-dropdown-menu-content>
                </ui-dropdown-menu>
            }
        </div>
    </section>
</div>
```

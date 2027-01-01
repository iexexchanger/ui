# Sheet

Present content in a panel along the edge of the screen.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add sheet` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add sheet` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add sheet` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add sheet` | `bun install` |

Import from `@ui/components/sheet`.

## Anatomy

- `ui-sheet` → [`UiSheetComponent`](../../packages/ui/components/sheet/sheet.component.ts)
- `ui-sheet-content` → [`UiSheetContentComponent`](../../packages/ui/components/sheet/sheet-content.component.ts)
- `[uiSheetTrigger]` → [`UiSheetTriggerDirective`](../../packages/ui/components/sheet/sheet-parts.ts)
- `[uiSheetClose]` → [`UiSheetCloseDirective`](../../packages/ui/components/sheet/sheet-parts.ts)
- `ui-sheet-portal` → [`UiSheetPortalComponent`](../../packages/ui/components/sheet/sheet-parts.ts)
- `ui-sheet-header` → [`UiSheetHeaderComponent`](../../packages/ui/components/sheet/sheet-parts.ts)
- `ui-sheet-footer` → [`UiSheetFooterComponent`](../../packages/ui/components/sheet/sheet-parts.ts)
- `ui-sheet-title` → [`UiSheetTitleComponent`](../../packages/ui/components/sheet/sheet-parts.ts)
- `ui-sheet-description` → [`UiSheetDescriptionComponent`](../../packages/ui/components/sheet/sheet-parts.ts)

## API

### UiSheetComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| swipeDirection | input | import("@angular/core").InputSignal&lt;UiDrawerSwipeDirection&gt; | The sheet defaults to the right edge when the content omits its side. |
| variant | input | import("@angular/core").InputSignal&lt;UiDrawerVariant&gt; | Align the default sheet flush with the edge, without the Drawer inset. |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Common base for content, title, and description IDs. Defaults to an ID from the current Angular application. |
| defaultOpen | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| open | model | import("@angular/core").ModelSignal&lt;boolean \| null&gt; |  |
| unsavedChanges | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Request confirmation before dismissing a dirty editor. Defaults to false. Direct writes to the controlled open binding remain authoritative. |
| saveChanges | input | import("@angular/core").InputSignal&lt;UiSaveChanges \| undefined&gt; | Optional persistence callback. Return true only after the edit is safely saved. |
| editRevision | input | import("@angular/core").InputSignal&lt;unknown&gt; | Supply an edit counter for programmatic changes during a pending save. Native input and change events inside the panel are tracked automatically. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| modal | input | import("@angular/core").InputSignal&lt;UiDrawerModal&gt; |  |
| showSwipeHandle | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shows the drag handle. Hidden by default on all sides.  Can change while the drawer is open. Hiding the handle leaves content gestures enabled. Configure `swipeToClose` on `UiDrawerContentComponent` to disable swipes or use `data-base-ui-swipe-ignore` on a specific region. |
| disablePointerDismissal | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| snapPoints | input | import("@angular/core").InputSignal&lt;readonly UiDrawerSnapPoint[]&gt; | Vertical snap points accept viewport fractions, pixel values, or `px` and `rem` strings. The first declaration is the default starting point. |
| defaultSnapPoint | input | import("@angular/core").InputSignal&lt;UiDrawerSnapPoint \| null \| undefined&gt; |  |
| snapPoint | model | import("@angular/core").ModelSignal&lt;UiDrawerSnapPoint \| null \| undefined&gt; |  |
| snapToSequentialPoints | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| openChangeDetails | output | import("@angular/core").OutputEmitterRef&lt;UiDrawerChangeEvent&lt;boolean&gt;&gt; |  |
| snapPointChangeDetails | output | import("@angular/core").OutputEmitterRef&lt;UiDrawerChangeEvent&lt;UiDrawerSnapPoint \| null&gt;&gt; |  |
| openChangeComplete | output | import("@angular/core").OutputEmitterRef&lt;boolean&gt; |  |

### UiSheetContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| side | input | import("@angular/core").InputSignal&lt;UiSheetSide \| null&gt; | Physical edge of the screen. Omit to inherit the side from the root. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| overlayClass | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Names the panel when no Sheet title is present. Omitted by default. |
| showCloseButton | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| closeOnOutsideClick | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| closeOnEscape | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| lockBodyScroll | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| scrollable | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Scrolls the entire sheet by default, including the header and footer. Set to false for a dedicated inner scroll region. |
| initialFocus | input | import("@angular/core").InputSignal&lt;UiDrawerFocusTarget \| undefined&gt; | Focuses the first available control on open. Set `false` to leave focus in place, or provide an element or callback to choose a target. |
| finalFocus | input | import("@angular/core").InputSignal&lt;UiDrawerFocusTarget \| undefined&gt; | Sets the focus restoration target. Defaults to the root trigger. |
| keepMounted | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| width | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Width in valid CSS units. `null` keeps the default Drawer width. |
| height | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Height in valid CSS units. `null` lets the content determine its height. |
| maxHeight | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Limits height to the visible browser area, including dynamic viewport changes. |

### UiSheetPortalComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| container | input | import("@angular/core").InputSignal&lt;HTMLElement \| null&gt; | CDK places the layer at the body level by default. Callers can provide a custom DOM container. |
| keepMounted | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Keeps closed content in the DOM with interaction disabled. |

### UiSheetHeaderComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiSheetFooterComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiSheetTitleComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiSheetDescriptionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/overlays` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/sheet-examples.component.ts) for imports, state, and event handlers.

```html
<section id="sheet-examples" class="grid min-w-0 gap-4">
    <h3 class="font-medium">Sides</h3>
    <p class="text-sm text-muted-foreground">
        Open a sheet from any edge. Physical sides remain the same in RTL.
    </p>
    <div class="flex flex-wrap gap-2">
        @for (side of sides; track side) {
            <ui-sheet>
                <button uiButton uiSheetTrigger variant="outline">{{ side }}</button>
                <ui-sheet-content [side]="side">
                    <ui-sheet-header>
                        <ui-sheet-title>{{ side }} sheet</ui-sheet-title>
                        <ui-sheet-description>
                            Content stays accessible through the shared overlay and focus system.
                        </ui-sheet-description>
                    </ui-sheet-header>
                    <p class="px-6 text-sm">Press Escape or use the close button to return.</p>
                    <ui-sheet-footer>
                        <button uiButton uiSheetClose>Done</button>
                    </ui-sheet-footer>
                </ui-sheet-content>
            </ui-sheet>
        }
    </div>
</section>
```

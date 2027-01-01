# Drawer

Slide a panel over the current screen.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add drawer` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add drawer` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add drawer` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add drawer` | `bun install` |

Import from `@ui/components/drawer`.

## Anatomy

- `ui-drawer` → [`UiDrawerComponent`](../../packages/ui/components/drawer/drawer.component.ts)
- `[uiDrawerTrigger]` → [`UiDrawerTriggerDirective`](../../packages/ui/components/drawer/drawer-trigger.directive.ts)
- `[uiDrawerClose]` → [`UiDrawerCloseDirective`](../../packages/ui/components/drawer/drawer-close.directive.ts)
- `ui-drawer-scrollable` → [`UiDrawerScrollableComponent`](../../packages/ui/components/drawer/drawer-scrollable.component.ts)
- `ui-drawer-portal` → [`UiDrawerPortalComponent`](../../packages/ui/components/drawer/drawer-portal.component.ts)
- `ui-drawer-overlay, [uiDrawerOverlay]` → [`UiDrawerOverlayComponent`](../../packages/ui/components/drawer/drawer-overlay.component.ts)
- `ui-drawer-swipe-handle, [uiDrawerSwipeHandle]` → [`UiDrawerSwipeHandleComponent`](../../packages/ui/components/drawer/drawer-swipe-handle.component.ts)
- `ui-drawer-content` → [`UiDrawerContentComponent`](../../packages/ui/components/drawer/drawer-content.component.ts)
- `ui-drawer-header` → [`UiDrawerHeaderComponent`](../../packages/ui/components/drawer/drawer-header.component.ts)
- `ui-drawer-footer` → [`UiDrawerFooterComponent`](../../packages/ui/components/drawer/drawer-footer.component.ts)
- `ui-drawer-title` → [`UiDrawerTitleComponent`](../../packages/ui/components/drawer/drawer-title.component.ts)
- `ui-drawer-description` → [`UiDrawerDescriptionComponent`](../../packages/ui/components/drawer/drawer-description.component.ts)
- `ui-action-sheet` → [`UiActionSheetComponent`](../../packages/ui/components/drawer/action-sheet.component.ts)
- `ui-filter-sheet` → [`UiFilterSheetComponent`](../../packages/ui/components/drawer/action-sheet.component.ts)

## API

### UiDrawerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Common base for content, title, and description IDs. Defaults to an ID from the current Angular application. |
| defaultOpen | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| open | model | import("@angular/core").ModelSignal&lt;boolean \| null&gt; |  |
| unsavedChanges | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Request confirmation before dismissing a dirty editor. Defaults to false. Direct writes to the controlled open binding remain authoritative. |
| saveChanges | input | import("@angular/core").InputSignal&lt;UiSaveChanges \| undefined&gt; | Optional persistence callback. Return true only after the edit is safely saved. |
| editRevision | input | import("@angular/core").InputSignal&lt;unknown&gt; | Supply an edit counter for programmatic changes during a pending save. Native input and change events inside the panel are tracked automatically. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| variant | input | import("@angular/core").InputSignal&lt;UiDrawerVariant&gt; | `inset` keeps a margin and `default` sits flush against the viewport. Gestures and the handle are configured separately. Nested drawers set their own variant explicitly. |
| swipeDirection | input | import("@angular/core").InputSignal&lt;UiDrawerSwipeDirection&gt; | Dismissal gesture and panel edge. Defaults to a bottom drawer that swipes down. |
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

### UiDrawerTriggerDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Keeps the control's own disabled state independent of the root.  Accepts a static `disabled` attribute or a reactive binding. When combined with UiButton, both receive the same value. The directive preserves the button's native disabled state. `focusableWhenDisabled` allows focus while the action handler still enforces the combined restriction. |

### UiDrawerCloseDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |

### UiDrawerScrollableComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiDrawerPortalComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| container | input | import("@angular/core").InputSignal&lt;HTMLElement \| null&gt; | CDK places the layer at the body level by default. Callers can provide a custom DOM container. |
| keepMounted | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Keeps closed content in the DOM with interaction disabled. |

### UiDrawerOverlayComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Customizes backdrop color, blur, and minimum opacity. |

### UiDrawerSwipeHandleComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Overrides handle thickness, length, and appearance. |

### UiDrawerContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| bodyTemplate | input | import("@angular/core").InputSignal&lt;TemplateRef&lt;void&gt; \| null&gt; | Appends lazy content after projected content. On open, Angular instantiates it in the portal injector. The view is destroyed after the exit transition unless `keepMounted` retains it with the drawer. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Drawer and backdrop classes target their respective portal nodes. Size and spacing utilities override the base component styles. |
| overlayClass | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Names the dialog when no Drawer title is registered. Omitted by default. |
| showCloseButton | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| showHandle | input | import("@angular/core").InputSignalWithTransform&lt;boolean \| null, unknown&gt; |  |
| closeOnOutsideClick | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| closeOnEscape | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| lockBodyScroll | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| scrollable | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Enable scrolling for the entire panel. By default, a separate scroll region keeps the header and footer fixed without measuring heights in JavaScript. |
| stickyHeader | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| stickyFooter | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| swipeToClose | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| swipeCloseThreshold | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| panelMaxHeight | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| panelWidth | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| panelHeight | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| initialFocus | input | import("@angular/core").InputSignal&lt;UiDrawerFocusTarget \| undefined&gt; | By default, opening focuses the drawer itself to avoid showing the mobile keyboard. Pass an element, a lookup function, `true` for the first field, or `false` to disable autofocus. |
| finalFocus | input | import("@angular/core").InputSignal&lt;UiDrawerFocusTarget \| undefined&gt; |  |
| keepMounted | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |

### UiDrawerHeaderComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiDrawerFooterComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiDrawerTitleComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiDrawerDescriptionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiActionSheetComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| actions | input | import("@angular/core").InputSignal&lt;readonly UiAction&lt;string&gt;[]&gt; | Actions in display order. |
| label | input | import("@angular/core").InputSignal&lt;string&gt; | Localized heading shared with the trigger. |
| cancelLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Dismiss the sheet without a selection. |
| open | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Request an open or closed state. |
| invoked | output | import("@angular/core").OutputEmitterRef&lt;string&gt; | Enabled action key, after closing the panel. |

### UiFilterSheetComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| label | input | import("@angular/core").InputSignal&lt;string&gt; | Localized heading and trigger name. |
| applyLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Label for committing the current draft. |
| cancelLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Dismiss the editor and request draft restoration. |
| disabled | input | import("@angular/core").InputSignal&lt;boolean&gt; | Disable confirmation while a filter is invalid or pending. |
| open | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Allows the parent to open the sheet. Programmatic closes remain silent. |
| applied | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | Fired once for explicit confirmation. |
| canceled | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | Emitted for user cancellation, including Escape or a swipe. |

## Keyboard interaction

Keys handled by this component family include `Enter`, `Escape`, `Space`, `Tab`.

## Example

Open `/overlays` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/drawer-examples.component.ts) for imports, state, and event handlers.

```html
<section id="drawer-examples" class="grid min-w-0 gap-6">
    <div class="space-y-3">
        <h3 class="font-medium">Panel styling</h3>
        <div class="flex flex-wrap gap-2" role="group" aria-label="Drawer variant">
            <button
                uiButton
                [variant]="drawerVariant() === 'inset' ? 'default' : 'outline'"
                [attr.aria-pressed]="drawerVariant() === 'inset'"
                (click)="drawerVariant.set('inset')"
            >
                With spacing
            </button>
            <button
                uiButton
                [variant]="drawerVariant() === 'default' ? 'default' : 'outline'"
                [attr.aria-pressed]="drawerVariant() === 'default'"
                (click)="drawerVariant.set('default')"
            >
                Standard
            </button>
        </div>
        <p class="text-sm text-muted-foreground">
            The variant applies to every example, including nested panels.
        </p>
    </div>
    <div class="space-y-3">
        <h3 class="font-medium">Responsive panel</h3>
        <p class="text-sm text-muted-foreground">
            Right on desktop, bottom with a handle on mobile.
        </p>
        <ui-drawer
            [variant]="drawerVariant()"
            [(open)]="deliveryOpen"
            [swipeDirection]="responsiveDirection()"
            [showSwipeHandle]="isMobile()"
        >
            <button uiButton uiDrawerTrigger variant="secondary">Choose a delivery time</button>
            <ui-drawer-content>
                <ui-drawer-header>
                    <ui-drawer-title>Choose a delivery time</ui-drawer-title>
                    <ui-drawer-description>
                        Your order will be ready at the selected time.
                    </ui-drawer-description>
                </ui-drawer-header>
                <div
                    class="ui-drawer-scroll-fade min-h-0 flex-1 overflow-y-auto overscroll-contain p-4"
                >
                    <fieldset class="grid gap-2">
                        <legend class="sr-only">Delivery time</legend>
                        @for (time of deliveryTimes; track time.id) {
                            <label
                                class="flex cursor-pointer items-center gap-4 rounded-xl border p-4 has-checked:border-primary has-checked:bg-primary/5"
                            >
                                <span class="grid min-w-0 flex-1 gap-1">
                                    <span class="flex flex-wrap items-center gap-2 font-medium">
                                        <bdi dir="ltr">{{ time.label }}</bdi>
                                        @if (time.badge) {
                                            <span
                                                class="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium"
                                            >
                                                {{ time.badge }}
                                            </span>
                                        }
                                    </span>
                                    <span class="text-sm text-muted-foreground">
                                        <bdi dir="ltr">{{ time.description }}</bdi>
                                    </span>
                                </span>
                                <input
                                    type="radio"
                                    class="size-4 shrink-0 accent-primary"
                                    [formField]="deliveryForm.time"
                                    [value]="time.id"
                                />
                            </label>
                        }
                    </fieldset>
                </div>
                <ui-drawer-footer>
                    <button uiButton class="h-[34px]" (click)="confirmDelivery()">
                        Confirm time
                    </button>
                    <button uiButton uiDrawerClose variant="outline">Cancel</button>
                </ui-drawer-footer>
            </ui-drawer-content>
        </ui-drawer>
    </div>
    <div class="space-y-3">
        <h3 class="font-medium">Opening sides</h3>
        <p class="text-sm text-muted-foreground">
            The handle is hidden by default. Text inside remains selectable.
        </p>
        <div class="flex flex-wrap gap-2">
            @for (item of directions; track item.value) {
                <ui-drawer
                    [variant]="drawerVariant()"
                    [swipeDirection]="item.value"
                    [showSwipeHandle]="sideSettings().showHandle"
                >
                    <button uiButton uiDrawerTrigger variant="outline">
                        {{ item.label }}
                    </button>
                    <ui-drawer-content>
                        <ui-drawer-header>
                            <ui-drawer-title>Panel {{ item.description }}</ui-drawer-title>
                            <ui-drawer-description>
                                Space for your own content.
                            </ui-drawer-description>
                        </ui-drawer-header>
                        <div class="min-h-0 flex-1 overflow-y-auto p-4">
                            <div
                                class="bg-muted group-data-[swipe-axis=x]/drawer-popup:size-full group-data-[swipe-axis=y]/drawer-popup:aspect-video group-data-[swipe-axis=y]/drawer-popup:w-full"
                            ></div>
                        </div>
                        <ui-drawer-footer>
                            <button uiButton uiDrawerClose variant="outline">Close panel</button>
                        </ui-drawer-footer>
                    </ui-drawer-content>
                </ui-drawer>
            }
        </div>
        <label class="flex items-center gap-2 text-sm pointer-coarse:min-h-11">
            <input
                type="checkbox"
                class="size-4 accent-primary"
                [formField]="sideSettingsForm.showHandle"
            />
            Show handles on side panels
        </label>
    </div>
    <div class="space-y-3">
        <h3 class="font-medium">Drag handle</h3>
        <ui-drawer [variant]="drawerVariant()" showSwipeHandle>
            <button uiButton uiDrawerTrigger variant="outline">Panel with handle</button>
            <ui-drawer-content>
                <ui-drawer-header>
                    <ui-drawer-title>Panel dragging</ui-drawer-title>
                    <ui-drawer-description>
                        Drag the handle down to close the panel.
                    </ui-drawer-description>
                </ui-drawer-header>
                <div class="min-h-0 flex-1 overflow-y-auto p-4">
                    <div class="h-80 w-full rounded-2xl bg-muted"></div>
                </div>
                <ui-drawer-footer>
                    <button uiButton uiDrawerClose variant="outline">
                        Close panel with handle
                    </button>
                </ui-drawer-footer>
            </ui-drawer-content>
        </ui-drawer>
    </div>
    <div class="space-y-3">
        <h3 class="font-medium">Nested panels</h3>
        <p class="text-sm text-muted-foreground">
            Four levels with a shared backdrop and sequential focus restoration.
        </p>
        <ui-drawer
            [variant]="drawerVariant()"
            [swipeDirection]="responsiveDirection()"
            [showSwipeHandle]="isMobile()"
        >
            <button uiButton uiDrawerTrigger variant="secondary">Open parent panel</button>
            <ui-drawer-content>
                <ui-drawer-header>
                    <ui-drawer-title>First level</ui-drawer-title>
                    <ui-drawer-description>
                        Open the next panel on the same side.
                    </ui-drawer-description>
                </ui-drawer-header>
                <div class="min-h-0 flex-1 overflow-y-auto p-4">
                    <div
                        class="bg-muted group-data-[swipe-axis=x]/drawer-popup:size-full group-data-[swipe-axis=y]/drawer-popup:aspect-video group-data-[swipe-axis=y]/drawer-popup:w-full"
                    ></div>
                </div>
                <ui-drawer-footer>
                    <ui-drawer
                        [variant]="drawerVariant()"
                        [swipeDirection]="responsiveDirection()"
                        [showSwipeHandle]="isMobile()"
                    >
                        <button uiButton uiDrawerTrigger variant="outline">
                            Open second level
                        </button>
                        <ui-drawer-content>
                            <ui-drawer-header>
                                <ui-drawer-title>Second level</ui-drawer-title>
                                <ui-drawer-description>
                                    The parent panel remains open behind this one.
                                </ui-drawer-description>
                            </ui-drawer-header>
                            <div class="min-h-0 flex-1 overflow-y-auto p-4">
                                <div
                                    class="bg-muted group-data-[swipe-axis=x]/drawer-popup:size-full group-data-[swipe-axis=y]/drawer-popup:aspect-video group-data-[swipe-axis=y]/drawer-popup:w-full"
                                ></div>
                            </div>
                            <ui-drawer-footer>
                                <ui-drawer
                                    [variant]="drawerVariant()"
                                    [swipeDirection]="responsiveDirection()"
                                    [showSwipeHandle]="isMobile()"
                                >
                                    <button uiButton uiDrawerTrigger variant="outline">
                                        Open third level
                                    </button>
                                    <ui-drawer-content>
                                        <ui-drawer-header>
                                            <ui-drawer-title>Third level</ui-drawer-title>
                                            <ui-drawer-description>
                                                Two open panels remain behind this one.
                                            </ui-drawer-description>
                                        </ui-drawer-header>
                                        <div class="min-h-0 flex-1 overflow-y-auto p-4">
                                            <div
                                                class="bg-muted group-data-[swipe-axis=x]/drawer-popup:size-full group-data-[swipe-axis=y]/drawer-popup:aspect-video group-data-[swipe-axis=y]/drawer-popup:w-full"
                                            ></div>
                                        </div>
                                        <ui-drawer-footer>
                                            <ui-drawer
                                                [variant]="drawerVariant()"
                                                [swipeDirection]="responsiveDirection()"
                                                [showSwipeHandle]="isMobile()"
                                            >
                                                <button uiButton uiDrawerTrigger variant="outline">
                                                    Open fourth level
                                                </button>
                                                <ui-drawer-content>
                                                    <ui-drawer-header>
                                                        <ui-drawer-title>
                                                            Fourth level
                                                        </ui-drawer-title>
                                                        <ui-drawer-description>
                                                            The front panel controls gestures and
                                                            focus.
                                                        </ui-drawer-description>
                                                    </ui-drawer-header>
                                                    <div class="min-h-0 flex-1 overflow-y-auto p-4">
                                                        <div
                                                            class="bg-muted group-data-[swipe-axis=x]/drawer-popup:size-full group-data-[swipe-axis=y]/drawer-popup:aspect-video group-data-[swipe-axis=y]/drawer-popup:w-full"
                                                        ></div>
                                                    </div>
                                                    <ui-drawer-footer>
                                                        <button
                                                            uiButton
                                                            uiDrawerClose
                                                            variant="outline"
                                                        >
                                                            Close fourth level
                                                        </button>
                                                    </ui-drawer-footer>
                                                </ui-drawer-content>
                                            </ui-drawer>
                                            <button uiButton uiDrawerClose variant="outline">
                                                Close third level
                                            </button>
                                        </ui-drawer-footer>
                                    </ui-drawer-content>
                                </ui-drawer>
                                <button uiButton uiDrawerClose variant="outline">
                                    Close second level
                                </button>
                            </ui-drawer-footer>
                        </ui-drawer-content>
                    </ui-drawer>
                    <button uiButton uiDrawerClose variant="outline">Close first level</button>
                </ui-drawer-footer>
            </ui-drawer-content>
        </ui-drawer>
    </div>
    <div class="space-y-3">
        <h3 class="font-medium">Non-modal panel</h3>
        <p class="text-sm text-muted-foreground">
            The page remains available. Clicking outside keeps the panel open.
        </p>
        <ui-drawer
            [variant]="drawerVariant()"
            swipeDirection="right"
            [modal]="false"
            disablePointerDismissal
        >
            <button uiButton uiDrawerTrigger variant="outline">Open non-modal panel</button>
            <ui-drawer-content>
                <ui-drawer-header>
                    <ui-drawer-title>Non-modal panel</ui-drawer-title>
                    <ui-drawer-description>You can continue using the page.</ui-drawer-description>
                </ui-drawer-header>
                <div class="min-h-0 flex-1 overflow-y-auto p-4">
                    <div class="size-full bg-muted"></div>
                </div>
                <ui-drawer-footer>
                    <button uiButton uiDrawerClose variant="outline">Close non-modal panel</button>
                </ui-drawer-footer>
            </ui-drawer-content>
        </ui-drawer>
    </div>
    <div class="space-y-3">
        <h3 class="font-medium">Snap points</h3>
        <ui-drawer [variant]="drawerVariant()" [snapPoints]="snapPoints" showSwipeHandle>
            <button uiButton uiDrawerTrigger variant="outline">Panel with snap points</button>
            <ui-drawer-content>
                <ui-drawer-header>
                    <ui-drawer-title>Snap points</ui-drawer-title>
                    <ui-drawer-description>
                        Drag the handle to expand the panel or return it to its compact position.
                    </ui-drawer-description>
                </ui-drawer-header>
                <div class="min-h-0 flex-1 overflow-y-auto p-4">
                    <div class="h-80 w-full rounded-2xl bg-muted"></div>
                </div>
                <ui-drawer-footer>
                    <button uiButton uiDrawerClose>Close snap points demo</button>
                </ui-drawer-footer>
            </ui-drawer-content>
        </ui-drawer>
    </div>
    <div class="space-y-3">
        <h3 class="font-medium">Dialog on desktop, Drawer on mobile</h3>
        @if (isMobile()) {
            <ui-drawer [variant]="drawerVariant()" [(open)]="profileOpen">
                <button uiButton uiDrawerTrigger variant="outline">Edit profile</button>
                <ui-drawer-content>
                    <ui-drawer-header class="text-start">
                        <ui-drawer-title>Edit profile</ui-drawer-title>
                        <ui-drawer-description>
                            Update the details and save your changes.
                        </ui-drawer-description>
                    </ui-drawer-header>
                    <div class="min-h-0 overflow-y-auto p-4">
                        <ng-container [ngTemplateOutlet]="profileFormTemplate" />
                    </div>
                </ui-drawer-content>
            </ui-drawer>
        } @else {
            <ui-dialog [(open)]="profileOpen">
                <button uiButton uiDialogTrigger variant="outline">Edit profile</button>
                <ui-dialog-content maxWidth="425px">
                    <ui-dialog-header>
                        <ui-dialog-title>Edit profile</ui-dialog-title>
                        <ui-dialog-description>
                            Update the details and save your changes.
                        </ui-dialog-description>
                    </ui-dialog-header>
                    <ng-container [ngTemplateOutlet]="profileFormTemplate" />
                </ui-dialog-content>
            </ui-dialog>
        }
    </div>
</section>
<ng-template #profileFormTemplate>
    <form class="grid items-start gap-6" (submit)="saveProfile($event)">
        <label class="grid gap-3">
            Email
            <input
                uiInput
                class="h-9 min-w-0 rounded-md border bg-transparent px-3 text-base md:text-sm"
                type="email"
                autocomplete="email"
                [formField]="profileForm.email"
            />
        </label>
        <label class="grid gap-3">
            Username
            <input
                uiInput
                class="h-9 min-w-0 rounded-md border bg-transparent px-3 text-base md:text-sm"
                autocomplete="username"
                [formField]="profileForm.username"
            />
        </label>
        <button uiButton type="submit">Save changes</button>
    </form>
</ng-template>
```

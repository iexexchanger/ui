# Dialog

Open a modal window that manages keyboard focus.

Import from `@ui/components/dialog`.

## Anatomy

- `ui-dialog` → [`UiDialogComponent`](../../packages/ui/components/dialog/dialog.component.ts)
- `[uiDialogTrigger]` → [`UiDialogTriggerDirective`](../../packages/ui/components/dialog/dialog-trigger.directive.ts)
- `[uiDialogClose]` → [`UiDialogCloseDirective`](../../packages/ui/components/dialog/dialog-close.directive.ts)
- `ui-dialog-scrollable` → [`UiDialogScrollableComponent`](../../packages/ui/components/dialog/dialog-scrollable.component.ts)
- `ui-dialog-content` → [`UiDialogContentComponent`](../../packages/ui/components/dialog/dialog-content.component.ts)
- `ui-dialog-header` → [`UiDialogHeaderComponent`](../../packages/ui/components/dialog/dialog-header.component.ts)
- `ui-dialog-footer` → [`UiDialogFooterComponent`](../../packages/ui/components/dialog/dialog-footer.component.ts)
- `ui-dialog-title` → [`UiDialogTitleComponent`](../../packages/ui/components/dialog/dialog-title.component.ts)
- `ui-dialog-description` → [`UiDialogDescriptionComponent`](../../packages/ui/components/dialog/dialog-description.component.ts)
- `ui-dialog-overlay-container` → [`UiDialogOverlayContainerComponent`](../../packages/ui/components/dialog/dialog-overlay-container.component.ts)

## API

### UiDialogComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Explicit dialog ID for stable tests or server-rendered markup. |
| defaultOpen | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Initial visibility in uncontrolled mode. |
| open | model | import("@angular/core").ModelSignal&lt;boolean \| null&gt; | Open state. Use `null` to defer to `defaultOpen` or bind `true` or `false` through `[(open)]` to control visibility externally. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disables both the trigger and programmatic opening. |

### UiDialogTriggerDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Preserves the trigger's own label when the root ID changes. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Combines the trigger's disabled state with the root and `UiButton` states. |

### UiDialogScrollableComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiDialogContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| showCloseButton | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether to show the built-in close button. |
| closeOnOutsideClick | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether a click outside the panel closes the dialog. |
| closeOnEscape | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether Escape closes the dialog. |
| lockBodyScroll | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether to lock page scrolling while the dialog is open. |
| scrollMode | input | import("@angular/core").InputSignal&lt;UiDialogScrollMode&gt; | Scroll mode. By default a tall dialog scrolls as a whole within the viewport, which works best for most forms. |
| placement | input | import("@angular/core").InputSignal&lt;UiDialogPlacement&gt; | Dialog placement. Defaults to the center. |
| size | input | import("@angular/core").InputSignal&lt;UiDialogSize&gt; | Preset dialog size. |
| width | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Explicit panel width, such as `520px`, `42rem`, or `min(92vw, 680px)`. |
| maxWidth | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Maximum panel width. Defaults to the width from `size`. |
| maxHeight | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Maximum panel height in `scrollMode="content"`. |
| viewportPadding | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Space around the dialog. Defaults to the fluid value `clamp(1rem, 3vw, 2rem)`. |
| fitVisualViewport | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Constrains the overlay to the visible viewport above the keyboard and during zoom. The default layout uses `100dvh`. |
| topOffset | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Extra top inset for `placement="top"`. |
| stickyHeader | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | A sticky header must sit inside `ui-dialog-scrollable`. |
| stickyFooter | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | A sticky footer must sit inside `ui-dialog-scrollable`. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes supplied on the `&lt;ui-dialog-content&gt;` host. |

### UiDialogHeaderComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Initial classes supplied on the host. |

### UiDialogFooterComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Initial classes supplied on the host. |

### UiDialogTitleComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | ID supplied by the caller. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Initial classes supplied on the host. |

### UiDialogDescriptionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | ID supplied by the caller. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Initial classes supplied on the host. |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `Enter`, `Space`.

## Example

Open `/overlays` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/dialog-examples.component.ts) for imports, state, and event handlers.

```html
<ui-dialog>
    <button uiButton uiDialogTrigger>Open dialog</button>
    <ui-dialog-content size="lg" scrollMode="content" stickyFooter>
        <ui-dialog-header>
            <ui-dialog-title>Direction settings</ui-dialog-title>
            <ui-dialog-description>
                Runtime focus and scroll-lock behavior can be checked here.
            </ui-dialog-description>
        </ui-dialog-header>
        <ui-dialog-scrollable>
            <div class="example-stack">
                <p class="text-sm text-muted-foreground">
                    The dialog uses primitive composition and returns focus to the trigger after
                    closing.
                </p>
                <div class="example-muted-panel text-sm">Scrollable content slot</div>
            </div>
        </ui-dialog-scrollable>
        <ui-dialog-footer>
            <button uiButton variant="outline" uiDialogClose>Cancel</button>
            <button uiButton uiDialogClose>Save</button>
        </ui-dialog-footer>
    </ui-dialog-content>
</ui-dialog>
```

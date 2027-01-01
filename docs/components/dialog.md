# Dialog

Open a modal window that manages keyboard focus.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add dialog` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add dialog` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add dialog` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add dialog` | `bun install` |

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
| unsavedChanges | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Request confirmation before dismissing a dirty editor. Defaults to false. Direct writes to the controlled open binding remain authoritative. |
| saveChanges | input | import("@angular/core").InputSignal&lt;UiSaveChanges \| undefined&gt; | Optional persistence callback. Return true only after the edit is safely saved. |
| editRevision | input | import("@angular/core").InputSignal&lt;unknown&gt; | Supply an edit counter for programmatic changes during a pending save. Native input and change events inside the panel are tracked automatically. |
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
| showCloseButton | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shows the corner close button by default. A footer can provide its own close action independently. |
| closeOnOutsideClick | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether a click outside the panel closes the dialog. |
| closeOnEscape | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether Escape closes the dialog. |
| lockBodyScroll | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether to lock page scrolling while the dialog is open. |
| scrollMode | input | import("@angular/core").InputSignal&lt;UiDialogScrollMode&gt; | Defaults to `viewport`, which scrolls the whole panel. Use `content` with `ui-dialog-scrollable` for an inner scroll region. Below 16 rem of available viewport height the entire panel scrolls so pinned actions cannot cover the content. |
| placement | input | import("@angular/core").InputSignal&lt;UiDialogPlacement&gt; | Dialog placement. Defaults to the center. |
| size | input | import("@angular/core").InputSignal&lt;UiDialogSize&gt; | Maximum width preset. Defaults to `md` (32 rem). Use `sm` for a compact 24 rem form. |
| presentation | input | import("@angular/core").InputSignal&lt;UiDialogPresentation&gt; | Overrides compact layout for this dialog without recreating the form on resize. Defaults to auto with an adaptive profile and centered otherwise. |
| width | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Explicit panel width, such as `520px`, `42rem`, or `min(92vw, 680px)`. |
| maxWidth | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Maximum panel width. Defaults to the width from `size`. |
| maxHeight | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Maximum panel height in `scrollMode="content"`. |
| viewportPadding | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Space around the dialog. Defaults to the fluid value `clamp(1rem, 3vw, 2rem)`. |
| fitVisualViewport | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Constrains the overlay to the visible viewport above the keyboard and during zoom. The default layout uses `100dvh`. |
| topOffset | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Extra top inset for `placement="top"`. |
| stickyHeader | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Pins the first header inside `ui-dialog-scrollable` in content mode. Defaults to false. A header before the scroll region stays visible during inner scrolling. |
| stickyFooter | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Pins the last footer inside `ui-dialog-scrollable` in content mode. Defaults to false. A footer after the scroll region stays visible during inner scrolling. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes applied to the panel. Set `--ui-dialog-inset` to change the default 1 rem padding together with the footer and scrollable area. |

### UiDialogHeaderComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Overrides the header layout without changing the body or the footer. |

### UiDialogFooterComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| showCloseButton | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Appends an outline Close button after projected actions. Defaults to false and works independently of the corner button on `ui-dialog-content`. It never submits a form. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Overrides the bar layout, for example with `sm:justify-start` for a single action. Set `--ui-dialog-footer-background` and `--ui-dialog-footer-border` to customize the neutral surface and divider without changing the button colors. |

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
<div class="flex flex-wrap justify-center gap-2">
    <ui-dialog [attr.dir]="direction()">
        <button uiButton uiDialogTrigger variant="outline">
            {{ showDetails ? 'Custom close button' : 'Open dialog' }}
        </button>
        <ui-dialog-content size="sm" [showCloseButton]="false">
            <ui-dialog-header>
                <ui-dialog-title>Direction settings</ui-dialog-title>
                <ui-dialog-description>
                    <bdi>
                        Change the reading direction of this dialog. The rest of the page keeps its
                        original layout.
                    </bdi>
                </ui-dialog-description>
            </ui-dialog-header>
            <ui-dialog-footer>
                <button uiButton variant="outline" (click)="toggleDirection()">
                    {{ direction() === 'ltr' ? 'Switch to RTL' : 'Switch to LTR' }}
                </button>
                <button uiButton uiDialogClose>Done</button>
            </ui-dialog-footer>
        </ui-dialog-content>
    </ui-dialog>
    @if (showDetails) {
        <ui-dialog>
            <button uiButton uiDialogTrigger variant="outline">No close button</button>
            <ui-dialog-content size="sm" [showCloseButton]="false">
                <ui-dialog-header>
                    <ui-dialog-title>No close button</ui-dialog-title>
                    <ui-dialog-description>
                        Press Escape or tap outside the dialog to return to the page.
                    </ui-dialog-description>
                </ui-dialog-header>
            </ui-dialog-content>
        </ui-dialog>
        @for (sticky of [true, false]; track sticky) {
            <ui-dialog>
                <button uiButton uiDialogTrigger variant="outline">
                    {{ sticky ? 'Sticky footer' : 'Scrollable content' }}
                </button>
                <ui-dialog-content size="sm" scrollMode="content" [stickyFooter]="sticky">
                    <ui-dialog-header>
                        <ui-dialog-title>Writing your profile</ui-dialog-title>
                        <ui-dialog-description>
                            {{
                                sticky
                                    ? 'Scroll through the tips. The Close button stays in view.'
                                    : 'Scroll through the tips without losing the heading.'
                            }}
                        </ui-dialog-description>
                    </ui-dialog-header>
                    <ui-dialog-scrollable
                        class="max-h-[50dvh]"
                        role="region"
                        aria-label="Profile tips"
                        tabindex="0"
                    >
                        <div class="grid gap-4" [class.pb-4]="sticky">
                            @for (tip of profileTips; track tip.title) {
                                <section class="grid gap-1">
                                    <h3 class="font-medium">{{ tip.title }}</h3>
                                    <p class="text-muted-foreground">
                                        {{ tip.detail }}
                                    </p>
                                </section>
                            }
                        </div>
                        @if (sticky) {
                            <ui-dialog-footer showCloseButton />
                        }
                    </ui-dialog-scrollable>
                </ui-dialog-content>
            </ui-dialog>
        }
    }
</div>
```

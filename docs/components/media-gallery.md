# Media Gallery

Open images at full height, zoom and move between slides.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add media-gallery` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add media-gallery` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add media-gallery` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add media-gallery` | `bun install` |

Import from `@ui/components/media-gallery`.

## Anatomy

- `ui-media-gallery,ui-image-viewer` → [`UiMediaGalleryComponent`](../../packages/ui/components/media-gallery/media-gallery.component.ts)

## API

### UiMediaGalleryComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| images | input | import("@angular/core").InputSignal&lt;readonly UiGalleryImage[]&gt; | Slides in reading order. An empty array disables the trigger. After zooming in, press Tab to reach the scrollable image and use the arrow keys to pan. Its alternative text names this region, with the gallery label as a fallback. |
| index | model | import("@angular/core").ModelSignal&lt;number&gt; | Selected zero-based position. The display clamps stale indexes after removal. |
| label | input | import("@angular/core").InputSignal&lt;string&gt; | Name of both the trigger and the dialog. |
| previousLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Localized controls for non-gesture navigation. |
| nextLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Label for advancing one slide. |
| zoomInLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible name for magnification. |
| zoomOutLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible name for reducing magnification. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/overlays` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/media-gallery-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid w-full min-w-0 grid-cols-1 gap-3">
    <ui-media-gallery label="View logo variants" [images]="images" />
</div>
```

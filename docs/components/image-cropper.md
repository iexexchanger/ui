# Image Cropper

Select and crop a region of an image.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add image-cropper` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add image-cropper` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add image-cropper` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add image-cropper` | `bun install` |

Import from `@ui/components/image-cropper`.

## Anatomy

- `ui-image-cropper` → [`UiImageCropperComponent`](../../packages/ui/components/image-cropper/image-cropper.component.ts)

## API

### UiImageCropperComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| src | input | import("@angular/core").InputSignal&lt;string&gt; | Image URL, including a local blob URL managed by the caller. |
| alt | input | import("@angular/core").InputSignal&lt;string&gt; | Alternative text for the image, independent of control instructions. |
| crossOrigin | input | import("@angular/core").InputSignal&lt;"anonymous" \| "use-credentials" \| null&gt; | Loading mode for a remote image. Defaults to standard `img` loading. |
| ratio | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Crop width divided by height, from 0.01 to 100. Defaults to a square. |
| maxZoom | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Maximum zoom relative to the scale that fills the frame. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disables interaction while keeping the crop available for reading and export. |
| positionLabels | input | import("@angular/core").InputSignal&lt;Readonly&lt;Record&lt;"x" \| "y", string&gt;&gt; \| null&gt; | Optional labels for precise horizontal and vertical inputs. Each takes a fraction from 0 to 1 of available travel. Omit the labels to keep only the frame and zoom controls. |
| crop | model | import("@angular/core").ModelSignal&lt;UiImageCrop&gt; | Position and zoom. The image starts centered until the first interaction. |
| ready | output | import("@angular/core").OutputEmitterRef&lt;UiImageCropRect&gt; | Initial visible rectangle once a new source loads successfully. |
| loadError | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | Reports that the image is unavailable. The previous crop is no longer valid. |
| label | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible name for the drag area. |
| zoomLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Label for the native slider. |
| resetLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Label for the button that resets the zoom. |
| errorText | input | import("@angular/core").InputSignal&lt;string&gt; | Fallback text when the image is unavailable. |
| hint | input | import("@angular/core").InputSignal&lt;string&gt; | Visible instructions associated with the frame through `aria-describedby`. |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `Escape`.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/image-cropper-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid w-full max-w-sm min-w-0 gap-3">
    <ui-image-cropper
        #editor
        [src]="source"
        [ratio]="4 / 3"
        alt="Sunset over a mountain lake"
        label="Crop image"
        zoomLabel="Zoom"
        resetLabel="Reset"
        hint="Use arrow keys to pan and + or − to zoom."
        (ready)="loaded.set(true)"
        (cropChange)="message.set('')"
    />
    <div class="flex flex-wrap items-center gap-2 text-sm">
        <button
            type="button"
            class="rounded-md bg-primary px-3 py-2 text-primary-foreground disabled:opacity-50"
            [disabled]="!loaded() || busy()"
            (click)="encode(editor)"
        >
            Create PNG
        </button>
        <span role="status">{{ message() }}</span>
    </div>
</div>
```

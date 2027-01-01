# Carousel

Browse slides by scrolling or using navigation buttons.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add carousel` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add carousel` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add carousel` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add carousel` | `bun install` |

Import from `@ui/components/carousel`.

## Anatomy

- `ui-carousel` → [`UiCarouselComponent`](../../packages/ui/components/carousel/carousel.component.ts)
- `ui-carousel-content` → [`UiCarouselContentComponent`](../../packages/ui/components/carousel/carousel-content.component.ts)
- `ui-carousel-item` → [`UiCarouselItemComponent`](../../packages/ui/components/carousel/carousel-item.component.ts)
- `ui-carousel-previous` → [`UiCarouselPreviousComponent`](../../packages/ui/components/carousel/carousel-previous.component.ts)
- `ui-carousel-next` → [`UiCarouselNextComponent`](../../packages/ui/components/carousel/carousel-next.component.ts)

## API

### UiCarouselComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| orientation | input | InputSignal&lt;UiCarouselOrientation&gt; | Carousel orientation. |
| slidesPerView | input | import("@angular/core").InputSignalWithTransform&lt;number \| undefined, unknown&gt; | Number of full slides. Defaults to `--ui-carousel-slides-per-view`, which can vary by `@container` query. |
| gap | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Gap between adjacent slides in pixels, excluding outer margins. |
| peek | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Width of the next slide to preview beyond the last full slide, in pixels. |
| ariaRoleDescription | input | InputSignal&lt;string&gt; | Localized role description for screen readers. Callers can supply a custom translation. |
| opts | input | InputSignal&lt;UiCarouselOptions&gt; | Embla configuration options. |
| plugins | input | InputSignal&lt;import("embla-carousel").CreatePluginType&lt;import("../../../../node_modules/embla-carousel/esm/components/Plugins").LoosePluginType, {}&gt;[]&gt; | Embla plugins. |
| initApi | output | import("@angular/core").OutputEmitterRef&lt;EmblaCarouselType&gt; | Emits the initialized Embla API. Example: `(initApi)="setCarouselApi($event)"`. |
| class | input | InputSignal&lt;string&gt; | Static class from the host element. |

### UiCarouselContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes for the flex track. |
| viewportClass | input | import("@angular/core").InputSignal&lt;string&gt; | Classes for the Embla viewport. |

### UiCarouselItemComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| ariaRoleDescription | input | import("@angular/core").InputSignal&lt;string&gt; | Localized slide role description in the application's current locale. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes. |

### UiCarouselPreviousComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible button name. Callers can override the translation for this instance. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

### UiCarouselNextComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible button name. Callers can override the translation for this instance. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/carousel-examples.component.ts) for imports, state, and event handlers.

```html
<ui-carousel
    aria-label="Component overview"
    class="mx-auto w-full max-w-[17.5rem] sm:max-w-[25.5rem]"
>
    <ui-carousel-content>
        @for (slide of [1, 2, 3, 4, 5]; track slide) {
            <ui-carousel-item>
                <div
                    class="grid aspect-square place-items-center rounded-xl border bg-card text-4xl font-semibold text-card-foreground tabular-nums"
                >
                    {{ slide }}
                </div>
            </ui-carousel-item>
        }
    </ui-carousel-content>
    <ui-carousel-previous />
    <ui-carousel-next />
</ui-carousel>
```

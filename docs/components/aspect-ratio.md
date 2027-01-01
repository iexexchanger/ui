# Aspect Ratio

Reserve space for content at a fixed width-to-height ratio.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add aspect-ratio` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add aspect-ratio` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add aspect-ratio` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add aspect-ratio` | `bun install` |

Import from `@ui/components/aspect-ratio`.

## Anatomy

- `ui-aspect-ratio` → [`UiAspectRatioComponent`](../../packages/ui/components/aspect-ratio/aspect-ratio.component.ts)

## API

### UiAspectRatioComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| ratio | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Width divided by height, such as 16 / 9. Invalid values fall back to 1, reserving a square until the dimensions are known. |
| clip | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Clips overflow at the container edge. Off by default so focus outlines on nested elements stay visible. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/foundations` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/aspect-ratio-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid w-full max-w-xs gap-3">
    <label uiLabel class="flex-wrap justify-between">
        Frame
        <ui-select
            class="w-28 max-w-full"
            [items]="choices"
            [value]="selected().value"
            (valueChange)="selectFrame($event)"
        >
            <ui-select-trigger size="sm" aria-label="Frame">
                <ui-select-value />
            </ui-select-trigger>
            <ui-select-content [alignItemWithTrigger]="false" align="start">
                @for (option of choices; track option.value) {
                    <ui-select-item [value]="option.value">
                        {{ option.label }}
                    </ui-select-item>
                }
            </ui-select-content>
        </ui-select>
    </label>
    <ui-aspect-ratio [ratio]="selected().ratio" clip class="rounded-lg border">
        <div
            class="grid h-full place-content-center bg-gradient-to-br from-primary/20 via-muted to-accent text-center"
        >
            <div class="text-2xl font-semibold tabular-nums">
                {{ selected().label }}
            </div>
            <span class="text-xs text-muted-foreground">Preview</span>
        </div>
    </ui-aspect-ratio>
</div>
```

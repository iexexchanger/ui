# Aspect Ratio

Reserve space for content at a fixed width-to-height ratio.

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
    <label class="flex items-center justify-between gap-3 text-sm">
        Frame
        <select
            #frame
            class="rounded-md border bg-background px-2 py-1"
            (change)="selected.set(frame.selectedIndex)"
        >
            @for (choice of choices; track choice.title) {
                <option>{{ choice.title }}</option>
            }
        </select>
    </label>
    <ui-aspect-ratio [ratio]="choices[selected()].ratio" clip class="rounded-lg border">
        <div
            class="grid h-full place-content-center bg-gradient-to-br from-primary/20 via-muted to-accent text-center"
        >
            <div class="text-2xl font-semibold tabular-nums">
                {{ choices[selected()].title }}
            </div>
            <span class="text-xs text-muted-foreground">Preview</span>
        </div>
    </ui-aspect-ratio>
</div>
```

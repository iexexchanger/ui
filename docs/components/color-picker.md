# Color Picker

Choose a color from a palette, enter HEX, RGB, or HSL values, or open the system picker.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add color-picker` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add color-picker` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add color-picker` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add color-picker` | `bun install` |

Import from `@ui/components/color-picker`.

## Anatomy

- `input[uiColorPicker][type=color]` → [`UiColorPickerDirective`](../../packages/ui/components/color-picker/color-picker.directive.ts)
- `ui-color-picker` → [`UiColorPickerComponent`](../../packages/ui/components/color-picker/color-picker.component.ts)

## API

### UiColorPickerDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom utility classes for the native field. Override the default size and padding without adding a wrapper. |
| uiSize | input | import("@angular/core").InputSignal&lt;UiInputSize&gt; | Sets the field density independently of the native `size` attribute. Defaults to the nearest configured input size or `default`. For example, `uiSize="lg"` sets a 48 px height, while `[size]="30"` still sets the native width in characters and works with Angular Forms. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shorthand for marking an error with `invalid` or `[invalid]`. When enabled, sets `aria-invalid="true"` and applies error styles. |
| aria-invalid | input | import("@angular/core").InputSignal&lt;UiInputAriaInvalid \| null \| undefined&gt; | Native ARIA state, including `grammar` and `spelling`. Preserves static attributes and `[aria-invalid]` bindings during initialization. Direct `[attr.aria-invalid]` updates made later survive clearing `invalid`. Use this input for repeated writes of the same value, since identical native writes are indistinguishable. |

### UiColorPickerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | model | import("@angular/core").ModelSignal&lt;string&gt; | Value for two-way binding and standard Angular Forms adapters. External writes never echo as user selections. |
| touch | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | An output to emit when the user finishes interacting with the control, marking the field as touched. Emit this in response to the native `blur` event (when focus leaves the control), not `focus`. The `Field` directive listens to this output to update the field's touched status, which blur-based rules such as `debounce('blur')` rely on. |
| alpha | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Enables the opacity slider, alpha input, and eight-digit form value. When disabled, the swatch ignores any stored transparency. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the disabled status for the field. If implemented, the `Field` directive will automatically bind the disabled status from the bound field to this input. |
| readonly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the readonly status for the field. If implemented, the `Field` directive will automatically bind the readonly status from the bound field to this input. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | An input to receive the invalid status for the field. If implemented, the `Field` directive will automatically bind the invalid status from the bound field to this input. |
| name | input | import("@angular/core").InputSignal&lt;string&gt; | An input to receive the name for the field. If implemented, the `Field` directive will automatically bind the name from the bound field to this input. |
| swatches | input | import("@angular/core").InputSignal&lt;readonly string[]&gt; | Palette colors in display order. Excludes invalid values and duplicates after normalizing to the active hex length. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| labels | input | import("@angular/core").InputSignal&lt;Partial&lt;UiColorPickerLabels&gt;&gt; |  |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `End`, `Enter`, `Escape`, `Home`, `PageDown`, `PageUp`.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/color-picker-examples.component.ts) for imports, state, and event handlers.

```html
<div class="picker-examples">
    <div [class]="showDetails ? 'rounded-xl border bg-card p-3 shadow-xs' : ''">
        <ui-color-picker
            aria-label="Project color"
            [(value)]="projectColor"
            [alpha]="true"
            [swatches]="palette"
            [readonly]="state().readonly"
            [disabled]="state().disabled"
        />
    </div>
    @if (showDetails) {
        <ui-button-group aria-label="Picker state" class="mx-auto max-w-full">
            @for (mode of modes; track mode.label) {
                <button
                    uiButton
                    type="button"
                    size="sm"
                    [variant]="state() === mode ? 'secondary' : 'outline'"
                    [attr.aria-pressed]="state() === mode"
                    (click)="state.set(mode)"
                >
                    {{ mode.label }}
                </button>
            }
        </ui-button-group>

        <section class="sample-row" aria-label="In a popover">
            <div class="grid justify-items-start gap-2">
                <h3 class="text-sm font-medium">Label color</h3>
                <ui-badge variant="outline" [style.--label-color]="labelColor()">
                    <span
                        aria-hidden="true"
                        class="size-2 rounded-full bg-(--label-color) ring-1 ring-inset ring-foreground/10"
                    ></span>
                    Design
                </ui-badge>
            </div>
            <ui-popover>
                <button
                    uiButton
                    uiPopoverTrigger
                    type="button"
                    variant="outline"
                    [attr.aria-label]="'Change label color, ' + labelColor()"
                >
                    <span
                        aria-hidden="true"
                        class="size-4 rounded-sm ring-1 ring-inset ring-foreground/10"
                        [style.background-color]="labelColor()"
                    ></span>
                    <span dir="ltr" class="font-mono text-xs">{{ labelColor() }}</span>
                    <svg
                        class="demo-icon size-3.5 text-muted-foreground"
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                    >
                        <path d="m6 9 6 6 6-6" />
                    </svg>
                </button>
                <ui-popover-content
                    aria-label="Label color"
                    align="end"
                    class="w-80 rounded-xl p-3"
                    initialFocus="[data-slot=color-picker-hex]"
                    [bodyTemplate]="labelPanel"
                />
                <ng-template #labelPanel>
                    <ui-color-picker
                        aria-label="Design label"
                        [(value)]="labelColor"
                        [swatches]="palette"
                    />
                </ng-template>
            </ui-popover>
        </section>

        <section class="sample-row" aria-label="System picker">
            <div class="inline-flex items-center gap-2.5">
                <input
                    uiColorPicker
                    type="color"
                    id="system-accent-color"
                    list="color-picker-accents"
                    [formField]="fields.accent"
                />
                <span class="grid gap-0.5">
                    <label for="system-accent-color" class="font-medium">Accent color</label>
                    <output dir="ltr" class="font-mono text-xs text-muted-foreground">
                        {{ colors().accent }}
                    </output>
                </span>
            </div>
            <datalist id="color-picker-accents">
                @for (color of accents; track color) {
                    <option [value]="color"></option>
                }
            </datalist>
            <button
                uiButton
                variant="outline"
                type="button"
                size="sm"
                (click)="colors.set({ accent: initial })"
            >
                Restore color
            </button>
        </section>
    }
</div>
```

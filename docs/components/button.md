# Button

Trigger an action or style a link using size, variant, and state options.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add button` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add button` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add button` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add button` | `bun install` |

Import from `@ui/components/button`.

## Anatomy

- `button[uiButton], a[uiButton], div[uiButton], span[uiButton]` → [`UiButtonComponent`](../../packages/ui/components/button/button.component.ts)

## API

### UiButtonComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Applies classes, including sizing and corner radius, directly to the host element. |
| type | input | import("@angular/core").InputSignal&lt;"button" \| "submit" \| "reset"&gt; | Only an explicit `type="submit"` submits the form. |
| variant | input | import("@angular/core").InputSignal&lt;UiButtonVariant&gt; | Color variant. A scoped button default applies before the built-in default variant. |
| size | input | import("@angular/core").InputSignal&lt;UiButtonSize&gt; | Height of a text button or side length of a square icon button. Inherits the scoped size. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Blocks activation on every supported host element. |
| focusableWhenDisabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Keeps the disabled button focusable and in the tab order, for example while loading. Defaults to false unless configured for the current scope. |
| tabIndex | input | import("@angular/core").InputSignalWithTransform&lt;number \| null \| undefined, unknown&gt; | A binding overrides the static `tabindex`. An explicit `null` restores native tab order. |

## Keyboard interaction

Keys handled by this component family include `Enter`, `Space`.

## Example

Open `/foundations` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/button-examples.component.ts) for imports, state, and event handlers.

```html
<div
    class="grid grid-cols-1 items-start gap-6 rounded-lg bg-background p-4 text-foreground sm:grid-cols-2"
    [dir]="direction()"
    [class.dark]="dark()"
    data-example="button-showcase"
>
    <section class="example-stack min-w-0 sm:col-span-2">
        <h3 class="text-sm font-medium">Variants</h3>
        <div class="example-row" data-example="button-variants">
            @for (item of variants; track item.value) {
                <button uiButton [variant]="item.value" (click)="action.set(item.label)">
                    {{ item.label }}
                </button>
            }
        </div>
    </section>
    <section class="example-stack min-w-0 sm:col-span-2">
        <h3 class="text-sm font-medium">All sizes</h3>
        <div class="example-row" data-example="button-sizes">
            @for (item of sizes; track item.value) {
                <button uiButton variant="outline" [size]="item.value">
                    {{ item.label }}
                </button>
                <button
                    uiButton
                    variant="outline"
                    [size]="item.icon"
                    [attr.aria-label]="'Add, ' + item.label"
                >
                    <ui-icon [icon]="plus" />
                </button>
            }
        </div>
    </section>
    <section class="example-stack min-w-0 sm:col-span-2">
        <h3 class="text-sm font-medium">Icons in every size</h3>
        <div class="example-row" data-example="button-icon-sizes">
            @for (item of sizes; track item.value) {
                <button
                    uiButton
                    variant="outline"
                    [size]="item.value"
                    [attr.data-example-size]="item.value"
                >
                    <ui-icon [icon]="plus" data-icon="inline-start" />
                    {{ item.label }}
                    <ui-icon
                        [icon]="arrow"
                        data-icon="inline-end"
                        class="[&:dir(rtl)]:rotate-180"
                    />
                </button>
            }
        </div>
    </section>
    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Icons and rounded corners</h3>
        <div class="example-row" data-example="button-icons">
            <button uiButton variant="outline">
                <ui-icon [icon]="plus" data-icon="inline-start" />
                Create
            </button>
            <button uiButton variant="outline">
                Continue
                <ui-icon [icon]="arrow" data-icon="inline-end" class="[&:dir(rtl)]:rotate-180" />
            </button>
            <button uiButton class="rounded-full">
                Get Started
                <ui-icon [icon]="arrow" data-icon="inline-end" class="[&:dir(rtl)]:rotate-180" />
            </button>
        </div>
    </section>
    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Disabled and invalid states</h3>
        <div class="example-row">
            <button uiButton disabled>Disabled</button>
            <button uiButton variant="outline" disabled focusableWhenDisabled>
                Focusable when disabled
            </button>
            <button uiButton variant="outline" aria-invalid="true">Validation error</button>
        </div>
    </section>
    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Loading while preserving focus</h3>
        <button
            uiButton
            [disabled]="saving()"
            focusableWhenDisabled
            [attr.aria-busy]="saving()"
            aria-labelledby="button-demo-save-label"
            (click)="save()"
        >
            @if (saving()) {
                <ui-spinner size="sm" data-icon="inline-start" aria-hidden="true" />
            }
            <span id="button-demo-save-label">
                {{ saving() ? 'Saving…' : 'Save example' }}
            </span>
        </button>
    </section>
    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Links and other HTML elements</h3>
        <div class="example-row">
            <a [class]="linkClass" routerLink="/foundations" fragment="button-group-examples">
                Explore Button Group
            </a>
            <span uiButton variant="secondary" (click)="action.set('Span button activated')">
                Button on a span
            </span>
        </div>
    </section>
    <div class="example-row sm:col-span-2">
        <button
            uiButton
            variant="outline"
            size="sm"
            [attr.aria-pressed]="direction() === 'rtl'"
            (click)="toggleDirection()"
        >
            RTL buttons
        </button>
        <button
            uiButton
            variant="outline"
            size="sm"
            [attr.aria-pressed]="dark()"
            (click)="dark.set(!dark())"
        >
            Dark button theme
        </button>
        <p class="text-sm text-muted-foreground" aria-live="polite">{{ action() }}</p>
    </div>
</div>
```

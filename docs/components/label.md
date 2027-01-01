# Label

Give a form control a visible label.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add label` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add label` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add label` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add label` | `bun install` |

Import from `@ui/components/label`.

## Anatomy

- `label[uiLabel]` → [`UiLabelDirective`](../../packages/ui/components/label/label.directive.ts)

## API

### UiLabelDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom utilities override the default styles. Set `for`, `id`, `aria-*`, and event handlers directly on the native label. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/label-examples.component.ts) for imports, state, and event handlers.

```html
<div
    class="grid grid-cols-1 items-start gap-6 rounded-lg bg-background p-4 text-foreground sm:grid-cols-2"
    [dir]="direction()"
    [class.dark]="dark()"
    data-example="label-showcase"
>
    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Checkbox label</h3>
        <div class="flex items-center gap-2">
            <ui-checkbox id="label-demo-terms" [formField]="fields.terms" />
            <label uiLabel for="label-demo-terms">I accept the terms</label>
        </div>
        <p class="text-xs text-muted-foreground" data-example="label-terms-state">
            {{ model().terms ? 'Terms accepted' : 'Click the label or checkbox' }}
        </p>
    </section>

    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Field label and badge</h3>
        <div class="grid gap-3">
            <label uiLabel for="label-demo-email" class="flex-wrap">
                Email
                <ui-badge variant="secondary">Optional</ui-badge>
            </label>
            <input
                uiInput
                id="label-demo-email"
                type="email"
                autocomplete="email"
                class="h-9 rounded-md"
                placeholder="name@example.com"
                [formField]="fields.email"
            />
        </div>
    </section>

    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Disabled adjacent input</h3>
        <div class="flex items-center gap-2" data-example="label-peer">
            <input
                id="label-demo-peer"
                type="checkbox"
                class="peer size-4 shrink-0 accent-primary"
                [formField]="fields.peerConsent"
            />
            <label uiLabel for="label-demo-peer">Receive newsletters</label>
        </div>
    </section>

    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Disabled group</h3>
        <div
            class="group flex items-center gap-2"
            [attr.data-disabled]="fields.groupConsent().disabled()"
            data-example="label-group"
        >
            <ui-checkbox id="label-demo-group" [formField]="fields.groupConsent" />
            <label uiLabel for="label-demo-group">Event notifications</label>
        </div>
    </section>

    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Input inside a label</h3>
        <label uiLabel data-example="label-nested">
            <input
                type="checkbox"
                class="size-4 shrink-0 accent-primary"
                [formField]="fields.nestedConsent"
            />
            Remember selection
        </label>
    </section>

    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Right-to-left text</h3>
        <div class="flex items-center gap-2" dir="rtl" lang="ar" data-example="label-rtl">
            <ui-checkbox id="label-demo-rtl" [formField]="fields.rtlConsent" />
            <label uiLabel for="label-demo-rtl">أوافق على الشروط والأحكام</label>
        </div>
    </section>

    <div class="example-row min-w-0 sm:col-span-2">
        <button
            uiButton
            variant="outline"
            size="sm"
            [attr.aria-pressed]="locked()"
            (click)="toggleDisabled()"
        >
            {{ locked() ? 'Enable inputs' : 'Disable inputs' }}
        </button>
        <button
            uiButton
            variant="outline"
            size="sm"
            [attr.aria-pressed]="direction() === 'rtl'"
            (click)="toggleDirection()"
        >
            {{ direction() === 'rtl' ? 'Direction: RTL' : 'Direction: LTR' }}
        </button>
        <button
            uiButton
            variant="outline"
            size="sm"
            [attr.aria-pressed]="dark()"
            (click)="toggleTheme()"
        >
            {{ dark() ? 'Theme: dark' : 'Theme: light' }}
        </button>
    </div>
</div>
```

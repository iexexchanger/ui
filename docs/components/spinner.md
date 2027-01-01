# Spinner

Indicate that work is in progress when its duration is unknown.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add spinner` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add spinner` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add spinner` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add spinner` | `bun install` |

Import from `@ui/components/spinner`.

## Anatomy

- `ui-spinner` → [`UiSpinnerComponent`](../../packages/ui/components/spinner/spinner.component.ts)

## API

### UiSpinnerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| size | input | import("@angular/core").InputSignal&lt;UiSpinnerSize&gt; | Size and color of a standalone indicator. Host classes apply last so size-6, text-primary, and responsive utilities keep their expected precedence. |
| tone | input | import("@angular/core").InputSignal&lt;UiSpinnerTone&gt; | Selects a semantic color. Use current to inherit the surrounding text color or a `text-*` class to override the selected tone. |
| variant | input | import("@angular/core").InputSignal&lt;UiSpinnerVariant&gt; | Selects a circle, dots, bars, or pulse for indeterminate loading. A known percentage always uses a progress ring. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Applies classes to the root last and supports responsive utilities. On a standalone icon, `size-*` also resizes the nested SVG. |
| icon | input | import("@angular/core").InputSignal&lt;UiIcon&gt; | Defaults to Lucide. A custom UiIcon replaces the graphic while preserving spinner behavior. The template renders the SVG with `size-full` so a parent button's ordinary icon styles cannot override its size. The component never interprets arbitrary HTML. |
| value | input | import("@angular/core").InputSignalWithTransform&lt;number \| null, unknown&gt; | Determinate progress uses value and max unless percent takes precedence. With no percentage, a null value keeps the indicator indeterminate. |
| max | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Positive maximum for value. Invalid values fall back to 100 to prevent division by zero and invalid ARIA attributes. |
| percent | input | import("@angular/core").InputSignalWithTransform&lt;number \| null, unknown&gt; | An explicit percentage takes precedence over value and max and is clamped to 0–100. Pass null to calculate progress from value or show indeterminate loading when no value is available. |
| label | input | import("@angular/core").InputSignal&lt;string&gt; | Localized accessible label, visually hidden by default. A standard `aria-label` overrides it for this instance without changing the visible text. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Overrides the accessible name without changing the visible label. Decorative indicators omit both the name and the role. |
| decorative | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Hides a redundant indicator from screen readers, for example next to button text. The graphic and animation remain visible. |
| aria-hidden | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | The standard HTML attribute behaves like decorative. Angular's booleanAttribute keeps the string "false" from hiding content. |
| labelPosition | input | import("@angular/core").InputSignal&lt;UiSpinnerLabelPosition&gt; | Optional labels and numeric progress remain available for existing screens. In overlay mode, only the value inside the ring is visible. |
| showLabel | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shows label text outside the graphic without resizing the icon. In overlay mode, the label supplies only the accessible name. |
| showValue | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Displays a formatted value only for known progress. labelPosition places it beside or inside the ring. |
| valueFormatter | input | import("@angular/core").InputSignal&lt;UiSpinnerValueFormatter \| null&gt; | Formats normalized progress for both visible text and `aria-valuetext`. A shared computed signal avoids calling the formatter for each output. |
| showTrack | input | import("@angular/core").InputSignalWithTransform&lt;boolean \| null, unknown&gt; | By default, a rotating icon has no track and a progress ring does. An explicit true or false preserves the existing showTrack preference. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/foundations` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/spinner-examples.component.ts) for imports, state, and event handlers.

```html
<div [class.dark]="dark()" class="min-w-0 rounded-xl bg-background p-3 text-foreground sm:p-4">
    <div class="grid min-w-0 gap-8 md:grid-cols-2">
        <section class="space-y-3" data-example="spinner-basic">
            <h3 class="text-sm font-medium">Default indicator</h3>
            <ui-spinner />
            <p class="text-sm text-muted-foreground">
                16 px, inherited text color and continuous linear rotation.
            </p>
        </section>

        <section class="space-y-3" data-example="spinner-sizes">
            <h3 class="text-sm font-medium">Sizes</h3>
            <div class="flex flex-wrap items-center gap-5">
                @for (sizeClass of sizeClasses; track sizeClass) {
                    <ui-spinner [class]="sizeClass" [aria-label]="'Loading: ' + sizeClass" />
                }
            </div>
            <p class="text-xs text-muted-foreground">12 · 16 · 24 · 32 px</p>
        </section>

        <section class="space-y-3" data-example="spinner-button">
            <h3 class="text-sm font-medium">In buttons</h3>
            <div class="flex flex-wrap gap-3">
                <button uiButton disabled>
                    <ui-spinner decorative data-icon="inline-start" />
                    Sending
                </button>
                <button uiButton variant="outline" disabled>
                    Saving
                    <ui-spinner decorative data-icon="inline-end" />
                </button>
                <button uiButton variant="outline" size="icon" disabled aria-label="Loading">
                    <ui-spinner decorative />
                </button>
            </div>
            <div class="flex flex-wrap items-center gap-3">
                <button uiButton size="xs" variant="outline" disabled>
                    <ui-spinner size="xs" decorative data-icon="inline-start" />
                    Small
                </button>
                <button uiButton size="sm" variant="outline" disabled>
                    <ui-spinner class="size-3.5" decorative data-icon="inline-start" />
                    Compact
                </button>
                <button uiButton size="lg" variant="outline" disabled>
                    <ui-spinner decorative data-icon="inline-start" />
                    Large
                </button>
            </div>
        </section>

        <section class="space-y-3" data-example="spinner-badge">
            <h3 class="text-sm font-medium">In a Badge</h3>
            <div class="flex flex-wrap gap-3">
                <ui-badge>
                    <ui-spinner size="xs" decorative data-icon="inline-start" />
                    Sync
                </ui-badge>
                <ui-badge variant="secondary">
                    <ui-spinner size="xs" decorative data-icon="inline-start" />
                    Processing
                </ui-badge>
                <ui-badge variant="outline">
                    Loading
                    <ui-spinner size="xs" decorative data-icon="inline-end" />
                </ui-badge>
            </div>
        </section>

        <section class="space-y-3" data-example="spinner-input-group">
            <h3 class="text-sm font-medium">In an Input Group</h3>
            <ui-input-group>
                <input
                    uiInputGroupInput
                    placeholder="Search documents…"
                    aria-label="Search documents"
                />
                <ui-input-group-addon>
                    <ui-spinner label="Search documents" />
                </ui-input-group-addon>
            </ui-input-group>
            <ui-input-group>
                <input
                    uiInputGroupInput
                    value="September report"
                    aria-label="Document name"
                    readonly
                />
                <ui-input-group-addon align="inline-end">
                    <ui-spinner label="Saving document" />
                </ui-input-group-addon>
            </ui-input-group>
        </section>

        <section class="space-y-3" data-example="spinner-item">
            <h3 class="text-sm font-medium">Status row</h3>
            <div class="flex min-w-0 items-center gap-3 rounded-xl border p-4">
                <ui-spinner label="Report preparation" />
                <div class="min-w-0 space-y-1">
                    <p class="text-sm font-medium">Preparing your report</p>
                    <p class="text-xs text-muted-foreground">This may take a few seconds.</p>
                </div>
            </div>
        </section>

        <section class="space-y-3 md:col-span-2" data-example="spinner-empty">
            <h3 class="text-sm font-medium">In an Empty state</h3>
            <ui-empty class="rounded-xl border border-dashed">
                <ui-empty-header>
                    <ui-empty-media variant="icon">
                        <ui-spinner class="size-6" label="File processing" />
                    </ui-empty-media>
                    <ui-empty-title>Processing files</ui-empty-title>
                    <ui-empty-description>
                        Please wait while we prepare your documents.
                    </ui-empty-description>
                </ui-empty-header>
            </ui-empty>
        </section>

        <section class="space-y-3" data-example="spinner-custom">
            <h3 class="text-sm font-medium">Icon and color</h3>
            <div class="flex flex-wrap items-center gap-5">
                <ui-spinner [icon]="refreshIcon" label="Updating" />
                <ui-spinner class="size-6 text-primary" label="Loading the main section" />
                <ui-spinner tone="muted" label="Background loading" />
                <ui-spinner tone="destructive" label="Retry" />
            </div>
        </section>

        <section class="space-y-3" data-example="spinner-rtl" dir="rtl">
            <h3 class="text-sm font-medium">Right to left</h3>
            <div class="flex flex-wrap gap-3">
                <button uiButton disabled>
                    <ui-spinner decorative data-icon="inline-start" />
                    جارٍ التحميل
                </button>
                <ui-badge variant="outline">
                    <ui-spinner size="xs" decorative data-icon="inline-start" />
                    تحديث
                </ui-badge>
            </div>
        </section>

        <section class="space-y-3" data-example="spinner-progress">
            <h3 class="text-sm font-medium">Measurable progress</h3>
            <div class="flex flex-wrap items-center gap-5">
                <ui-spinner size="xl" [percent]="progress()" showValue label="Report upload" />
                <ui-spinner
                    size="2xl"
                    [percent]="progress()"
                    labelPosition="overlay"
                    showValue
                    label="Processing report"
                />
            </div>
            <div class="flex flex-wrap gap-2">
                <button uiButton variant="outline" (click)="advanceProgress()">+25%</button>
                <button uiButton variant="ghost" (click)="progress.set(0)">Reset</button>
            </div>
        </section>

        <section class="space-y-3" data-example="spinner-additional">
            <h3 class="text-sm font-medium">Additional variants</h3>
            <div class="flex flex-wrap items-center gap-5">
                <ui-spinner variant="dots" size="lg" label="Loading" />
                <ui-spinner variant="bars" size="lg" label="Sync" />
                <ui-spinner variant="pulse" label="Waiting" />
                <ui-spinner size="lg" showLabel label="Saving…" />
            </div>
        </section>
    </div>
    <div class="mt-6 flex flex-wrap gap-3 border-t pt-4">
        <button uiToggle variant="outline" [(pressed)]="dark">Dark theme</button>
        <p class="self-center text-xs text-muted-foreground">
            The system reduced-motion setting disables animation.
        </p>
    </div>
</div>
```

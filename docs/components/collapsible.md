# Collapsible

Let users expand or collapse a single section.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add collapsible` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add collapsible` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add collapsible` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add collapsible` | `bun install` |

Import from `@ui/components/collapsible`.

## Anatomy

- `ui-collapsible, [uiCollapsible]` → [`UiCollapsibleComponent`](../../packages/ui/components/collapsible/collapsible.component.ts)
- `[uiCollapsibleTrigger]` → [`UiCollapsibleTriggerDirective`](../../packages/ui/components/collapsible/collapsible-trigger.directive.ts)
- `ui-collapsible-content, [uiCollapsibleContent]` → [`UiCollapsibleContentComponent`](../../packages/ui/components/collapsible/collapsible-content.component.ts)

## API

### UiCollapsibleComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| defaultOpen | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| open | input | import("@angular/core").InputSignal&lt;boolean \| null&gt; |  |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| openChange | output | import("@angular/core").OutputEmitterRef&lt;boolean&gt; |  |
| openChangeDetails | output | import("@angular/core").OutputEmitterRef&lt;UiCollapsibleChangeEvent&gt; |  |

### UiCollapsibleTriggerDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |

### UiCollapsibleContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| keepMounted | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |
| hiddenUntilFound | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |

## Keyboard interaction

Keys handled by this component family include `Enter`, `Space`.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/collapsible-examples.component.ts) for imports, state, and event handlers.

```html
<div
    class="collapsible-layout min-w-0 bg-background text-foreground"
    [attr.dir]="direction()"
    [class.dark]="dark()"
    data-example="collapsible-showcase"
>
    <section class="variant">
        <h3>Basic</h3>
        <div class="sample">
            <ui-collapsible class="w-full rounded-md data-open:bg-muted">
                <button
                    uiButton
                    uiCollapsibleTrigger
                    type="button"
                    variant="ghost"
                    class="w-full justify-between"
                >
                    Product details
                    <ui-icon
                        [icon]="icons.down"
                        aria-hidden="true"
                        class="transition-transform group-data-panel-open/button:rotate-180 motion-reduce:transition-none"
                    />
                </button>
                <ui-collapsible-content class="grid gap-2 px-3 pb-3 text-sm">
                    <p>Wireless headphones with active noise cancellation.</p>
                    <ui-collapsible>
                        <button uiButton uiCollapsibleTrigger type="button" size="xs">
                            Learn More
                        </button>
                        <ui-collapsible-content class="pt-2 text-muted-foreground">
                            Up to 30 hours of battery life.
                        </ui-collapsible-content>
                    </ui-collapsible>
                </ui-collapsible-content>
            </ui-collapsible>
        </div>
    </section>

    <section class="variant">
        <h3>Settings Panel</h3>
        <div class="sample grid gap-3">
            <div>
                <h4 class="text-sm font-semibold">Radius</h4>
                <p class="text-sm text-muted-foreground">Set the corner radius of the element.</p>
            </div>
            <ui-collapsible [(open)]="settingsOpen" class="flex min-w-0 items-start gap-2">
                <!-- Keep the two corners paired until each field would be too narrow to edit. -->
                <div
                    class="grid min-w-0 flex-1 grid-cols-[repeat(auto-fit,minmax(min(100%,max(40%,3.25rem)),1fr))] gap-2"
                >
                    <input
                        uiInput
                        aria-label="Top left"
                        type="number"
                        class="h-8 min-w-0 px-2 text-sm"
                        [formField]="radiusFields.topLeft"
                    />
                    <input
                        uiInput
                        aria-label="Top right"
                        type="number"
                        class="h-8 min-w-0 px-2 text-sm"
                        [formField]="radiusFields.topRight"
                    />
                    <ui-collapsible-content
                        class="col-span-full grid min-w-0 grid-cols-subgrid gap-2"
                        keepMounted
                    >
                        <input
                            uiInput
                            aria-label="Bottom left"
                            type="number"
                            class="h-8 min-w-0 px-2 text-sm"
                            [formField]="radiusFields.bottomLeft"
                        />
                        <input
                            uiInput
                            aria-label="Bottom right"
                            type="number"
                            class="h-8 min-w-0 px-2 text-sm"
                            [formField]="radiusFields.bottomRight"
                        />
                    </ui-collapsible-content>
                </div>
                <button
                    uiButton
                    uiCollapsibleTrigger
                    type="button"
                    variant="outline"
                    size="icon"
                    class="size-8"
                    aria-label="Custom corner radius"
                >
                    <ui-icon
                        [icon]="settingsOpen() ? icons.minimize : icons.maximize"
                        aria-hidden="true"
                    />
                </button>
            </ui-collapsible>
        </div>
    </section>

    <section class="variant file-tree">
        <h3>File Tree</h3>
        <div class="sample">
            <iex-collapsible-file-tree />
        </div>
    </section>

    <section class="variant">
        <h3>RTL</h3>
        <div class="sample grid grid-cols-1 gap-4">
            <label uiLabel class="flex-wrap justify-between">
                Order language
                <ui-select
                    class="w-36 max-w-full"
                    [items]="languages"
                    [value]="translation().code"
                    (valueChange)="chooseLanguage($event)"
                >
                    <ui-select-trigger size="sm" aria-label="Order language">
                        <ui-select-value [attr.lang]="translation().code" />
                    </ui-select-trigger>
                    <ui-select-content [alignItemWithTrigger]="false" align="start">
                        @for (option of languages; track option.value) {
                            <ui-select-item [value]="option.value" [attr.lang]="option.value">
                                {{ option.label }}
                            </ui-select-item>
                        }
                    </ui-select-content>
                </ui-select>
            </label>
            @let text = translation();
            <iex-collapsible-preview
                [labels]="text"
                [attr.dir]="text.direction"
                [attr.lang]="text.code"
                data-example="collapsible-order"
            />
        </div>
    </section>

    <section class="variant">
        <h3>Animation</h3>
        <div class="sample grid gap-3">
            <ui-collapsible data-example="collapsible-animated">
                <button
                    uiButton
                    uiCollapsibleTrigger
                    variant="outline"
                    class="w-full justify-between"
                >
                    Animated disclosure
                    <ui-icon
                        [icon]="icons.down"
                        class="transition-transform group-data-panel-open/button:rotate-180 motion-reduce:transition-none"
                    />
                </button>
                <ui-collapsible-content class="ui-collapsible-animated">
                    <div class="pt-3">
                        <div class="grid gap-3 rounded-lg border p-4 text-sm">
                            <p>
                                Additional details and actions are available in the expanded panel.
                            </p>
                            @for (row of rows(); track row) {
                                <p class="rounded bg-muted px-3 py-2">Additional row {{ row }}</p>
                            }
                            <div class="flex flex-wrap gap-2">
                                <button uiButton size="sm" variant="secondary" (click)="addRow()">
                                    Add row
                                </button>
                                <button
                                    uiButton
                                    size="sm"
                                    variant="outline"
                                    [disabled]="rows().length === 0"
                                    (click)="removeRow()"
                                >
                                    Remove row
                                </button>
                            </div>
                        </div>
                    </div>
                </ui-collapsible-content>
            </ui-collapsible>
        </div>
    </section>

    <section class="variant">
        <h3>Content lifecycle</h3>
        <div class="sample grid gap-3">
            <ui-collapsible>
                <button
                    uiButton
                    uiCollapsibleTrigger
                    variant="outline"
                    class="h-auto min-h-8 max-w-full whitespace-normal py-1"
                >
                    Preserve entered text
                </button>
                <ui-collapsible-content keepMounted class="pt-3">
                    <ng-template>
                        <label uiLabel for="collapse-kept-note" class="mb-2">Note</label>
                        <input
                            uiInput
                            id="collapse-kept-note"
                            placeholder="Text is preserved after closing"
                        />
                    </ng-template>
                </ui-collapsible-content>
            </ui-collapsible>
            <ui-collapsible>
                <button
                    uiButton
                    uiCollapsibleTrigger
                    variant="outline"
                    class="h-auto min-h-8 max-w-full whitespace-normal py-1"
                >
                    Recreate content
                </button>
                <ui-collapsible-content class="pt-3">
                    <ng-template>
                        <label uiLabel for="collapse-lazy-note" class="mb-2">Temporary note</label>
                        <input
                            uiInput
                            id="collapse-lazy-note"
                            placeholder="A new input on every open"
                        />
                    </ng-template>
                </ui-collapsible-content>
            </ui-collapsible>
        </div>
    </section>

    <section class="variant">
        <h3>Find in page</h3>
        <div class="sample grid gap-3">
            <ui-collapsible>
                <button uiButton uiCollapsibleTrigger variant="outline">Archived record</button>
                <ui-collapsible-content hiddenUntilFound class="text-sm">
                    <p class="pt-3">Azure orbit is the archived project.</p>
                </ui-collapsible-content>
            </ui-collapsible>
            <p class="text-xs text-muted-foreground">
                Use find in page to locate “Azure” inside the archived project.
            </p>
        </div>
    </section>

    <section class="variant">
        <h3>Disabled and guarded states</h3>
        <div class="sample grid gap-3">
            <ui-collapsible disabled>
                <button uiButton uiCollapsibleTrigger variant="outline">Disabled disclosure</button>
                <ui-collapsible-content>Unavailable content</ui-collapsible-content>
            </ui-collapsible>
            <ui-collapsible (openChangeDetails)="guardClose($event)">
                <button uiButton uiCollapsibleTrigger variant="outline">
                    Protected disclosure
                </button>
                <ui-collapsible-content class="pt-3 text-sm">
                    Closing can be prevented while the user is editing a form.
                </ui-collapsible-content>
            </ui-collapsible>
            <div class="flex flex-wrap gap-2">
                <button
                    uiButton
                    variant="secondary"
                    size="sm"
                    (click)="toggleCloseGuard()"
                    [attr.aria-pressed]="preventClose()"
                >
                    Prevent closing
                </button>
                <button
                    uiButton
                    variant="outline"
                    size="sm"
                    (click)="toggleTheme()"
                    [attr.aria-pressed]="dark()"
                >
                    Dark Collapsible theme
                </button>
                <button
                    uiButton
                    variant="outline"
                    size="sm"
                    (click)="toggleDirection()"
                    [attr.aria-pressed]="direction() === 'rtl'"
                >
                    RTL Collapsible
                </button>
            </div>
            <p role="status" class="text-xs text-muted-foreground">{{ guardMessage() }}</p>
        </div>
    </section>
</div>
```

# Toggle

Switch a button between pressed and unpressed states.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add toggle` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add toggle` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add toggle` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add toggle` | `bun install` |

Import from `@ui/components/toggle`.

## Anatomy

- `button[uiToggle]` → [`UiToggleComponent`](../../packages/ui/components/toggle/toggle.component.ts)

## API

### UiToggleComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| variant | input | import("@angular/core").InputSignal&lt;UiToggleVariant&gt; | Appearance and sizing. Custom classes apply directly to the button. |
| size | input | import("@angular/core").InputSignal&lt;UiToggleSize&gt; | Sets the height to 28, 32, or 36 px and scales icons accordingly. The button keeps its dimensions when the pressed state changes. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Applies additional classes to the button. Custom utilities take precedence when `cn` resolves conflicts. |
| pressed | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Boolean model for two-way signal binding and classic forms. The initial `defaultPressed` applies only when no external value is supplied. |
| defaultPressed | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Initial selection for standalone use, read once at creation. An explicit `pressed` or form value takes precedence, including `false`. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Combines the caller's disabled setting with the form state. A disabled native button leaves the tab order and ignores activation. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Enables error styling and `aria-invalid` without changing the model value. When present, `uiFormControl` supplies the form's error state. |
| pressedChangeDetails | output | import("@angular/core").OutputEmitterRef&lt;UiToggleChangeEvent&gt; | Request emitted before writing a new value. Call `cancel()` to keep the previous state. Programmatic form writes bypass this user request. |
| touched | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Marks the control touched on blur. Each blur after a form reset invokes the callback again, preserving subsequent changes with `updateOn: 'blur'`. |
| touch | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | Reports each completed interaction separately from the boolean `touched` flag. Form rules that run on blur require repeated notifications. |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Forwards the ID and ARIA labels to the focusable button. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Primary accessible label for an icon-only toggle. Describe the action and keep the label stable as `aria-pressed` changes. |
| aria-labelledby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Names the button using existing text elements. Separate multiple IDs with spaces as required by ARIA. |
| aria-describedby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Combines additional description IDs with form metadata. The shared `mergeIds` helper removes duplicates. |
| aria-invalid | input | import("@angular/core").InputSignal&lt;UiToggleAriaInvalid \| null&gt; | Accepts native error states, including `grammar` and `spelling`. An explicit `invalid` state or form error takes precedence and sets the value to `true`. |

## Keyboard interaction

Keys handled by this component family include `Enter`, `Space`.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/toggle-examples.component.ts) for imports, state, and event handlers.

```html
<div [class.dark]="dark()" class="min-w-0 rounded-xl bg-background p-3 text-foreground sm:p-4">
    <div class="grid min-w-0 gap-8 md:grid-cols-2">
        <section class="space-y-3" data-example="toggle-basic">
            <h3 class="text-sm font-medium">Formatting</h3>
            <div class="flex flex-wrap gap-2">
                <button uiToggle aria-label="Bold"><ui-icon [icon]="boldIcon" /></button>
                <button uiToggle aria-label="Italic">
                    <ui-icon [icon]="italicIcon" />
                </button>
                <button uiToggle aria-label="Underlined">
                    <ui-icon [icon]="underlineIcon" />
                </button>
            </div>
        </section>

        <section class="space-y-3" data-example="toggle-outline">
            <h3 class="text-sm font-medium">Outline variant</h3>
            <div class="flex flex-wrap gap-2">
                <button uiToggle variant="outline" aria-label="Outlined bold">
                    <ui-icon [icon]="boldIcon" />
                </button>
                <button uiToggle variant="outline" aria-label="Outlined italic">
                    <ui-icon [icon]="italicIcon" />
                </button>
                <button uiToggle variant="outline" aria-label="Outlined underline">
                    <ui-icon [icon]="underlineIcon" />
                </button>
            </div>
        </section>

        <section class="space-y-3" data-example="toggle-text">
            <h3 class="text-sm font-medium">Icon and text</h3>
            <div class="flex flex-wrap gap-2">
                <button uiToggle variant="outline">
                    <ui-icon [icon]="italicIcon" data-icon="inline-start" />
                    Italic
                </button>
                <button uiToggle variant="outline">
                    Underline
                    <ui-icon [icon]="underlineIcon" data-icon="inline-end" />
                </button>
                <button uiToggle variant="outline">Text</button>
            </div>
        </section>

        <section class="space-y-3" data-example="toggle-sizes">
            <h3 class="text-sm font-medium">Sizes</h3>
            <div class="flex flex-wrap items-center gap-3">
                @for (size of sizes; track size) {
                    <button
                        uiToggle
                        variant="outline"
                        [size]="size"
                        [aria-label]="'Italic: ' + size"
                    >
                        <ui-icon [icon]="italicIcon" />
                    </button>
                }
            </div>
            <p class="text-xs text-muted-foreground">sm · default · lg</p>
        </section>

        <section class="space-y-3" data-example="toggle-bookmark">
            <h3 class="text-sm font-medium">Bookmark</h3>
            <button
                uiToggle
                variant="outline"
                [(pressed)]="bookmarked"
                class="gap-2 data-[state=on]:bg-transparent data-[state=on]:text-blue-500 data-[state=on]:hover:bg-muted"
            >
                <ui-icon [icon]="bookmarkIcon" data-icon="inline-start" />
                {{ bookmarked() ? 'Bookmarked' : 'Save' }}
            </button>
            <p class="text-sm text-muted-foreground">
                {{ bookmarked() ? 'Page saved.' : 'The page has not been saved yet.' }}
            </p>
        </section>

        <section class="space-y-3" data-example="toggle-states">
            <h3 class="text-sm font-medium">Disabled and invalid states</h3>
            <div class="flex flex-wrap gap-2">
                <button uiToggle disabled aria-label="Disabled italic">
                    <ui-icon [icon]="italicIcon" />
                </button>
                <button
                    uiToggle
                    variant="outline"
                    disabled
                    defaultPressed
                    aria-label="Disabled bookmark"
                >
                    <ui-icon [icon]="bookmarkIcon" />
                </button>
                <button uiToggle variant="outline" aria-invalid="true">Invalid</button>
            </div>
        </section>

        <section class="space-y-3 md:col-span-2" data-example="toggle-button-sizes">
            <h3 class="text-sm font-medium">Matches the Button height</h3>
            <div class="grid gap-4 sm:grid-cols-3">
                @for (size of sizes; track size) {
                    <div class="space-y-2 rounded-lg border p-3">
                        <p class="text-xs text-muted-foreground">{{ size }}</p>
                        <div class="flex flex-wrap items-center gap-2">
                            <button uiButton variant="outline" [size]="size">Text</button>
                            <button uiToggle variant="outline" [size]="size">Text</button>
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                            <button
                                uiButton
                                variant="outline"
                                [size]="
                                    size === 'default'
                                        ? 'icon'
                                        : size === 'sm'
                                          ? 'icon-sm'
                                          : 'icon-lg'
                                "
                                aria-label="Italic: button"
                            >
                                <ui-icon [icon]="italicIcon" />
                            </button>
                            <button
                                uiToggle
                                variant="outline"
                                [size]="size"
                                aria-label="Italic: toggle"
                            >
                                <ui-icon [icon]="italicIcon" />
                            </button>
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                            <button uiButton variant="outline" [size]="size">
                                <ui-icon [icon]="italicIcon" data-icon="inline-start" />
                                Italic
                            </button>
                            <button uiToggle variant="outline" [size]="size">
                                <ui-icon [icon]="italicIcon" data-icon="inline-start" />
                                Italic
                            </button>
                        </div>
                    </div>
                }
            </div>
        </section>

        <section class="space-y-3" data-example="toggle-forms">
            <h3 class="text-sm font-medium">Angular Forms</h3>
            <div class="flex flex-wrap gap-2">
                <button uiToggle variant="outline" [formControl]="favorite">Favorites</button>
                <button uiToggle variant="outline" [formField]="fields.pinned">Pin</button>
                <button uiButton variant="ghost" (click)="resetForms()">Reset</button>
            </div>
            <p class="text-sm text-muted-foreground">
                Favorite: {{ favorite.value ? 'yes' : 'no' }}. Pinned:
                {{ preferences().pinned ? 'yes' : 'no' }}.
            </p>
        </section>

        <section class="space-y-3" data-example="toggle-cancel">
            <h3 class="text-sm font-medium">Change canceled</h3>
            <button
                uiToggle
                variant="outline"
                defaultPressed
                (pressedChangeDetails)="keepPinned($event)"
            >
                <ui-icon [icon]="bookmarkIcon" data-icon="inline-start" />
                Required bookmark
            </button>
            <p class="text-sm text-muted-foreground" role="status">
                {{ cancellationMessage() }}
            </p>
        </section>

        <section class="space-y-3" data-example="toggle-rtl" dir="rtl">
            <h3 class="text-sm font-medium">Right to left</h3>
            <button uiToggle variant="outline">
                <ui-icon [icon]="bookmarkIcon" data-icon="inline-start" />
                حفظ
            </button>
        </section>
    </div>
    <div class="mt-6 flex flex-wrap gap-3 border-t pt-4">
        <button uiToggle variant="outline" [(pressed)]="dark">Dark theme</button>
        <p class="self-center text-xs text-muted-foreground">
            Tab to focus. Enter or Space to toggle.
        </p>
    </div>
</div>
```

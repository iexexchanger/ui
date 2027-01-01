# Stepper

Show the steps in a process and highlight the current one.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add stepper` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add stepper` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add stepper` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add stepper` | `bun install` |

Import from `@ui/components/stepper`.

## Anatomy

- `ui-stepper` → [`UiStepperComponent`](../../packages/ui/components/stepper/stepper.component.ts)
- `ui-stepper-description` → [`UiStepperDescriptionComponent`](../../packages/ui/components/stepper/stepper-description.component.ts)
- `ui-stepper-title` → [`UiStepperTitleComponent`](../../packages/ui/components/stepper/stepper-title.component.ts)
- `ui-stepper-item` → [`UiStepperItemComponent`](../../packages/ui/components/stepper/stepper-item.component.ts)
- `ui-stepper-trigger` → [`UiStepperTriggerComponent`](../../packages/ui/components/stepper/stepper-trigger.component.ts)
- `ui-stepper-indicator` → [`UiStepperIndicatorComponent`](../../packages/ui/components/stepper/stepper-indicator.component.ts)
- `ui-stepper-separator` → [`UiStepperSeparatorComponent`](../../packages/ui/components/stepper/stepper-separator.component.ts)

## API

### UiStepperComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| defaultValue | input | import("@angular/core").InputSignal&lt;number&gt; | Initial selection. |
| compactBelow | input | import("@angular/core").InputSignal&lt;number&gt; | Collapse inactive labels when columns are narrower than the requested CSS pixel width. Zero disables the compact layout. Step buttons and accessible names stay available. |
| value | model | import("@angular/core").ModelSignal&lt;number \| null&gt; | Currently active step. |
| orientation | input | import("@angular/core").InputSignal&lt;UiStepperOrientation&gt; | Layout direction of the stepper. |
| linear | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether navigation is linear. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiStepperDescriptionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes apply to the visible text. |

### UiStepperTitleComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes apply to the visible text. |

### UiStepperItemComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| step | input | import("@angular/core").InputSignal&lt;number&gt; | Step number. |
| completed | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether the step is complete. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether the step is disabled. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiStepperTriggerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes provided by the caller. |

### UiStepperIndicatorComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes apply directly to the indicator. |

### UiStepperSeparatorComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes apply directly to the connector. |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `End`, `Enter`, `Home`, `Space`.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/stepper-examples.component.ts) for imports, state, and event handlers.

```html
<div class="workspace-demo grid min-w-0 w-full gap-5 text-sm">
    <div class="flex flex-wrap items-center justify-between gap-2">
        <strong class="text-base font-semibold tracking-tight">New workspace</strong>
        @if (!finished()) {
            <div
                class="flex gap-0.5 rounded-lg bg-muted p-0.5"
                role="group"
                aria-label="Step layout"
            >
                @for (layout of layouts; track layout.value) {
                    <button
                        type="button"
                        class="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs"
                        [attr.aria-label]="layout.label"
                        [attr.title]="layout.label"
                        [attr.aria-pressed]="orientation() === layout.value"
                        (click)="orientation.set(layout.value)"
                    >
                        <svg
                            class="size-4"
                            [class.rotate-90]="layout.value === 'vertical'"
                            viewBox="0 0 20 20"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.5"
                            aria-hidden="true"
                        >
                            <circle cx="4" cy="10" r="2.5" />
                            <path d="M6.5 10h7" />
                            <circle cx="16" cy="10" r="2.5" />
                        </svg>
                        <span class="layout-label">{{ layout.label }}</span>
                    </button>
                }
            </div>
        }
    </div>

    @if (finished()) {
        <p
            role="status"
            class="flex min-h-32 flex-col items-center justify-center gap-3 text-center font-medium [overflow-wrap:anywhere]"
        >
            <svg
                aria-hidden="true"
                class="size-9 rounded-full bg-primary p-2 text-primary-foreground"
                viewBox="0 0 16 16"
                fill="none"
            >
                <path
                    d="m3 8 3.25 3.25L13 4.5"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                />
            </svg>
            <span dir="auto">{{ workspaceName().trim() }} is ready.</span>
        </p>
    } @else {
        <div
            class="workspace-layout grid min-w-0 gap-5"
            [class.vertical]="orientation() === 'vertical'"
        >
            <ui-stepper
                [orientation]="orientation()"
                [value]="step()"
                (valueChange)="step.set($event ?? 1)"
                aria-label="Workspace setup"
            >
                @for (entry of steps; track entry.title; let index = $index) {
                    <ui-stepper-item [step]="index + 1" [disabled]="index > 0 && missingName()">
                        <label class="workspace-step">
                            <ui-stepper-indicator aria-hidden="true" />
                            <span class="step-copy">
                                <ui-stepper-trigger [class]="'min-h-0 px-0'">
                                    <ui-stepper-title>
                                        {{ entry.title }}
                                    </ui-stepper-title>
                                </ui-stepper-trigger>
                                <ui-stepper-description>
                                    {{ entry.description }}
                                </ui-stepper-description>
                            </span>
                        </label>
                        @if (!$last) {
                            <ui-stepper-separator />
                        }
                    </ui-stepper-item>
                }
            </ui-stepper>

            <div class="workspace-fields grid min-w-0 content-center gap-2 border-t pt-5">
                @switch (step()) {
                    @case (1) {
                        <label class="grid min-w-0 gap-2 font-medium">
                            Workspace name
                            <input
                                uiInput
                                #name
                                type="text"
                                required
                                maxlength="48"
                                class="font-normal"
                                placeholder="Enter a name"
                                [value]="workspaceName()"
                                (input)="workspaceName.set(name.value)"
                            />
                        </label>
                    }
                    @case (2) {
                        <label uiLabel class="grid min-w-0 gap-2">
                            Default access
                            <ui-select
                                class="w-full max-w-full"
                                [items]="accessOptions"
                                [value]="defaultAccess()"
                                (valueChange)="chooseAccess($event)"
                            >
                                <ui-select-trigger size="default" aria-label="Default access">
                                    <ui-select-value />
                                </ui-select-trigger>
                                <ui-select-content [alignItemWithTrigger]="false" align="start">
                                    @for (option of accessOptions; track option.value) {
                                        <ui-select-item [value]="option.value">
                                            {{ option.label }}
                                        </ui-select-item>
                                    }
                                </ui-select-content>
                            </ui-select>
                        </label>
                    }
                    @case (3) {
                        <dl
                            class="grid min-h-17 min-w-0 content-center gap-2 [overflow-wrap:anywhere]"
                        >
                            <div class="flex flex-wrap items-baseline justify-between gap-x-3">
                                <dt class="text-muted-foreground">Workspace</dt>
                                <dd dir="auto" class="font-medium">
                                    {{ workspaceName().trim() }}
                                </dd>
                            </div>
                            <div class="flex flex-wrap items-baseline justify-between gap-x-3">
                                <dt class="text-muted-foreground">Access</dt>
                                <dd class="font-medium">{{ defaultAccess() }}</dd>
                            </div>
                        </dl>
                    }
                }
            </div>
        </div>
    }

    <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-xs tabular-nums text-muted-foreground" role="status">
            @if (!finished()) {
                Step {{ step() }} of {{ steps.length }}
            }
        </span>
        <div class="flex items-center gap-2">
            @if (!finished()) {
                <button
                    uiButton
                    type="button"
                    size="sm"
                    variant="outline"
                    [disabled]="step() === 1"
                    (click)="stepper()?.prevStep()"
                >
                    Back
                </button>
            }
            <button
                uiButton
                type="button"
                size="sm"
                class="min-w-18"
                [disabled]="missingName()"
                (click)="advance()"
            >
                @if (finished()) {
                    Start over
                } @else if (step() === steps.length) {
                    Finish
                } @else {
                    Next
                    <svg
                        aria-hidden="true"
                        class="size-3.5 rtl:-scale-x-100"
                        viewBox="0 0 16 16"
                        fill="none"
                    >
                        <path
                            d="M3 8h10M8 3l5 5-5 5"
                            stroke="currentColor"
                            stroke-width="1.5"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                        />
                    </svg>
                }
            </button>
        </div>
    </div>
</div>
```

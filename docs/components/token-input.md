# Token Input

Turn typed values into a collection of editable tags.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add token-input` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add token-input` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add token-input` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add token-input` | `bun install` |

Import from `@ui/components/token-input`.

## Anatomy

- `ui-token-input` → [`UiTokenInputComponent`](../../packages/ui/components/token-input/token-input.component.ts)

## API

### UiTokenInputComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | model | import("@angular/core").ModelSignal&lt;string[]&gt; | Confirmed strings. Updates never mutate the caller's array. |
| id | input | import("@angular/core").InputSignal&lt;string \| null&gt; | ID of the inner editor for an external label. |
| name | input | import("@angular/core").InputSignal&lt;string&gt; | Name for repeated `FormData` fields. An empty string omits them from submission. |
| form | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Owner form ID when the editor sits outside the form. |
| addOnBlur | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Commits the draft before focus leaves the entire group. |
| invalid | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Error state. With `uiFormControl`, the adapter determines when to display errors. |
| aria-labelledby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | IDs of external labels for the editor. |
| aria-describedby | input | import("@angular/core").InputSignal&lt;string \| null&gt; | IDs of instructions and field requirements. |
| aria-label | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Accessible name when no visible label is available. |
| placeholder | input | import("@angular/core").InputSignal&lt;string&gt; | Placeholder for the empty editor. |
| removeLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Text preceding the token value in the remove button's accessible name. |
| required | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Requires at least one confirmed value. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Excludes all associated tokens from native submission. |
| readonly | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Prevents edits while preserving focus and submission of confirmed tokens. |
| separators | input | import("@angular/core").InputSignal&lt;string&gt; | Separators for typed and pasted text. Enter and line breaks always work. |
| allowDuplicates | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Allows duplicate tokens. Matching is case-sensitive by default. |
| maxTokens | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Maximum token count. Changing the limit never truncates external values. |
| rejected | output | import("@angular/core").OutputEmitterRef&lt;UiTokenInputRejection&gt; | Reports rejected strings once per paste or commit. |
| uiSize | input | import("@angular/core").InputSignal&lt;UiInputSize&gt; | Density from the shared field size scale. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Styling utilities for the container. |

## Keyboard interaction

Keys handled by this component family include `Backspace`, `Enter`, `Escape`.

## Example

Open `/forms` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/token-input-examples.component.ts) for imports, state, and event handlers.

```html
<form class="grid w-full min-w-0 gap-3 text-sm">
    <div class="flex items-center justify-between gap-2">
        <label for="token-input-topics" class="font-medium">Topics</label>
        <output
            dir="ltr"
            class="text-muted-foreground tabular-nums"
            [textContent]="topics().length + ' / 5'"
        ></output>
    </div>
    <ui-token-input
        id="token-input-topics"
        name="topic"
        [(value)]="topics"
        maxTokens="5"
        aria-describedby="token-input-help"
        placeholder="Add a topic"
        removeLabel="Remove"
    />
    <p id="token-input-help" dir="auto" class="text-muted-foreground">
        Press Enter or comma to add a topic. Backspace removes the last topic when the field is
        empty.
    </p>
    <button
        type="reset"
        class="justify-self-start text-primary underline underline-offset-4 pointer-coarse:min-h-11"
    >
        Reset topics
    </button>
</form>
```

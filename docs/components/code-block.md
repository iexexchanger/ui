# Code Block

Display formatted source code with a copy action.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add code-block` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add code-block` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add code-block` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add code-block` | `bun install` |

Import from `@ui/components/code-block`.

## Anatomy

- `[uiCodeBlockHeader]` → [`UiCodeBlockHeaderDirective`](../../packages/ui/components/code-block/code-block-parts.directive.ts)
- `[uiCodeBlockActions]` → [`UiCodeBlockActionsDirective`](../../packages/ui/components/code-block/code-block-parts.directive.ts)
- `[uiCodeBlockFooter]` → [`UiCodeBlockFooterDirective`](../../packages/ui/components/code-block/code-block-parts.directive.ts)
- `ui-code-block` → [`UiCodeBlockComponent`](../../packages/ui/components/code-block/code-block.component.ts)

## API

### UiCodeBlockHeaderDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Applies custom styles after the base header layout. |

### UiCodeBlockActionsDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional classes for custom actions. |

### UiCodeBlockFooterDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional classes for the footer. |

### UiCodeBlockComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| code | input | import("@angular/core").InputSignal&lt;string&gt; | Original text, including whitespace and line endings. |
| language | input | import("@angular/core").InputSignal&lt;string&gt; | Language identifier for the adapter and header. Plain text skips tokenization by default. |
| filename | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Filename in the default header. Set to `null` to hide it. |
| showCopy | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Shows a button that copies the full source, including hidden lines. |
| lineNumbers | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Displays decorative line numbers without altering copied text. |
| startLine | input | import("@angular/core").InputSignal&lt;number&gt; | First line number. Invalid values fall back to one. |
| highlightedLines | input | import("@angular/core").InputSignal&lt;readonly number[]&gt; | Highlighted line numbers relative to `startLine`. |
| addedLines | input | import("@angular/core").InputSignal&lt;readonly number[]&gt; | Added line numbers. `removedLines` takes precedence on overlap. |
| removedLines | input | import("@angular/core").InputSignal&lt;readonly number[]&gt; | Removed line numbers, marked separately from additions. |
| wrap | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Wraps long lines instead of scrolling horizontally. |
| maxHeight | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Maximum code area height. Use `null` for no limit. |
| collapsible | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Enables controlled expansion when the source exceeds `collapsedLines`. |
| collapsedLines | input | import("@angular/core").InputSignal&lt;number&gt; | Number of lines visible when collapsed, with a minimum of one. |
| expanded | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Two-way expansion state preserved across source updates. |
| highlighter | input | import("@angular/core").InputSignal&lt;UiCodeBlockHighlighter \| null&gt; | Optional synchronous adapter that returns text tokens only. |
| incrementalHighlighter | input | import("@angular/core").InputSignal&lt;UiCodeBlockIncrementalHighlighter&lt;TState&gt; \| null&gt; | Preserves highlighting for completed lines as source is appended. Takes precedence over `highlighter` when both adapters are set. |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible name for the scrollable code region. |
| expandLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Application-specific label for the expand button. |
| collapseLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Application-specific label for the collapse button. |
| copied | output | import("@angular/core").OutputEmitterRef&lt;UiClipboardCopiedEvent&gt; | Result from the built-in Clipboard component. Its value always contains the full `code`. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom root classes may override styling while the code scrolls independently. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/code-block-examples.component.ts) for imports, state, and event handlers.

```html
<div class="w-full min-w-0 space-y-4">
    <ui-code-block
        [code]="example"
        language="typescript"
        filename="app.config.ts"
        lineNumbers
        [highlightedLines]="[3]"
        [addedLines]="[3]"
        [removedLines]="[2]"
        collapsible
        [collapsedLines]="4"
        [(expanded)]="expanded"
    >
        <p uiCodeBlockFooter class="border-t border-border px-4 py-2 text-xs text-muted-foreground">
            Copy includes every line. Rendering preserves the original source text.
        </p>
    </ui-code-block>
</div>
```

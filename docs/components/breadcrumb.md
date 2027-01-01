# Breadcrumb

Trace the path to the current page and collapse long trails.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add breadcrumb` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add breadcrumb` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add breadcrumb` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add breadcrumb` | `bun install` |

Import from `@ui/components/breadcrumb`.

## Anatomy

- `ui-breadcrumb` → [`UiBreadcrumbComponent`](../../packages/ui/components/breadcrumb/breadcrumb.component.ts)

## API

### UiBreadcrumbComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| items | input | import("@angular/core").InputSignal&lt;readonly UiBreadcrumbItem[]&gt; | Full path. An empty array removes the unused landmark from the accessibility tree. |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| expandLabel | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| maxItems | input | import("@angular/core").InputSignal&lt;number \| null&gt; | Limits the trail to at least three slots, including the root, expand button, and current page. Without a limit, the trail wraps to the container width. |
| expanded | model | import("@angular/core").ModelSignal&lt;boolean&gt; |  |
| selected | output | import("@angular/core").OutputEmitterRef&lt;UiBreadcrumbSelection&gt; |  |
| class | input | import("@angular/core").InputSignal&lt;string&gt; |  |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/breadcrumb-examples.component.ts) for imports, state, and event handlers.

```html
<div class="grid min-w-0 gap-5">
    <ui-breadcrumb
        ariaLabel="Project location"
        [items]="path()"
        [maxItems]="3"
        [(expanded)]="expanded"
        (selected)="navigate($event)"
    />
    <div>
        <button
            type="button"
            class="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-accent"
            (click)="reset()"
        >
            Reset trail
        </button>
    </div>
    <ui-breadcrumb
        dir="rtl"
        lang="ar"
        ariaLabel="مكان الصفحة"
        [items]="[{ label: 'الرئيسية', href: './' }, { label: 'المكونات' }]"
    />
</div>
```

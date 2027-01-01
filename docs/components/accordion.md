# Accordion

Group related content into panels that readers can expand individually.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add accordion` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add accordion` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add accordion` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add accordion` | `bun install` |

Import from `@ui/components/accordion`.

## Anatomy

- `ui-accordion` → [`UiAccordionComponent`](../../packages/ui/components/accordion/accordion.component.ts)
- `ui-accordion-item` → [`UiAccordionItemComponent`](../../packages/ui/components/accordion/accordion-item.component.ts)
- `ui-accordion-trigger` → [`UiAccordionTriggerComponent`](../../packages/ui/components/accordion/accordion-trigger.component.ts)
- `ui-accordion-content` → [`UiAccordionContentComponent`](../../packages/ui/components/accordion/accordion-content.component.ts)

## API

### UiAccordionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | CSS classes supplied by the caller. |
| type | input | import("@angular/core").InputSignal&lt;UiAccordionType&gt; | Whether one or multiple items can be open at once. |
| collapsible | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Allows the active item to close in single mode. |
| expandAll | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Expands every registered item when enabled with `type="multiple"`. |
| variant | input | import("@angular/core").InputSignal&lt;UiAccordionVariant&gt; | Visual style of the accordion. |
| size | input | import("@angular/core").InputSignal&lt;UiAccordionSize&gt; | Default trigger size. |
| iconMode | input | import("@angular/core").InputSignal&lt;UiAccordionIconMode&gt; | Default indicator type. |
| iconPosition | input | import("@angular/core").InputSignal&lt;UiAccordionIconPosition&gt; | Default indicator position. |
| defaultValue | input | import("@angular/core").InputSignal&lt;UiAccordionValue&gt; | Initial selection. |
| value | model | import("@angular/core").ModelSignal&lt;UiAccordionValue&gt; | Current selection. |

### UiAccordionItemComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| value | input | import("@angular/core").InputSignal&lt;string&gt; | Value that identifies the item. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Disables the item. |
| variant | input | import("@angular/core").InputSignal&lt;UiAccordionItemVariant&gt; | Visual style of this item. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | CSS classes supplied by the caller. |

### UiAccordionTriggerComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| variant | input | import("@angular/core").InputSignal&lt;UiAccordionTriggerVariant&gt; | Visual style of the trigger. |
| size | input | import("@angular/core").InputSignal&lt;UiAccordionSize \| null&gt; | Size of the trigger. |
| iconMode | input | import("@angular/core").InputSignal&lt;UiAccordionIconMode \| null&gt; | Type of indicator to display. |
| icon | input | import("@angular/core").InputSignal&lt;UiIcon \| null&gt; | Custom Lucide icon or compatible Font Awesome definition. |
| iconPosition | input | import("@angular/core").InputSignal&lt;UiAccordionIconPosition \| null&gt; | Placement of the icon relative to the label. |
| buttonClassName | input | import("@angular/core").InputSignal&lt;string&gt; | Additional classes for the button. |
| iconClassName | input | import("@angular/core").InputSignal&lt;string&gt; | Additional classes for the icon. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes supplied by the caller. |

### UiAccordionContentComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| variant | input | import("@angular/core").InputSignal&lt;UiAccordionContentVariant&gt; | Visual style of the panel. |
| contentRole | input | import("@angular/core").InputSignal&lt;"region" \| "group" \| null&gt; | ARIA role for the panel. |
| keepInteractiveWhenClosed | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Keeps the panel interactive while collapsed. |
| maxHeight | input | import("@angular/core").InputSignal&lt;string \| number \| null&gt; | Maximum height of the panel body. |
| overflow | input | import("@angular/core").InputSignal&lt;UiAccordionContentOverflow&gt; | How the body handles overflowing content. |
| duration | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Transition duration. |
| easing | input | import("@angular/core").InputSignal&lt;string&gt; | CSS easing function for the transition. |
| bodyClassName | input | import("@angular/core").InputSignal&lt;string&gt; | Additional classes for the panel body. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes supplied by the caller. |

## Keyboard interaction

Keys handled by this component family include `ArrowDown`, `ArrowUp`, `End`, `Home`.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/accordion-examples.component.ts) for imports, state, and event handlers.

```html
<ui-accordion type="single" defaultValue="install" collapsible variant="bordered">
    <ui-accordion-item value="install">
        <ui-accordion-trigger>Install component</ui-accordion-trigger>
        <ui-accordion-content>
            <p class="text-sm text-muted-foreground">
                Registry installs only the selected component dependencies.
            </p>
        </ui-accordion-content>
    </ui-accordion-item>
    <ui-accordion-item value="audit">
        <ui-accordion-trigger>Audit styles</ui-accordion-trigger>
        <ui-accordion-content>
            <p class="text-sm text-muted-foreground">
                The audit script checks exported UI files and registry shape.
            </p>
        </ui-accordion-content>
    </ui-accordion-item>
</ui-accordion>
```

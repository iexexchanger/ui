# Page Panel

Move filters and details into a drawer or a sheet as their container narrows.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add page-panel` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add page-panel` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add page-panel` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add page-panel` | `bun install` |

Import from `@ui/components/page-panel`.

## Anatomy

- `ui-page-panel` → [`UiPagePanelComponent`](../../packages/ui/components/page-panel/page-panel.component.ts)

## API

### UiPagePanelComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| title | input | import("@angular/core").InputSignal&lt;string&gt; | Required, localized heading and compact trigger label. Provide a nonempty, descriptive name. |
| kind | input | import("@angular/core").InputSignal&lt;UiPagePanelKind&gt; | Selects the breakpoint policy. Defaults to details. |
| open | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Controls the overlay, initially closed. The trigger and Drawer dismissal update this model. The inline view stays visible and retains the choice for the next compact presentation. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/page-panel-examples.component.ts) for imports, state, and event handlers.

```html
<ui-page class="w-full" [empty]="!matches().length">
    <ng-template uiSlot="header">
        <h3 class="text-lg font-medium">Documents</h3>
    </ng-template>
    <ng-template uiSlot="filters">
        <ui-page-panel kind="filters" title="Filter documents" [(open)]="filtersOpen">
            <ui-stack gap="sm">
                <label>
                    Title
                    <input
                        #search
                        uiInput
                        type="search"
                        placeholder="Find a document"
                        [value]="query()"
                        (input)="query.set(search.value)"
                    />
                </label>
                <ui-cluster gap="sm">
                    <button type="button" uiButton variant="outline" (click)="query.set('')">
                        Clear
                    </button>
                    @if (filtersOpen()) {
                        <button type="button" uiButton (click)="filtersOpen.set(false)">
                            Show results
                        </button>
                    }
                    <output>{{ matches().length }} found</output>
                </ui-cluster>
            </ui-stack>
        </ui-page-panel>
    </ng-template>
    <ui-cluster gap="sm">
        @for (item of matches(); track item.title) {
            <button
                type="button"
                uiButton
                variant="outline"
                [attr.aria-pressed]="item === active()"
                (click)="selection.set(item); detailsOpen.set(true)"
            >
                {{ item.title }}
            </button>
        }
    </ui-cluster>
    <ng-template uiSlot="empty">
        <p>No matching documents.</p>
    </ng-template>
    <ng-template uiSlot="details">
        @if (active(); as item) {
            <ui-page-panel title="Document details" [(open)]="detailsOpen">
                <ui-stack gap="sm">
                    <h4 class="font-medium">{{ item.title }}</h4>
                    <label>
                        Review note
                        <input
                            #note
                            uiInput
                            [value]="item.note()"
                            (input)="updateNote(note.value)"
                        />
                    </label>
                </ui-stack>
            </ui-page-panel>
        }
    </ng-template>
</ui-page>
```

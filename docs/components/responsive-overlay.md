# Responsive Overlay

Adapt an overlay to the width of the screen.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add responsive-overlay` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add responsive-overlay` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add responsive-overlay` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add responsive-overlay` | `bun install` |

Import from `@ui/components/responsive-overlay`.

## Anatomy

- `ng-template[uiResponsiveOverlayContent]` → [`UiResponsiveOverlayContentDirective`](../../packages/ui/components/responsive-overlay/responsive-overlay.component.ts)
- `button[uiResponsiveOverlayTrigger]` → [`UiResponsiveOverlayTriggerDirective`](../../packages/ui/components/responsive-overlay/responsive-overlay.component.ts)
- `ui-responsive-overlay` → [`UiResponsiveOverlayComponent`](../../packages/ui/components/responsive-overlay/responsive-overlay.component.ts)

## API

### UiResponsiveOverlayComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| open | model | import("@angular/core").ModelSignal&lt;boolean&gt; | Open state of the single panel. Resizing preserves its value. |
| widthSource | input | import("@angular/core").InputSignal&lt;"container" \| "viewport"&gt; | Measures the viewport by default. Set to `container` to also constrain the presentation to the parent element’s content width. Only open overlays observe their container. Switching sources while open preserves keyed focus until the new layout is ready. |
| breakpoint | input | import("@angular/core").InputSignal&lt;number&gt; | Minimum available width in CSS pixels for a Popover. Defaults to 768. |
| panelLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Accessible name of the active dialog in either mode. |
| popoverClass | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| popoverAlign | input | import("@angular/core").InputSignal&lt;UiPopoverAlign&gt; |  |
| popoverSideOffset | input | import("@angular/core").InputSignal&lt;number&gt; |  |
| drawerClass | input | import("@angular/core").InputSignal&lt;string&gt; |  |
| drawerMaxHeight | input | import("@angular/core").InputSignal&lt;string \| null&gt; |  |
| drawerShowHandle | input | import("@angular/core").InputSignal&lt;boolean \| null&gt; |  |
| drawerShowCloseButton | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; |  |

## Keyboard interaction

Keys handled by this component family include `Enter`, `Space`.

## Example

Open `/overlays` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/responsive-overlay-examples.component.ts) for imports, state, and event handlers.

```html
<section
    uiCard
    class="releases mx-auto w-full max-w-[30rem] gap-0 border border-border pt-4 pb-2 ring-0"
>
    <header class="flex flex-wrap items-center justify-between gap-2 pb-4">
        <h3 class="text-xl font-semibold tracking-tight">Releases</h3>
        <ui-responsive-overlay
            [(open)]="opened"
            [breakpoint]="1024"
            panelLabel="Filter releases"
            popoverAlign="end"
            popoverClass="p-0"
            [popoverSideOffset]="8"
            drawerShowCloseButton
        >
            <button
                type="button"
                uiButton
                uiResponsiveOverlayTrigger
                variant="outline"
                size="lg"
                class="filter-trigger gap-3 px-4 text-[0.9375rem]"
            >
                <ui-icon [icon]="icons.filter" aria-hidden="true" />
                Filter releases
            </button>
            <ng-template uiResponsiveOverlayContent>
                <form class="grid gap-4 p-4" (submit)="apply($event)">
                    <label uiLabel class="grid gap-2.5">
                        Release name
                        <input
                            #query
                            uiInput
                            type="search"
                            data-responsive-focus="search"
                            [value]="draft()"
                            (input)="draft.set(query.value)"
                            placeholder="Search releases"
                        />
                    </label>
                    <button type="submit" uiButton data-apply-filter data-responsive-focus="apply">
                        Apply filter
                    </button>
                </form>
            </ng-template>
        </ui-responsive-overlay>
    </header>

    <div [class]="applied() ? 'flex items-center justify-between gap-2 pb-3' : 'sr-only'">
        <p class="min-w-0 text-sm wrap-anywhere text-muted-foreground rtl:text-right" role="status">
            @if (!applied()) {
                Showing all releases. {{ matches().length }} found.
            } @else if (matches().length) {
                {{ matches().length }} found for “{{ applied() }}”.
            } @else {
                No matching releases for “{{ applied() }}”.
            }
        </p>
        @if (applied()) {
            <button uiButton type="button" variant="link" size="sm" (click)="clear()">
                Clear filter
            </button>
        }
    </div>

    <ul aria-label="Matching releases" role="list">
        @for (release of matches(); track release.name) {
            <li uiCollapsible class="border-t border-border">
                <button
                    type="button"
                    uiButton
                    uiCollapsibleTrigger
                    variant="ghost"
                    class="release-row h-auto min-h-12 w-full justify-start gap-4 px-2 py-2 text-start text-[0.9375rem] whitespace-normal"
                >
                    <ui-icon
                        [icon]="icons.package"
                        aria-hidden="true"
                        class="[&>svg]:size-[1.125rem]!"
                    />
                    <span class="min-w-0 flex-1">{{ release.name }}</span>
                    <ui-icon
                        [icon]="icons.chevron"
                        aria-hidden="true"
                        class="chevron transition-transform motion-reduce:transition-none"
                    />
                </button>
                <ui-collapsible-content class="ui-collapsible-animated">
                    <p
                        class="release-notes pt-1 pe-6 pb-4 ps-11 text-sm leading-relaxed text-muted-foreground rtl:text-right"
                    >
                        {{ release.notes }}
                    </p>
                </ui-collapsible-content>
            </li>
        }
    </ul>
</section>
```

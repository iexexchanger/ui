# Use UI SDK with Angular

The optional iEX UI adapter adds text matching, typeahead, paginated [Combobox](components/combobox.md) options, spatial navigation, and resizing. Angular still owns the markup, focus, form state, and overlay lifecycle. The base components work independently of UI SDK.

## Install the adapter

In your [initialized Angular workspace](installation-and-contracts.md#install-from-npm), install `ui-sdk` with the components your page uses. This example uses Command, Combobox, and Select.

```sh
pnpm exec iex-ui add ui-sdk command combobox select --dry-run
pnpm exec iex-ui add ui-sdk command combobox select
```

Run your application’s usual install command to install the dependencies. The adapter pins `@ui-sdk/core@0.1.0-beta.6`. If only one screen uses the SDK, put the imports in a lazy-loaded route.

| Feature | Entry point under `@ui/integrations/ui-sdk/` | Exports |
| --- | --- | --- |
| Filtering and highlighting | `text` | `uiSdkCommandFilter`, `uiSdkComboboxFilter`, `UiSdkMatchPipe` |
| Select typeahead | `typeahead` | `provideUiSdkTypeahead()` |
| Paginated search | `async-options` | `createUiSdkAsyncOptions()` |
| Arrow-key navigation between cells | `spatial` | `uiSdkSpatialTarget()` |
| Moving and resizing | `resize` | `createUiSdkResize()` |

To try the [demo](../README.md), run `pnpm run examples:serve` from the iEX UI checkout and open `/docs/ui-sdk`. Compare substring and fuzzy matching, load more results, and select an option by typing.

## Filter and highlight text

Bind `uiSdkCommandFilter` to `[filter]` on [Command](components/command.md) or `uiSdkComboboxFilter` to `[filter]` on Combobox. Command checks item keywords as well as labels. Matching determines which items appear and preserves their original order.

Add `UiSdkMatchPipe` from `@ui/integrations/ui-sdk/text` to your component’s `imports`. Here, `label` is the original text and `query` is a signal containing the search string.

```html
@for (segment of label | uiSdkMatch: query(); track $index) {
    @if (segment.match) {
        <mark [textContent]="segment.text"></mark>
    } @else {
        <span [textContent]="segment.text"></span>
    }
}
```

The default mode is `fuzzy`. For substring or prefix matching, pass `contains` or `startsWith` as the mode, as in `label | uiSdkMatch: query() : 'contains'`. Binding to `textContent` preserves the original characters and whitespace without interpreting the label as HTML.

Matching depends on the user’s locale. For server-rendered pages, start with an empty query and restore saved text in `afterNextRender` after hydration. Leave the global locale unchanged across server requests.

## Select an option by typing

Add the typeahead provider to the route’s `providers` array. Each [Select](components/select.md) on that route tracks its own sequence of typed characters.

```ts
import { provideUiSdkTypeahead } from '@ui/integrations/ui-sdk/typeahead';

export const providers = [provideUiSdkTypeahead()];
```

The main entry point, `@ui/integrations/ui-sdk`, also exports `provideUiSdk()`. Both providers register the same factory, so use just one. The other four features work without a provider.

## Load Combobox options from a server

In an Angular injection context, create `remote` with `createUiSdkAsyncOptions({ open, query, load })`. Bind the same `open` and `query` signals to `[(open)]` and `[(inputValue)]` on Combobox.

1. Implement `load(query, { page, signal })`. Return a promise that resolves to an array of options or a page shaped like `{ items, hasMore }`. Pages start at zero. Pass `signal` to the network request. Each option’s `value` must be unique across all pages of the current query.
2. Set `[items]="remote.items()"`, `[filter]="false"`, and `[canSelect]="remote.canSelect"` to preserve server order and prevent selection of stale results. Render options with `track item.value` and bind each option’s label and `disabled` state.
3. Show the current state from `remote.status()`. Call `remote.loadMore()` when `remote.hasMore()` is true. After an error, call `remote.retry()` to request the failed page again.

The loader stays idle during server rendering and while the panel is closed. Opening the panel in the browser requests the first page immediately. Later query changes use `debounce`, which defaults to 200 ms. Closing the panel or destroying the component cancels the search.

## Navigate and resize by position

`uiSdkSpatialTarget(event, origin, items)` returns the key of the nearest enabled cell in the arrow’s direction, or `undefined` if no move applies. Use a single coordinate system. In RTL layouts, use the actual cell positions without reversing the axis again. The application moves focus and cancels the browser’s default action when it handles the key.

Pass `createUiSdkResize({ box, label, change })` a signal containing `x`, `y`, `width`, and `height` and a function that returns an accessible label. Render the controller’s `box()` to show intermediate bounds during a drag. In `change`, store the accepted rectangle and return `true`, or return `false` to reject the change.

Use a labeled button at each active edge and bind its `pointerdown` and `keydown` events to the controller. Use the `move` handle to move the entire rectangle. See the [resize API](../packages/ui/integrations/ui-sdk/resize.ts) for the available constraints.

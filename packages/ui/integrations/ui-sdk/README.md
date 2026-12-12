# Optional UI SDK integration

Installing the `ui-sdk` registry item adds the Angular adapter and pins `@ui-sdk/core@0.1.0-beta.6`. The base components also work without the SDK.

Import the entry point for the feature you need.

| Entry point | API |
| --- | --- |
| `@ui/integrations/ui-sdk/typeahead` | `provideUiSdkTypeahead()` for keyboard selection in Select |
| `@ui/integrations/ui-sdk/text` | `uiSdkCommandFilter`, `uiSdkComboboxFilter`, and `UiSdkMatchPipe` for filtering and highlighting |
| `@ui/integrations/ui-sdk/async-options` | `createUiSdkAsyncOptions()` for server-side search and pagination in Combobox |
| `@ui/integrations/ui-sdk/spatial` | `uiSdkSpatialTarget()` for finding a neighboring cell by position |
| `@ui/integrations/ui-sdk/resize` | `createUiSdkResize()` for moving and resizing a rectangle by pointer or keyboard |

`provideUiSdk()` from `@ui/integrations/ui-sdk` and `provideUiSdkTypeahead()` register the same typeahead factory. Choose one provider for typeahead. The other features need no provider. Keep SDK imports and providers inside a lazy-loaded route to keep the SDK out of the initial bundle.

## Filter and highlight labels

Pass the matching filter function to the existing `[filter]` input on Command or Combobox. Command scores both labels and keywords. The score controls visibility and preserves the original item order. For server-filtered Combobox results, use `[filter]="false"`.

`UiSdkMatchPipe` (`uiSdkMatch`) returns `{ text, match }` segments. Render matching segments in `<mark>` and the rest in `<span>`. Bind each segment’s `text` to `[textContent]` to preserve spaces and display HTML characters literally. Keep labels out of `innerHTML`. The pure pipe operates on its inputs without scanning the DOM or registering a global highlighter.

The SDK matches text using the user’s locale. For SSR, start with an empty query and restore any saved query after hydration in `afterNextRender`. Keep the SDK’s global locale unchanged between server requests.

## Load remote options

Call `createUiSdkAsyncOptions({ open, query, load })` in the Angular component’s injection context. Store the result as `remote`.

1. Bind the same `open` and `query` signals to `[(open)]` and `[(inputValue)]` on Combobox.
2. Set `[filter]="false"`, `[canSelect]="remote.canSelect"`, and `[items]="remote.items()"`.
3. Render `remote.items()` in an `@for` block with `track item.value`. Bind each option’s `value`, `label`, and `disabled` state to `ui-combobox-item`.

Supply a `load(query, { page, signal })` function that returns a promise resolving to an array or `{ items, hasMore }`. Page numbers start at zero. Option values must be unique across all pages for one query. Pass `signal` to the network request so it can be canceled.

The loader runs only in the browser while the panel is open. Opening the panel requests the first page immediately. Later edits use `debounce`, which defaults to 200 ms. Results from the previous query become unselectable immediately.

Read `remote.status()` for the current state (`idle`, `loading`, or `error`). When `remote.hasMore()` is true, call `remote.loadMore()` to append the next page. After an error, call `remote.retry()` to retry the same page. Closing the panel or destroying the view cancels the search. Angular Combobox manages selection, option availability, and keyboard interaction.

## Navigate and resize

`uiSdkSpatialTarget(event, origin, items)` returns the key of the nearest enabled cell in the physical direction of the arrow, or `undefined` if there is no target. Express all rectangles in one coordinate system. Use the rendered positions in RTL layouts. The caller moves focus and cancels the default key action.

Call `createUiSdkResize({ box, label, change })` in the component’s injection context. Pass a signal containing `x`, `y`, `width`, and `height` as `box` and a function that returns an accessible name as `label`. In `change`, write accepted bounds to the signal and return `true`. Return `false` to reject a change.

Render the controller’s `box()` to show the current bounds during a drag. Bind `pointerdown` and `keydown` to an accessible button on the edge you want to resize. Use the `move` handle to move the entire rectangle.

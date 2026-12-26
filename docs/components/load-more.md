# Load More

Let users request the next batch of results.

Import from `@ui/components/load-more`.

## Anatomy

- `ui-load-more` → [`UiLoadMoreComponent`](../../packages/ui/components/load-more/load-more.component.ts)
- `ui-resource-view` → [`UiResourceViewComponent`](../../packages/ui/components/load-more/resource-view.component.ts)

## API

### UiLoadMoreComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| visible | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether to show the control. |
| loading | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Whether the next page is loading. |
| disabled | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | External disabled state. |
| label | input | import("@angular/core").InputSignal&lt;string&gt; | Button text while idle. |
| loadingLabel | input | import("@angular/core").InputSignal&lt;string&gt; | Text beside the spinner. |
| ariaLabel | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Accessible name. Defaults to `loadingLabel` or `label` for the current state. |
| variant | input | import("@angular/core").InputSignal&lt;UiButtonVariant&gt; | Variant passed to `uiButton`. |
| size | input | import("@angular/core").InputSignal&lt;UiButtonSize&gt; | Size passed to `uiButton`. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes for the outer wrapper. |
| buttonClassName | input | import("@angular/core").InputSignal&lt;string&gt; | Classes applied directly to the button. |
| loadMore | output | import("@angular/core").OutputEmitterRef&lt;void&gt; | Requests the next page. |

### UiResourceViewComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| resource | input | import("@angular/core").InputSignal&lt;UiResource&lt;unknown&gt;&gt; | The owning view decides when to start or cancel the query. |
| emptyText | input | import("@angular/core").InputSignal&lt;string \| undefined&gt; | Override only the empty state. Omit to follow the current language. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/data-display` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/load-more-examples.component.ts) for imports, state, and event handlers.

```html
<div class="example-stack">
    <ui-load-more
        visible
        label="Show more"
        loadingLabel="Loading"
        (loadMore)="onExampleLoadMore()"
    />

    <ui-load-more visible loading label="Show more" loadingLabel="Loading" />

    <div class="text-center text-sm text-muted-foreground">
        Clicks emitted: {{ loadMoreClickCount() }}
    </div>
</div>
```

# Rendering performance

Use an application or route provider to choose defaults for optional motion, avatar preloading and eligible data tables. Omitting `performance` in [provideUi](providers.md) keeps the inherited policy. Existing applications retain their component defaults.

## Choose a policy

```ts
import { provideUi } from '@ui/components/drawer';

export const providers = provideUi({
    performance: {
        mode: 'auto',
        animations: 'adaptive',
        preloading: 'adaptive',
        virtualization: 'auto',
    },
});
```

For a feature that only needs rendering defaults, install `@iex-ui/behavior-performance` and import `provideUiPerformance` from `@ui/core/behavior/performance`. It returns an array of Angular providers. A child injector inherits omitted settings. This route keeps the application mode and table policy while disabling image preloading.

```ts
import { provideUiPerformance } from '@ui/core/behavior/performance';

export const providers = provideUiPerformance({ preloading: false });
```

| Mode | Optional motion | Avatar default | Automatic table windowing |
| --- | --- | --- | --- |
| `auto` | Follows the resolved mode | Lazy until the first client render, then follows the resolved mode for new images | Allowed |
| `balanced` | Enabled | Eager | Allowed |
| `performance` | Disabled | Lazy | Allowed |
| `quality` | Enabled | Eager | Disabled |
| `reduced` | Disabled | Lazy | Allowed |

Automatic mode starts with balanced settings and defers speculative image requests. After rendering, a browser reporting Data Saver or at most two logical processors selects performance mode. Missing device hints keep the balanced defaults. Browser preferences are scoped to the Angular application. They are never read during server rendering or stored between requests.

- `animations` accepts `'adaptive'` or a boolean. The reduced profile and the operating system's reduced motion setting take precedence over `true`.
- `preloading` accepts `'adaptive'`, `'auto'` or a boolean. Both string values follow the selected profile.
- `virtualization` accepts `'auto'` or a boolean. It only controls tables that explicitly allow automatic windowing.

## Apply the defaults

Import `UiPreferencesDirective` from `@ui/core/behavior/preferences` with `@iex-ui/behavior-profile` installed. Put `uiPreferences` on the shell to reflect the motion policy in the theme's `data-ui-motion` attribute. Connected panels also read the policy directly. Reduced panels skip their entry animation and release the portal immediately on close.

```html
<main uiPreferences>
    <ui-avatar><ui-avatar-image [src]="photoUrl" alt="Profile" /></ui-avatar>
    <ui-data-table
        virtualPolicy="auto"
        [rows]="rows"
        [columns]="columns"
        [rowKey]="rowKey"
        [query]="{ pageSize: 0 }"
    />
</main>
```

Avatar reads the default once at creation. Existing requests and loaded images stay intact when network preferences change. Set `loading="eager"` for an important image or `loading="lazy"` to let the browser load it in place.

Data Table keeps `virtualPolicy="manual"` by default. With `virtualPolicy="auto"`, pages of at least 100 rows can use a fixed-height window. Filtering and pagination count toward that threshold. Compact card layouts, summary templates and custom cell or header templates keep their full layout. Use `[virtual]="true"` to force a window even when the policy disables it. Make sure all custom rows fit the selected density. Leave `virtual` false and choose `virtualPolicy="manual"` for content that must wrap.

## Read the resolved settings

Use `injectUiPerformance()` from `@ui/core/behavior/performance` in an Angular injection context. The full `@ui/core/behavior` entry point also exports both functions. Its read-only signal exposes the resolved mode and three boolean decisions. A template or computed signal can follow system changes without owning any browser listeners.

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { injectUiPerformance } from '@ui/core/behavior/performance';

/**
 * Show the active mode as device preferences change.
 */
@Component({
    selector: 'app-render-policy',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `<output>{{ performance().mode }}</output>`,
})
export class RenderPolicyComponent {
    protected readonly performance = injectUiPerformance();
}
```

## Verify connected panel updates

The internal `UiRenderScheduler` shares one animation frame and one set of viewport listeners per window and application. It reads sibling anchors together, places their panels, then measures child anchors at the corrected parent position. Each panel still owns its CDK placement and final collision check. Closing a panel cancels its queued work. Closing the last panel disconnects the shared listeners.

To check the behavior, open two menus and a submenu, resize the viewport and scroll their container. The submenu should stay attached to its trigger. Close a menu during the resize, reopen it and check keyboard focus. In a reduced scope, confirm that closing a menu immediately removes its pane. For a large table, compare mounted rows in manual and automatic modes and verify that a search with fewer than 100 matches restores normal rows.

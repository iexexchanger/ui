# Icons

[Documentation](README.md) · [Button](components/button.md) · [Adaptive controls](adaptive-controls.md)

[Lucide](https://lucide.dev/icons/) is the default. To use it, [add an icon to a button](#add-an-icon-to-a-button). To omit Lucide or use [Font Awesome](#use-font-awesome-pro), choose the installed icons before adding components.

## Choose the installed icons

After [initialization](installation-and-contracts.md), set `icons` at the top level of `iex-ui.config.json`. Keep the other settings.

| `icons`              | Default control artwork | What the application supplies                                          |
| -------------------- | ----------------------- | ---------------------------------------------------------------------- |
| `"lucide"` (default) | Lucide                  | No setup. The CLI adds `@lucide/icons` for controls that use it.       |
| `"fontawesome"`      | Built-in indicators     | Provide Font Awesome definitions for the controls you want to replace. |
| `"both"`             | Lucide                  | Provide Font Awesome definitions for selected controls.                |
| `"none"`             | Built-in indicators     | No icon package or provider required.                                  |

For example, set `"icons": "none"` before installing Pagination. Preview the dependency changes in your Angular workspace, then apply them.

These commands use the [local CLI](installation-and-contracts.md#install-from-npm). For a one-off install, replace `pnpm exec iex-ui` with `pnpm dlx @iexexchanger/ui-cli@latest`.

```sh
pnpm exec iex-ui add pagination --dry-run
pnpm exec iex-ui add pagination
pnpm install
```

Without Lucide, the CLI rewrites imports to use local indicators. Pagination still renders its arrows and accessible action names on the server. The renderer accepts both icon formats in every mode. Your app supplies any Font Awesome definitions.

### Change an existing project

1. Set `icons` and run `pnpm exec iex-ui update --dry-run` for the full installation.
2. [Review local changes](cli-upgrades.md#review-a-merge-and-undo-an-update), apply the update and run `pnpm install`.
3. Check your own imports before removing an unused icon package. The CLI preserves existing dependency declarations. `provideUiIcons()` changes the rendered artwork only.

## Add an icon to a button

With `@lucide/icons` installed, add `UiIconComponent` to the Angular component’s `imports` and expose the icon as a field for the template.

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Download } from '@lucide/icons';
import { UiIconComponent } from '@ui/utils';

/**
 * Keep the action name available even when the decorative icon is hidden.
 */
@Component({
    selector: 'app-export',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiIconComponent],
    template: `
        <button type="button">
            <ui-icon [icon]="download" />
            Download
        </button>
    `,
})
export class ExportButton {
    protected readonly download = Download;
}
```

Decorative icons are hidden from screen readers. The button above gets its accessible name from the visible text. For an icon-only button, set `aria-label` on the button itself.

## Use Font Awesome Pro

If your application already uses a licensed Font Awesome Pro package, import the definitions you need in the application. Keep private registry credentials outside the repository. The library ships no credentials in its source or build output.

```ts
import type { ApplicationConfig } from '@angular/core';
import { faCheck, faChevronDown } from '@fortawesome/pro-regular-svg-icons';
import { provideUiIcons } from '@ui/utils';

export const appConfig: ApplicationConfig = {
    providers: [
        provideUiIcons({
            check: faCheck,
            'chevron-down': faChevronDown,
        }),
    ],
};
```

Add the provider to the existing `providers` array for your application or a single component. The mapping applies to that subtree. For example, the [Accordion](components/accordion.md) chevron uses the replacement there. Unmapped icons keep their defaults, and nested providers inherit parent mappings.

Use the Lucide name as the key. Both `ChevronDown` and `chevron-down` work. You can also bind a Font Awesome definition directly to `[icon]`. Both approaches use the built-in renderer and work without a separate Angular package or CDN.

## Close an adaptive panel

The [adaptive drawer](adaptive-controls.md#use-a-short-list-or-a-searchable-drawer) uses the shared `uiControlGlyph` renderer for its X icon. The button keeps a minimum 44 × 44 CSS pixel target. Localize the button's accessible name through `provideUi({ adaptive: { closeLabel: 'Close' } })`. The name remains available to assistive technology even when the button has no visible text. The glyph is decorative. Back and Done keep their visible labels because they perform distinct actions.

`uiControlGlyph` reserves a one-em square until a deferred view binds its first icon. Explicit SVG dimensions take precedence. Once the viewBox is available, the control or your CSS sets the size.

<a id="verify-a-checkout"></a>

## Verify your installation

Build the application and check Pagination before and after hydration. Verify arrow direction, accessible names and keyboard focus. For `"none"` or `"fontawesome"`, check the production bundle for remaining Lucide imports. For a scoped override, compare the same control inside and outside the provider.

Library contributors can run `pnpm run cli:build` and `pnpm run icons:verify` with a current registry. This check compiles four isolated installations, inspects bundle inputs and checks prerendered Pagination. It uses local package links and a test definition in the Font Awesome format. See [Contributing](../CONTRIBUTING.md).

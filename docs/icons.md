# Icons

iEX UI uses [Lucide](https://lucide.dev/icons/) by default. You can also use your own Font Awesome definitions, combine both sets, or install controls without an icon package.

## Choose the installed icons

After [initializing the application](installation-and-contracts.md), set the top-level `icons` field in the existing `iex-ui.config.json`. Keep the other project settings.

| `icons`              | Default control artwork | What the application supplies                                          |
| -------------------- | ----------------------- | ---------------------------------------------------------------------- |
| `"lucide"` (default) | Lucide                  | No setup. The CLI adds `@lucide/icons` for controls that use it.       |
| `"fontawesome"`      | Built-in indicators     | Provide Font Awesome definitions for the controls you want to replace. |
| `"both"`             | Lucide                  | Provide Font Awesome definitions for selected controls.                |
| `"none"`             | Built-in indicators     | No icon package or provider required.                                  |

For example, set `"icons": "none"` before installing Pagination. From the iEX UI checkout, preview the dependency plan and then apply it.

```sh
pnpm run cli add pagination --cwd ../my-app --dry-run
pnpm run cli add pagination --cwd ../my-app
```

The CLI rewrites the copied imports to use small local indicators when Lucide is disabled. Pagination still shows direction arrows and keeps accessible action names during server rendering. The CLI never installs a Font Awesome package. The difference between `"fontawesome"` and `"none"`, or between `"both"` and `"lucide"`, is the definitions you register in Angular. The renderer accepts both icon formats in every mode.

To switch an existing application, change `icons`, preview `pnpm run cli update --cwd ../my-app --dry-run`, and update the full installation. Review local conflicts and any imports you added yourself. The CLI preserves existing package declarations. Once the application has no remaining imports from an unused package, remove it with your package manager. Calling `provideUiIcons()` alone changes the appearance at runtime and leaves the installed dependencies intact.

## Close an adaptive panel

The [adaptive drawer](adaptive-controls.md#use-a-short-list-or-a-searchable-drawer) uses the shared `uiControlGlyph` renderer for its X icon. The button keeps a minimum 44 × 44 CSS pixel target. Localize the button's accessible name through `provideUi({ adaptive: { closeLabel: 'Close' } })`. The name remains available to assistive technology even when the button has no visible text. The glyph is decorative. Back and Done keep their visible labels because they perform distinct actions.

## Add an icon to a button

For decorative control icons, `uiControlGlyph` reserves a one-em square while a deferred
view binds its first icon. Explicit SVG dimensions take precedence. Once the viewBox is
available, the control or your own CSS sets the size.

With `@lucide/icons` installed, add `UiIconComponent` to the Angular component’s `imports` and expose the icon as a field for the template.

```ts
import { Component } from '@angular/core';
import { Download } from '@lucide/icons';
import { UiIconComponent } from '@ui/utils';

@Component({
    selector: 'app-export',
    imports: [UiIconComponent],
    template: `
        <button type="button">
            <ui-icon [icon]="download" />
            Download
        </button>
    `,
})
export class ExportButton {
    readonly download = Download;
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

## Verify a checkout

Run `pnpm run cli:build` and `pnpm run icons:verify` against a current registry. The check installs all families with direct icon imports into four isolated applications, compiles the installed sources, inspects production bundle inputs and checks prerendered Pagination controls. It reuses local packages through individual links and supplies a test definition in the Font Awesome format. It requires no licensed artwork or private registry access.

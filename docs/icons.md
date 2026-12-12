# Icons

iEX UI uses [Lucide](https://lucide.dev/icons/) by default. When you install a component that needs icons, the CLI adds `@lucide/icons` to your application’s dependencies. The package is available from the public npm registry. Import just the icons your application uses.

## Add an icon to a button

Add `UiIconComponent` to the Angular component’s `imports` and expose the icon as a field for the template.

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

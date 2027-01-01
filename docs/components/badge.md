# Badge

Label a status or category in a small space.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add badge` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add badge` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add badge` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add badge` | `bun install` |

Import from `@ui/components/badge`.

## Anatomy

- `ui-badge, [uiBadge]` → [`UiBadgeComponent`](../../packages/ui/components/badge/badge.component.ts)

## API

### UiBadgeComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Additional styling utilities.  Custom classes take precedence over conflicting defaults, allowing changes to color, size, and visibility without modifying the component. |
| variant | input | import("@angular/core").InputSignal&lt;UiBadgeVariant&gt; | Badge color variant. All variants share the same sizing and accessibility states. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/foundations` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/badge-examples.component.ts) for imports, state, and event handlers.

```html
<div
    class="grid grid-cols-1 items-start gap-6 rounded-lg bg-background p-4 text-foreground sm:grid-cols-2"
    [dir]="direction()"
    [class.dark]="dark()"
    data-example="badge-showcase"
>
    <section class="example-stack min-w-0 sm:col-span-2">
        <h3 class="text-sm font-medium">All variants</h3>
        <div class="example-row" data-example="badge-variants">
            @for (item of variants; track item.value) {
                @if (item.value === 'link') {
                    <a uiBadge variant="link" routerLink="/foundations" fragment="badge-examples">
                        {{ item.label }}
                    </a>
                } @else {
                    <ui-badge [variant]="item.value">{{ item.label }}</ui-badge>
                }
            }
        </div>
    </section>

    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Icons</h3>
        <div class="example-row" data-example="badge-icons">
            <ui-badge variant="secondary">
                <ui-icon [icon]="verified" data-icon="inline-start" aria-hidden="true" />
                Verified
            </ui-badge>
            <ui-badge variant="outline">
                Bookmarked
                <ui-icon [icon]="bookmark" data-icon="inline-end" aria-hidden="true" />
            </ui-badge>
            <ui-badge variant="secondary" class="h-4 py-0 text-[10px]">
                <ui-icon [icon]="verified" data-icon="inline-start" aria-hidden="true" />
                Compact
            </ui-badge>
        </div>
    </section>

    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Loading</h3>
        <div class="example-row" data-example="badge-loading">
            <ui-badge variant="destructive" role="status">
                <ui-spinner size="xs" data-icon="inline-start" aria-hidden="true" />
                Deleting
            </ui-badge>
            <ui-badge variant="secondary" role="status">
                Creation
                <ui-spinner size="xs" data-icon="inline-end" aria-hidden="true" />
            </ui-badge>
        </div>
    </section>

    <section class="example-stack min-w-0 sm:col-span-2">
        <h3 class="text-sm font-medium">Links</h3>
        <div class="example-row" data-example="badge-links">
            @for (item of variants; track item.value) {
                <a
                    uiBadge
                    [variant]="item.value"
                    routerLink="/foundations"
                    fragment="badge-examples"
                >
                    {{ item.label }}
                    <ui-icon
                        [icon]="arrow"
                        data-icon="inline-end"
                        aria-hidden="true"
                        class="[&:dir(rtl)]:-scale-x-100"
                    />
                </a>
            }
        </div>
    </section>

    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Custom colors</h3>
        <div class="example-row" data-example="badge-colors">
            @for (item of colors; track item.label) {
                <ui-badge [class]="item.className">{{ item.label }}</ui-badge>
            }
        </div>
    </section>

    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Focus and validation</h3>
        <div class="example-row" data-example="badge-focus">
            <a uiBadge variant="outline" routerLink="/foundations" fragment="badge-examples">
                Keyboard accessible
            </a>
            <a
                uiBadge
                variant="outline"
                aria-invalid="true"
                routerLink="/foundations"
                fragment="badge-examples"
            >
                Needs review
            </a>
        </div>
    </section>

    <section class="example-stack min-w-0">
        <h3 class="text-sm font-medium">Right-to-left text</h3>
        <div class="example-row" dir="rtl" lang="ar" data-example="badge-rtl">
            <span uiBadge variant="secondary">
                <ui-icon [icon]="verified" data-icon="inline-start" aria-hidden="true" />
                تم التحقق
            </span>
            <span uiBadge variant="outline">
                محفوظ
                <ui-icon [icon]="bookmark" data-icon="inline-end" aria-hidden="true" />
            </span>
        </div>
    </section>

    <div class="example-row min-w-0 sm:col-span-2">
        <button
            uiButton
            variant="outline"
            size="sm"
            [attr.aria-pressed]="direction() === 'rtl'"
            (click)="toggleDirection()"
        >
            {{ direction() === 'rtl' ? 'Direction: RTL' : 'Direction: LTR' }}
        </button>
        <button
            uiButton
            variant="outline"
            size="sm"
            [attr.aria-pressed]="dark()"
            (click)="toggleTheme()"
        >
            {{ dark() ? 'Theme: dark' : 'Theme: light' }}
        </button>
    </div>
</div>
```

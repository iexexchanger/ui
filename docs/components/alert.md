# Alert

Show an inline notice without moving focus.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add alert` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add alert` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add alert` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add alert` | `bun install` |

Import from `@ui/components/alert`.

## Anatomy

- `ui-alert` → [`UiAlertComponent`](../../packages/ui/components/alert/alert.component.ts)
- `[uiAlertIcon]` → [`UiAlertIconDirective`](../../packages/ui/components/alert/alert-icon.directive.ts)
- `ui-alert-title` → [`UiAlertTitleComponent`](../../packages/ui/components/alert/alert-title.component.ts)
- `ui-alert-description` → [`UiAlertDescriptionComponent`](../../packages/ui/components/alert/alert-description.component.ts)
- `ui-alert-action` → [`UiAlertActionComponent`](../../packages/ui/components/alert/alert-action.component.ts)

## API

### UiAlertComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Extends the base layout. Color utilities can express warning and success states without adding variants. |
| variant | input | import("@angular/core").InputSignal&lt;UiAlertVariant&gt; |  |
| role | input | import("@angular/core").InputSignal&lt;"region" \| "alert" \| "status"&gt; |  |

### UiAlertIconDirective

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes supplied by the caller. |

### UiAlertTitleComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Customizes this section without shifting the alert or its siblings. |

### UiAlertDescriptionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Customizes this section without shifting the alert or its siblings. |

### UiAlertActionComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Customizes this section without shifting the alert or its siblings. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/foundations` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/pages/alert-examples.component.ts) for imports, state, and event handlers.

```html
<div [class.dark]="dark()" class="grid min-w-0 gap-4 rounded-lg bg-background p-2 text-foreground">
    <ui-alert>
        <ui-icon uiAlertIcon [icon]="success" />
        <ui-alert-title>Payment completed</ui-alert-title>
        <ui-alert-description>A receipt has been sent to your email address.</ui-alert-description>
    </ui-alert>
    <ui-alert variant="destructive">
        <ui-icon [icon]="error" />
        <ui-alert-title>Payment failed</ui-alert-title>
        <ui-alert-description>
            Check your details and try again.
            <a iexPageFragment="alert-examples">Learn more</a>
        </ui-alert-description>
    </ui-alert>
    <ui-alert>
        <ui-icon [icon]="info" />
        <ui-alert-title>
            {{ enabled() ? 'Notifications enabled' : 'Event notifications are available' }}
        </ui-alert-title>
        <ui-alert-description>Configure them for your project.</ui-alert-description>
        <ui-alert-action>
            <button
                uiButton
                type="button"
                variant="outline"
                size="sm"
                (click)="enabled.set(true)"
                [disabled]="enabled()"
            >
                {{ enabled() ? 'Enabled' : 'Enable' }}
            </button>
        </ui-alert-action>
    </ui-alert>
    <ui-alert
        class="border-amber-500/25 bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100"
    >
        <ui-icon [icon]="warning" />
        <ui-alert-title>Your subscription expires in three days</ui-alert-title>
        <ui-alert-description class="text-amber-800 dark:text-amber-200">
            Renew to keep access to all project features.
        </ui-alert-description>
        <ui-alert-action>
            <button uiButton type="button" variant="outline" size="sm" (click)="renewed.set(true)">
                {{ renewed() ? 'Request accepted' : 'Renew subscription' }}
            </button>
        </ui-alert-action>
    </ui-alert>
    <ui-alert>
        <ui-alert-title>Alert without an icon</ui-alert-title>
        <ui-alert-description>Text uses all available width.</ui-alert-description>
    </ui-alert>
    <ui-alert>
        <ui-icon [icon]="info" />
        <ui-alert-description>A short message without a heading.</ui-alert-description>
    </ui-alert>
    @if (dismissible()) {
        <ui-alert>
            <ui-icon [icon]="info" />
            <ui-alert-title>Changes saved</ui-alert-title>
            <ui-alert-action>
                <button
                    uiButton
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Dismiss message"
                    (click)="dismissible.set(false)"
                >
                    <ui-icon [icon]="close" />
                </button>
            </ui-alert-action>
        </ui-alert>
    }
    <ui-alert dir="rtl">
        <ui-icon [icon]="success" />
        <ui-alert-title>تم الحفظ بنجاح</ui-alert-title>
        <ui-alert-description>تم تحديث إعدادات حسابك.</ui-alert-description>
        <ui-alert-action>
            <button uiButton type="button" variant="outline" size="sm">عرض</button>
        </ui-alert-action>
    </ui-alert>
    <button uiButton type="button" variant="outline" class="w-fit" (click)="dark.update(toggle)">
        Toggle notification theme
    </button>
</div>
```

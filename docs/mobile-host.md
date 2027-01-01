# Connect a mobile host

[Documentation](README.md) · [Adaptive controls](adaptive-controls.md) · [Platform adapters](#choose-a-platform)

For a responsive web page, start with [adaptive controls](adaptive-controls.md#install-and-enable). Add a host when your shell supplies a Back action, viewport measurements, sharing or feedback. The adapter has no native SDK dependency. Your application manages plugins and permissions.

## Install and scope the adapter

In your [initialized Angular app](installation-and-contracts.md), add Drawer and the adapter.

These commands use the [local CLI](installation-and-contracts.md#install-from-npm). For a one-off install, replace `pnpm exec iex-ui` with `pnpm dlx @iexexchanger/ui-cli@latest`.

```sh
pnpm exec iex-ui add drawer mobile-host --dry-run
pnpm exec iex-ui add drawer mobile-host
pnpm install
```

### Register the host

For a WebView, add the following provider to your existing application or route configuration. If you already use `provideUi()`, add `host` to that call. Keep native SDK access inside the client callback so the server can use the same configuration.

```ts
import type { ApplicationConfig } from '@angular/core';
import { provideUi } from '@ui/components/drawer';
import { webViewHost } from '@ui/integrations/mobile-host';

export const appConfig: ApplicationConfig = {
    providers: [provideUi({ host: () => webViewHost() })],
};
```

### Connect the shell

Add `UiHostSurfaceDirective` from `@ui/integrations/mobile-host` to the shell component’s `imports`. Wrap the content once. The directive reflects the host theme, visibility, viewport height, keyboard and insets without changing saved preferences.

```html
<main uiHostSurface #surface="uiHostSurface">
    <router-outlet />
</main>
```

When the host supplies a theme, the surface uses the local `--background` and `--foreground` colors together. This keeps headers and form actions readable when a dark WebView opens inside a light page. To customize the surface, override both tokens in the same scope.

Read `surface.state()` for the latest snapshot. Browser listeners start after rendering. Do not use the initial empty state to choose a different server template. Destroying the injector removes its listeners.

## Choose a platform

Import the selected factory from `@ui/integrations/mobile-host`. Each row shows the value of the `host` option passed to `provideUi`.

| Platform | Factory | Application responsibility |
| --- | --- | --- |
| Browser or installed PWA | `() => browserHost()` | Provide optional native capabilities through a driver. Browser history stays under application control. |
| Android or iOS WebView | `() => webViewHost(driver)` | Dispatch a cancelable Back request and publish measurements from the wrapper. |
| Telegram Mini App | `() => telegramHost(() => app)` | Return the initialized [Telegram WebApp](https://core.telegram.org/bots/webapps) in the client callback. The adapter observes theme, activity, viewport and safe area events and manages BackButton while a layer is listening. |
| Capacitor | `() => capacitorHost(App, navigate, driver)` | Supply the [App plugin](https://capacitorjs.com/docs/apis/app) and a navigation callback that accepts `canGoBack`. Forward [keyboard](https://capacitorjs.com/docs/apis/keyboard) and inset updates through the optional driver when needed. |

Telegram restores a previously hidden Back button after the last listener leaves. If the application already routes all Telegram Back events, connect that dispatcher through a driver to avoid competing handlers. Capacitor listener registration can resolve after a route has closed. The adapter releases a late handle when it arrives.

## Route Back exactly once

Dispatch a cancelable event on the WebView document. To change the event name, pass it as the second argument to `webViewHost`.

```ts
const request = new Event('ui-host-back', { cancelable: true });
const shouldNavigate = document.dispatchEvent(request);
```

Navigate only when `shouldNavigate` is true. Listeners run from newest to oldest. An open picker consumes the first Back request, leaving its parent detail pane in place.

A nested `provideUi()` inherits layout settings. A new host on that injector handles Back for its own subtree. An explicit local `adaptive.listenBack` takes precedence. Keep one owner for each native subscription.

## Publish measurements and actions

Implement only the `UiHostDriver` methods your wrapper supports. Closing the route discards pending feedback and late measurements.

- `connect(publish)` sends a complete snapshot whenever the host changes and returns a teardown callback. Include `visible`, `theme`, `height`, `keyboard` and `insets` where available. Omitted properties fall back to browser measurements.
- Supply a positive finite `height` in CSS pixels. Other values fall back to the visible browser viewport. Keep `keyboard` smaller than the window height.
- The four physical edges are `top`, `right`, `bottom` and `left`. Exclude the keyboard from safe area values. If the wrapper already shrinks the layout viewport, avoid subtracting the same keyboard a second time.
- `listenBack(consume)` registers a synchronous callback and returns a function that removes it. Call `consume()` before navigating.
- `feedback()` sends optional selection feedback. Set `layout.haptics` to `'off'` to suppress it. A missing feedback implementation is safe.
- `share(data)` handles an explicit share request. Call `surface.host.share(data)` from a user action. The host tries the supplied driver or the browser's sharing API. Handle a false result for unavailable sharing and catch a canceled or rejected operation in the application.

## Check the integration

1. Open a picker over a detail pane. Press Back once to close the picker, then again to leave the pane. Reopen it and verify each press still triggers one action.
2. Rotate with a field focused. Keep the footer above the keyboard and inside the safe area. Hide and restore the app.
3. Leave the route during listener registration. Verify a late listener cannot consume Back on the next route.

Run these checks in each shipping native shell. The [workspace example](../apps/verification/src/mobile-workspace.component.ts) and [adapter tests](../packages/ui/integrations/mobile-host/mobile-host.spec.ts) demonstrate the flow using simulated host events.

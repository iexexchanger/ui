# Connect a mobile host

Use [adaptive controls](adaptive-controls.md) alone for ordinary web pages. Add the optional host when a shell needs to pass Back, viewport measurements or platform actions to Angular. The application owns its native plugins and permissions. The adapter takes no dependency on a native SDK.

## Install and scope the adapter

In your [initialized Angular workspace](installation-and-contracts.md#install-from-npm), preview the files and dependencies before adding the adapter and Drawer.

```sh
pnpm exec iex-ui add drawer mobile-host --dry-run
pnpm exec iex-ui add drawer mobile-host
pnpm install
```

Register one factory per application or route. Angular resolves it in the injector that owns the listeners. Keep SDK access inside the client callback so server rendering can use the same configuration.

```ts
import type { ApplicationConfig } from '@angular/core';
import { provideUi } from '@ui/components/drawer';
import { webViewHost } from '@ui/integrations/mobile-host';

export const appConfig: ApplicationConfig = {
    providers: [provideUi({ host: () => webViewHost() })],
};
```

Import `UiHostSurfaceDirective` from `@ui/integrations/mobile-host` in the component that owns the shell. Mount the directive once around the content that should follow the host. It reflects the theme, visibility, height, keyboard and physical insets. It leaves the user's stored theme preference intact.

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

Publish positive finite heights in CSS pixels. A missing or invalid host height falls back to the visible browser viewport. A keyboard overlap must be smaller than the window height. When the route closes, the adapter discards pending feedback and late measurements.

## Route Back exactly once

A WebView may use a different event name as the second argument to `webViewHost`. By default the wrapper dispatches the following event on the document.

```ts
const request = new Event('ui-host-back', { cancelable: true });
const shouldNavigate = document.dispatchEvent(request);
```

Continue with host navigation only when `shouldNavigate` is true. Active listeners run from newest to oldest and stop at the first handled request. For example, dismiss an open picker before leaving a compact detail pane. A nested `provideUi()` inherits layout settings. A new host on that injector handles Back for its own subtree. An explicit local `adaptive.listenBack` takes precedence. Keep one owner for each native subscription.

## Publish measurements and actions

A `UiHostDriver` can implement just the capabilities that the wrapper provides.

- `connect(publish)` sends a complete snapshot whenever the host changes and returns a teardown callback. Include `visible`, `theme`, `height`, `keyboard` and `insets` where available. Omitted properties fall back to browser measurements.
- Use CSS pixels. The four physical edges are `top`, `right`, `bottom` and `left`. Exclude the keyboard from safe area values. If the wrapper already shrinks the layout viewport, avoid subtracting the same keyboard a second time.
- `listenBack(consume)` registers a synchronous callback and returns a function that removes it. Call `consume()` before navigating.
- `feedback()` sends optional selection feedback. Set `layout.haptics` to `'off'` to suppress it. A missing feedback implementation is safe.
- `share(data)` handles an explicit share request. Call `surface.host.share(data)` from a user action. The host tries the supplied driver or the browser's sharing API. Handle a false result for unavailable sharing and catch a canceled or rejected operation in the application.

## Check the integration

Open the [workspace fixture](../apps/verification/src/mobile-workspace.component.ts) at `/mobile-workspace`. Test an open picker over a detail pane, native Back, a second opening and destruction during a pending listener registration. Rotate with a field focused, hide and restore the app and check the footer against the physical keyboard and safe area. The [adapter tests](../packages/ui/integrations/mobile-host/mobile-host.spec.ts) use test doubles. Verify each shipping native shell separately.

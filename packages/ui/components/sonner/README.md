# Angular Sonner

`ui-sonner` is an Angular notification component built on `UiToastService`. It shares entries, timers, portals, and accessibility behavior with `ui-toaster`. You can use it without installing React or the `sonner` package. The `sonner` registry item depends on the existing `toast` item.

```ts
import { Component, inject } from '@angular/core';
import { UiSonnerComponent, UiSonnerService } from '@ui/components/sonner';

/**
 * Shows the result of a user action in the default Sonner channel.
 * The service and host share the same notification queue.
 */
@Component({
    imports: [UiSonnerComponent],
    template: '<button (click)="save()">Save</button><ui-sonner richColors closeButton />',
})
export class ExampleComponent {
    private readonly notifications = inject(UiSonnerService);

    /**
     * Reports completion through the shared notification service.
     * The default ui-sonner host displays the notification.
     */
    save(): void {
        this.notifications.success('Changes saved', { description: 'Your settings have been updated.' });
    }
}
```

## Hosts and compatibility

The standard `<ui-toaster />` and `UiToastService` keep the unnamed channel and their existing defaults. Sonner uses the `sonner` channel with a 4000 ms duration, a 14 px gap, a 24 px offset (16 px on mobile), and a hidden close button. The default shortcut is Alt+T. Notifications created before the host mounts stay in the shared queue. The first notification on a named Sonner channel gets the same defaults. Existing channel settings take precedence.

Use `id` to distinguish hosts. Each ID must belong to a single mounted host within a `UiToastService` instance.

```html
<ui-toaster />
<ui-sonner />
<ui-sonner id="canvas" position="top-left" />
```

```ts
notifications.info('Canvas operation complete', { toasterId: 'canvas' });
```

**Notification IDs** remain numeric and unique across the shared queue. Both services expose `update(id, patch)` and `dismiss(id)`. Calling `UiSonnerService.dismiss()` without an ID dismisses only the default Sonner channel. `dismiss(undefined, 'canvas')` dismisses a named channel. `UiToastService.dismiss()` still clears the entire queue. Bulk operations remove the selected snapshot before invoking callbacks. Notifications created by those callbacks survive, even when they reuse an old ID.

## Component options

The component accepts `position`, `duration`, `visibleToasts`, `gap`, `expand`, `closeButton`, `richColors`, `offset`, `mobileOffset`, `hotkey`, `progressBar`, `collapsedOffset`, `zIndex`, `showClearAllButton`, `theme`, `dir`, and the localizable `ariaLabel`, `closeLabel`, `clearAllLabel`, and `fullTextLabel`. Boolean inputs accept bare attributes.

`theme="system"` and `dir="auto"` inherit the application context. Explicit light/dark/ltr/rtl values apply locally. Toast provides native top-layer support, a fallback CSS portal, visualViewport handling, safe-area insets, and reduced motion. An empty `hotkey` disables the focus shortcut. Set `[hotkey]="['ctrlKey', 'KeyN']"` to change it.

## Service and styling

The service exposes `message/show`, `success`, `info`, `warning`, `error`, `loading`, `custom`, `update`, `dismiss`, `pause`, `resume`, `promise`, and the `toasts` signal for the default channel. Options include `toasterId`, `dismissible`, `unstyled`, `classNames`, a description, duration or Infinity, an icon, action/cancel buttons, custom data, and callbacks.

`dismissible: false` disables the built-in close button, Escape, and swipe dismissal. Programmatic dismissal, explicit action/cancel buttons, and application commands remain available. Calling `event.preventDefault()` from action/cancel prevents automatic dismissal, following the existing Toast contract.

`classNames` supplies global classes for `toast`, `content`, `title`, `description`, `icon`, `actionButton`, `cancelButton`, and `closeButton`. The default palette uses semantic CSS tokens from the application and respects local themes and RTL.

`custom(template, options)` accepts a `TemplateRef<UiSonnerTemplateContext>`. The template receives `$implicit/toast`, `dismiss`, and `update`. By default, custom content has no decorative background, border, built-in icon, or close button. Positioning, measurement, accessibility, pauses, and timers remain active. Options can restore default styling or the standard close button.

## Asynchronous operations

`promise(operation, messages, options)` follows the Angular Toast API. Loading, success, and error messages are required. You can use synchronous string renderers and separate renderers for descriptions. The return value is `Promise<T>`. React Sonner's `unwrap` handle is unavailable. Pass an explicit numeric ID to control a loading notification externally. A renderer error releases the toast and rejects the returned promise. Finishing an older operation cannot revive a dismissed or replaced toast.

This Angular API excludes JSX, string IDs, extended or asynchronous promise results, per-part style objects, a global map of arbitrary icon slots, dismissed notification history, and configurable swipe directions. Use a typed Angular template for custom content. The existing short and reverse swipe behavior remains in effect.

## Large queues and SSR

An entry index supports constant-time lookup, insertion, and removal by ID. The public `toasts()` returns a current snapshot synchronously, newest first. Earlier snapshots stay unchanged. The array is built lazily on read. The DOM contains visible cards plus one spare per position. Hidden entries stay queued without automatic capacity-based eviction.

Without progressBar, the service makes no periodic signal updates. A shared clock updates only visible, finite-duration cards on channels with progress enabled. It skips the buffer, so tick cost depends on the visible cards alone. A mounted host reports actual visibility based on available height. Before the first host mounts, the service uses visibleToasts per position. Removing a host stops its clock while other channels keep running.

Every finite toast has its own deadline. One browser timer targets the nearest one. The indexed deadline queue updates in O(log N). Pausing saves the calculated time left. Infinity creates no deadline. Callbacks can extend or recreate another notification before its dismissal. Hidden entries still expire on time without periodic writes to their public remainingMs. That value refreshes when the card appears or pauses. The clock neither materializes the public array nor regroups the entire queue.

After a custom onAutoClose callback, the service resumes processing expired deadlines in the next browser task so the callback's microtasks can run first. Large batches with callbacks may close gradually. A batch without callbacks completes in one pass without a separate timer per entry.

The application injector owns the queue and isolates SSR requests. The server creates no timers or DOM portals. Each host releases only its own listeners, observers, and pause reasons. Teardown preserves any external focus the user has chosen.

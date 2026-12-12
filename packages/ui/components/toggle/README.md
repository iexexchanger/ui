# Toggle

A two-state button with [shadcn/ui Base Nova Toggle](https://ui.shadcn.com/docs/components/base/toggle) styling and [Base UI Toggle](https://base-ui.com/react/components/toggle) semantics. The design follows the official `base-nova/toggle.json` registry item. See `LICENSE.upstream.md` for the license.

## Getting started

Add `UiToggleComponent` from `@ui/components/toggle` to your component's `imports`.

```html
<button uiToggle variant="outline" [(pressed)]="bookmarked" aria-label="Bookmark">
    <ui-icon [icon]="bookmarkIcon" />
</button>

<button uiToggle variant="outline">
    <ui-icon [icon]="italicIcon" data-icon="inline-start" />
    Italic
</button>
```

Use `bookmarked = signal(false)` for two-way binding. Import individual icons by name from `@lucide/icons` and `UiIconComponent` from `../../utils/icon.component`. No global icon registration is required.

`button[uiToggle]` styles the native button directly, preserving your attributes and events. The compatible `<ui-toggle>` wrapper creates one internal button. Keep other buttons and links outside it. Apply only one of `uiButton` and `uiToggle` to an element because each controls its own styles.

## API and state

| Option | Default | Purpose |
| --- | --- | --- |
| `variant` | `default` | `default` or `outline` |
| `size` | `default` | `sm`, `default`, `lg` |
| `pressed` / `pressedChange` | `false` | Boolean Angular model with `[(pressed)]` support |
| `defaultPressed` | `false` | One-time initial state without an external model |
| `disabled` | `false` | Disables the button and removes it from the tab order |
| `invalid` | `false` | Error state |
| `class` | `''` | Utilities applied to the native button |
| `pressedChangeDetails` | — | Cancelable event before the model changes |
| `id`, `aria-label`, `aria-labelledby`, `aria-describedby`, `aria-invalid` | — | Attributes on the native button |
| `ariaLabel` | — | Legacy label input. `aria-label` takes precedence. |
| `touch`, `touched` / `touchedChange` | `false` | Reports the touched state on blur |

`defaultPressed` respects an explicit `false` and the value from Angular Forms. Later changes to the default leave the selection intact. The model follows standard Angular `model()` semantics. Use `[(pressed)]` to keep application state in sync. React's controlled `pressed` waits for the parent to confirm each change. Angular's model updates directly.

```ts
/**
 * Keeps a required setting enabled by canceling the change before the form updates.
 */
function keepEnabled(event: UiToggleChangeEvent): void {
    if (!event.pressed) {
        event.cancel();
    }
}
```

```html
<button uiToggle defaultPressed (pressedChangeDetails)="keepEnabled($event)">
    Required setting
</button>
```

The event includes `pressed`, the original `MouseEvent`, `isCanceled`, and `cancel()`. A programmatic CVA write skips both `pressedChangeDetails` and the form's change callback.

## Forms and keyboard controls

```html
<button uiToggle [formControl]="favorite">Favorite</button>
<ui-toggle [formField]="fields.pinned">Pin</ui-toggle>
```

The standard CVA adapter supports Reactive Forms, `ngModel`, and Angular 22 Signal Forms. For `[formField]`, import `FormField` from `@angular/forms/signals`. The form model is boolean. A `null` after reset means `false`. The `uiFormControl` example receives associated labels, descriptions, errors, and disabled state through the shared adapter.

Toggle reports changes on activation and touch on every `blur`. This keeps `updateOn: 'blur'` working after repeated edits and form resets. `focus(options?)` focuses the actual button. `reset()` clears the touched state and leaves the value unchanged. Use the form API to reset the value.

The native `button` handles Tab, Enter, and Space. Toggle always sets `type="button"`, so it neither submits the form nor adds hidden fields to `FormData`. Use Checkbox or Switch for native value submission. Toggle respects `disabled`, the form state, and an enclosing `fieldset[disabled]`.

Give icon-only buttons an accessible name. Keep the action label stable as `aria-pressed` changes. The button also exposes `data-state="on|off"`, `data-pressed`, `data-disabled`, `data-size`, `data-variant`, and `data-slot="toggle"`.

## Sizing and motion

Button heights are `sm` 28 px, `default` 32 px, and `lg` 36 px. The pressed background uses `muted`, the outline uses `input`, and the focus ring is 3 px wide. Toggle avoids gradients, inner shadows, persistent `will-change`, and content scaling.

Standard SVGs measure 16 px, or 14 px in `sm`. Font Awesome glyphs match Button's optical sizes of 12 px for `sm/default` and 14 px for `lg`. An explicit SVG `size-*` class takes precedence. Logical spacing for `data-icon="inline-start|inline-end"` supports RTL.

Color, border, and focus transitions take 150 ms. `prefers-reduced-motion` disables them. `OnPush`, signal inputs, and `computed` require no timers, animation loops, or DOM observers. Toggle Group uses the same style factory and icon scaling.

See the examples at `/forms#toggle-examples`.

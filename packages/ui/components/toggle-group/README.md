# Toggle Group

A group of native buttons for single or multiple selection. Toggle supplies the colors, focus styles, and icons. Spacing and joined borders follow [shadcn/ui](https://ui.shadcn.com/docs/components/base/toggle-group), with a larger default size for iEX UI.

```html
<ui-toggle-group type="multiple" variant="outline" [(value)]="channels" aria-label="Notification channels">
    <ui-toggle-group-item value="email">Email</ui-toggle-group-item>
    <ui-toggle-group-item value="push">Push</ui-toggle-group-item>
</ui-toggle-group>
```

The `value` type is `string | null` for `single` and `string[]` for `multiple`. Toggle Group supports `defaultValue`, `[(value)]`, CVA/Reactive Forms/`ngModel`, and Signal Forms through `[formField]`. The form value overrides the initial value. `updateOn: 'blur'` commits when focus leaves the entire group.

| Option | Default | Purpose |
| --- | --- | --- |
| `size` | `default` | `xs` 28 px, `sm` 32 px, `default` 40 px, `lg` 48 px |
| `variant` | `default` | Transparent or bordered with `outline` |
| `spacing` | `2` | Gap in quarter-rem units. 2 = 8 px and 0 joins the buttons. |
| `orientation` | `horizontal` | Horizontal or vertical group |
| `wrap` | `true` | Wraps separate horizontal buttons on narrow screens |
| `loop` | `true` | Wraps arrow-key focus at the edges |
| `disabled` | `false` | Disables the entire group |

Each item requires a unique `value`. It accepts `disabled`, local `size` and `variant` settings, a custom `class`, `aria-label`, and the legacy `ariaLabel`. Give icon-only buttons an accessible name.

`spacing="0"` creates a shared border and rounds the outer corners. Place joined items directly inside the group. Joined groups stay on one line. For long labels on phones, use separate buttons or a vertical group.

Tab enters the group at one stop. Arrow keys on the active axis and Home/End move focus without changing selection. RTL reverses the horizontal keys. Enter and Space activate the focused button. Navigation skips disabled items. Reduced motion disables color transitions.

See the examples at `/forms#toggle-group-examples`.

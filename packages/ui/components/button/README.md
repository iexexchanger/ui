# Button

An Angular adaptation of [shadcn/ui Base Button](https://ui.shadcn.com/docs/components/base/button) in the `base-nova` style. Dimensions, variants, and states follow commit `ec762842adec04518a70bbe258f7aa1486e53357`. Keyboard and disabled behavior follow [Base UI Button](https://base-ui.com/react/components/button). See `LICENSE.upstream.md` for the styling license.

## Imports and variants

```ts
import { UiButtonComponent, buttonVariants } from '@ui/components/button';
import type { UiButtonSize, UiButtonVariant } from '@ui/components/button';
```

Choose from `default`, `outline`, `secondary`, `ghost`, `destructive`, and `link`. Semantic iEX UI tokens preserve the application’s palette and font. `destructive` uses a soft red background. Focus shows a 3 px ring, and `aria-invalid="true"` applies error styling. `prefers-reduced-motion: reduce` disables transitions.

Mouse and keyboard presses leave the button in place. The shared factory animates colors and the focus ring without changing `translate`. Password reveal, clear, and carousel navigation buttons rely on this property for centering, so iEX UI omits Nova’s press offset.

| Size | Height or side length | Default icon size |
| --- | --- | --- |
| `xs` / `icon-xs` | 24 px | 12 px |
| `sm` | 28 px | 14 px |
| `icon-sm` | 28 px | 16 px |
| `default` / `icon` | 32 px | 16 px |
| `lg` / `icon-lg` | 36 px | 16 px |

These dimensions assume a 16 px root font. Use `class` to override height, width, radius, or other utilities. The `--control-height`, `--control-height-sm`, and `--control-height-lg` tokens set the heights of text buttons and their square counterparts. Without overrides, the scale above applies and xs stays compact. Primary buttons read `--primary-button-bg-color` and `--primary-button-text-color`, which inherit `--primary` and `--primary-foreground`.

On hover, the button mixes its local `--primary-button-bg-color` with `--primary-button-hover-mix-color`. The `--primary-button-hover-bg-weight` token sets the background’s share. Computing the mix on the button preserves local background and text overrides on the button or its parent. The light foundation theme uses `88%` and `--foreground` to keep light text legible. Dark and neutral palettes use `80%` and `transparent`. Themes without these tokens keep the earlier mix of `80%` background and the rest transparent. An explicit `--primary-button-hover-bg-color` overrides the mix. Avoid defining that final color on `:root` with button-local variables. CSS resolves them before inheritance, locking in the root brand color. The soft `destructive` variant uses `--error-foreground` for contrast, falling back to `--destructive` in older themes.

```html
<button uiButton>Save</button>
<button uiButton variant="outline" size="sm">Cancel</button>
<button uiButton variant="destructive">Delete</button>
<button uiButton variant="outline" size="icon" aria-label="Add">
    <ui-icon [icon]="plus" />
</button>
<button uiButton class="rounded-full">
    <ui-icon [icon]="plus" data-icon="inline-start" /> Create
</button>
```

Text buttons keep 8/10/12/16 px of padding on both sides at XS/SM/Default/LG, even with icons. Icon-to-text gaps are 4/6/8/8 px. This keeps icons farther from the edge than Nova’s reduced padding. `data-icon="inline-start"` and `inline-end` identify the icon position without reducing padding. RTL preserves these dimensions. Mirror directional arrows yourself with a utility such as `rtl:rotate-180`. Icons can also take a custom `size-*` class. Font Awesome artwork sits in a flex wrapper at 10/12/12/14 px for XS/SM/Default/LG, even in square buttons. Button dimensions stay fixed. Override optical sizing with `--ui-button-fa-icon-size`. An explicit `size-*` on the SVG takes precedence. For the example, import `Plus` from `@lucide/icons` and `UiIconComponent` from `@ui/utils`. Add the component to `imports` and declare `readonly plus = Plus`.

## Styling a native button

For a native button without extra utilities, import `nativeButtonClasses` from `@ui/components/button`. It returns the same classes for `variant`, `size`, and `disabled` while letting the bundler omit class conflict resolution.

```ts
readonly actionClasses = nativeButtonClasses({ variant: 'outline', size: 'sm' });
```

```html
<button type="button" [attr.class]="actionClasses" [disabled]="saving()">Save</button>
```

Your application supplies the type, event handlers, focus behavior, and native disabled state. To merge `className`, use `buttonVariants`. For built-in behavior and `focusableWhenDisabled`, use `uiButton`.

## Actions, forms, and loading

The default is `type="button"`. Set `type="submit"` or `type="reset"` explicitly to submit or reset a form.

`disabled` removes the element from the tab order and blocks its action. With `focusableWhenDisabled` it stays focusable but cannot activate. This is useful during loading because the component replaces native `disabled` with `aria-disabled`. Your application controls loading state, text, and indicators.

```html
<button uiButton [disabled]="saving()" focusableWhenDisabled
    [attr.aria-busy]="saving()" aria-labelledby="save-label" (click)="save()">
    @if (saving()) {
        <ui-spinner size="sm" data-icon="inline-start" aria-hidden="true" />
    }
    <span id="save-label">{{ saving() ? 'Saving…' : 'Save' }}</span>
</button>
```

Capture listeners block `click` and `auxclick` before Angular application handlers run. The component removes them on destruction. Bind `[disabled]` to block actions. The `aria-disabled` attribute and CSS communicate the state without blocking clicks.

## Links and other host elements

For navigation, style a native link with `buttonVariants({ variant: 'outline' })`. The `a[uiButton]` selector also preserves link semantics. Enter and navigation work natively, and Space does not activate the link. Setting `disabled` blocks pointer and keyboard navigation.

`span[uiButton]` and `div[uiButton]` receive `role="button"`, a tab stop, and Enter and Space activation. Holding Enter repeats as on a native button. Space activates on release. Blur or a change in availability cancels a pending press. Application `(keydown)` and `(keyup)` handlers can cancel activation with `preventDefault()`. The resulting `click` preserves Ctrl, Alt, Shift, and Meta from the keyboard event. Prefer a native `<button>` for ordinary actions. Set `[tabIndex]` for an explicit tab order. Static `tabindex` is also preserved. Set `[tabIndex]="null"` to restore native ordering.

Try the examples at `/foundations#button-examples` or read the complete implementation in `apps/app/src/app/pages/button-examples.component.ts`.

Custom hosts ignore IME composition and avoid extra Enter or Space clicks while typing. Invalid or infinite tab indices are normalized. The `ui-icon` wrapper centers the SVG without shrinking. Arrow buttons keep the wider, symmetric padding specified by iEX UI.

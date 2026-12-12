# Avatar

Avatar follows the structure and styling of [shadcn/ui Base Avatar](https://ui.shadcn.com/docs/components/base/avatar) in the `base-nova` style. Loading behavior matches [Base UI 1.8.0](https://base-ui.com/react/components/avatar). The shadcn/ui source is pinned to commit `5c7072da672b0048bc6771e3204063a2537df91a`. See `LICENSE.upstream.md` for the license.

## Parts and sizes

Import from `@ui/components/avatar`.

- `UiAvatarComponent` / `ui-avatar` reserves a 24 px (`sm`), 32 px (`default`), or 40 px (`lg`) container.
- `UiAvatarImageComponent` / `ui-avatar-image` displays the image and tracks loading.
- `UiAvatarFallbackComponent` / `ui-avatar-fallback` displays text, initials, or an icon.
- `UiAvatarBadgeComponent` / `ui-avatar-badge` displays an 8, 10, or 12 px indicator. The `sm` size hides the icon. The other sizes use an 8 px icon.
- `UiAvatarGroupComponent` / `ui-avatar-group` overlaps adjacent avatars by 8 px.
- `UiAvatarGroupCountComponent` / `ui-avatar-group-count` shows the remaining member count or an icon. It matches the group’s avatars, so use a consistent `size` within each group. The count uses 12, 14, or 16 px text. By default, `dir="ltr"` keeps the sign and digits in order in RTL layouts. You can override it on the component.

The container reserves space while loading. Both the image and fallback inherit its corner radius, and the badge remains unclipped. Customize size, color, shape, and rings through `class`. Colors follow the active iEX UI theme. Setting `dir="rtl"` on an ancestor mirrors the badge position and group order.

```html
<ui-avatar>
    <ui-avatar-image src="/users/anna.webp" alt="Anna Demina" />
    <ui-avatar-fallback>AD</ui-avatar-fallback>
    <ui-avatar-badge class="bg-green-600 dark:bg-green-800" role="img" aria-label="Online" />
</ui-avatar>

<ui-avatar-group role="group" aria-label="Support team">
    <ui-avatar><ui-avatar-fallback text="Anna Demina" /></ui-avatar>
    <ui-avatar><ui-avatar-fallback text="Ivan Smirnov" /></ui-avatar>
    <ui-avatar-group-count role="img" aria-label="Three more members">+3</ui-avatar-group-count>
</ui-avatar-group>
```

## Loading and accessibility

By default, Avatar preloads the image and inserts `<img>` after it loads. Use `keepMounted` to load it directly in the markup, including server-rendered HTML. Setting `loading="lazy"` enables this behavior automatically so a preload request cannot defeat lazy loading.

```html
<ui-avatar>
    <ui-avatar-image
        keepMounted
        loading="lazy"
        src="/users/anna.webp"
        [srcSet]="'/users/anna.webp 1x, /users/anna@2x.webp 2x'"
        sizes="32px"
        [width]="64"
        [height]="64"
        alt="Anna Demina"
        referrerPolicy="no-referrer"
        (loadingStatusChange)="avatarStatus.set($event)"
    />
    <ui-avatar-fallback [delay]="150">AD</ui-avatar-fallback>
</ui-avatar>
```

`loadingStatusChange` emits a `UiAvatarImageLoadingStatus` value of `loading`, `loaded`, or `error`. The container’s `imageLoadingStatus()` signal also returns `idle` when there is no image. Changing `src`, `srcSet`, `sizes`, or the request policy invalidates earlier results. Avatar trims surrounding whitespace from string inputs. If the normalized values stay the same, the image keeps its state without new requests or notifications. Removing the image restores the fallback.

With `keepMounted`, an image that is not ready stays in the DOM as an `<img>` with `aria-hidden`, either `data-loading` or `data-error`, and `visibility: hidden`. Avoid `display: none` because the browser needs the image’s position to decide when to load it. Avatar checks `complete` and `naturalWidth` for images that loaded before the handler attached.

Use an empty `alt` for a decorative photo beside the person’s name. If a fallback icon, badge, or count conveys information on its own, set `role="img"` and `aria-label`. Use `role="group"` on a named group. Assistive technologies may ignore an `aria-label` on an element without an appropriate role. Hide decorative icons with `aria-hidden="true"`. For a button, wrap the avatar in a native `<button>` with an `aria-label`. See the menu example at `/foundations#avatar-examples`.

## Fallbacks and migration

Avatar renders projected content as supplied, including Angular components and SVG. Use `text` to generate initials from a name. The existing `asInitials`, `maxCharacters`, and `delayMs` inputs still work. An explicit `delay` takes precedence over `delayMs`.

```html
<ui-avatar-fallback>CN</ui-avatar-fallback>
<ui-avatar-fallback text="Anna Demina" [maxCharacters]="1" />
<ui-avatar-fallback text="AD" [asInitials]="false" />
<ui-avatar-fallback role="img" aria-label="Guest"><ui-icon [icon]="userIcon" /></ui-avatar-fallback>
```

If you relied on `<ui-avatar-fallback>John Doe</ui-avatar-fallback>` becoming `JD`, pass `text="John Doe"` instead. This works without reading the browser DOM and produces consistent server-rendered markup.

The delay applies only before the first appearance. Changing the URL or `delay` leaves an already visible fallback in place. The text remains available during the delay, and destroying the component clears its timer. Initials support Unicode, combined emoji, and diacritics.

## Styling

Like the `base-nova` reference, Avatar has no mandatory entrance animation. Cached images appear without an extra fade. For custom transitions, target `data-loading` or `data-error` on the actual `<img>` with classes in `keepMounted` mode. Respect `prefers-reduced-motion`.

Badge and Count size nested SVGs with local styles. Override them on the component with a class such as `class="[&_svg]:size-3!"`. The `ui-icon` wrapper uses flex alignment without pixel offsets.

The examples use the Lucide plus icon. A named ESM import lets the bundler drop unused icons from the installed set.

```ts
import { Plus } from '@lucide/icons';
```

Add `UiIconComponent` from `@ui/utils` to `imports`, declare `readonly plusIcon = Plus` on the component, and use `<ui-icon [icon]="plusIcon" />`. Avatar imports no icon set and accepts any SVG icon. To change the weight, choose the appropriate icon and leave its opacity and scale intact.

For the React `render`, `className`, and `style` callbacks, use Angular content projection, signal-based `class` and `style` bindings, and a native button as the interactive trigger. Avatar’s optional parts require neither React nor Base UI in your Angular application.

# Empty

An empty state styled after [shadcn/ui Base Nova Empty](https://ui.shadcn.com/docs/components/base/empty). The layout follows the official `base-nova/empty.json` registry item and the source and examples in the [repository](https://github.com/shadcn-ui/ui/tree/main/apps/v4/registry/bases/base). See `LICENSE.upstream.md` for the design license.

## Parts

Import the parts you need from `@ui/components/empty` and add them to your Angular component's `imports`.

- `UiEmptyComponent` wraps the empty state.
- `UiEmptyHeaderComponent` groups the media, title, and description.
- `UiEmptyMediaComponent` displays an image or an icon with `variant="icon"`.
- `UiEmptyTitleComponent` renders the title.
- `UiEmptyDescriptionComponent` holds the description and any links.
- `UiEmptyContentComponent` holds actions or a search field.

```html
<ui-empty class="border">
    <ui-empty-header>
        <ui-empty-media variant="icon"><ui-icon [icon]="folderIcon" /></ui-empty-media>
        <ui-empty-title>No projects yet</ui-empty-title>
        <ui-empty-description>Create a project to get started.</ui-empty-description>
    </ui-empty-header>
    <ui-empty-content>
        <button uiButton (click)="createProject()">Create project</button>
    </ui-empty-content>
</ui-empty>
```

The root uses `gap-4`, `p-6`, `rounded-xl`, and a dashed border with zero width. Add `border` to show the border. Header and Content use `max-w-sm`. The title uses `text-sm font-medium` and the description uses `text-sm/relaxed`.

With `icon`, Media renders a rounded 32 px square with a 16 px icon. Without a variant, avatars and illustrations keep their own dimensions. Media centers `ui-icon` independently of the text baseline. You can override an explicit SVG `size-*` class. Media uses `data-slot="empty-icon"` to match the reference.

Every part accepts `class`. Components use `input` for inputs, `computed` for classes, and `OnPush` for change detection. They create no timers, effects, or observers. Switch between loading and empty states in your application with `@if`. If a state change needs an announcement, announce it once on the list. Avoid adding `role="alert"` to decorative elements.

See `/data-display#empty-examples` for projects, an outline border, a muted background, search, an avatar, an avatar group, and RTL. Apply `flex-wrap` to action groups so buttons wrap on narrow screens.

# Avatar

Display a profile photo with initials as a fallback.

## Installation

In an [initialized Angular app](https://ui.iexexchanger.com/docs/installation), run the command for your package manager.

| Manager | Add the component | Install dependencies |
| --- | --- | --- |
| pnpm | `pnpm dlx @iexexchanger/ui-cli@latest add avatar` | `pnpm install` |
| npm | `npx @iexexchanger/ui-cli@latest add avatar` | `npm install` |
| yarn | `yarn dlx @iexexchanger/ui-cli@latest add avatar` | `yarn install` |
| bun | `bunx --bun @iexexchanger/ui-cli@latest add avatar` | `bun install` |

Import from `@ui/components/avatar`.

## Anatomy

- `ui-avatar` → [`UiAvatarComponent`](../../packages/ui/components/avatar/avatar.component.ts)
- `ui-avatar-image` → [`UiAvatarImageComponent`](../../packages/ui/components/avatar/avatar-image.component.ts)
- `ui-avatar-fallback` → [`UiAvatarFallbackComponent`](../../packages/ui/components/avatar/avatar-fallback.component.ts)
- `ui-avatar-badge` → [`UiAvatarBadgeComponent`](../../packages/ui/components/avatar/avatar-badge.component.ts)
- `ui-avatar-group` → [`UiAvatarGroupComponent`](../../packages/ui/components/avatar/avatar-group.component.ts)
- `ui-avatar-group-count` → [`UiAvatarGroupCountComponent`](../../packages/ui/components/avatar/avatar-group-count.component.ts)

## API

### UiAvatarComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom classes can override the size, shape, and appearance. |
| size | input | import("@angular/core").InputSignal&lt;UiAvatarSize&gt; | Reference sizes are 24 px for `sm`, 32 px for `default`, and 40 px for `lg`. |

### UiAvatarImageComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| src | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Image URL. An empty value avoids a request for the current page. |
| srcSet | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Image candidates, applied before `src` to prevent a redundant request. |
| sizes | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Expected display width used to choose a candidate from `srcSet`. |
| alt | input | import("@angular/core").InputSignal&lt;string&gt; | Alternative text. An empty string marks the image as decorative. |
| loading | input | import("@angular/core").InputSignal&lt;"lazy" \| "eager"&gt; | `lazy` loads the image in place and skips preloading. A binding takes precedence over the performance profile when the component is created. |
| decoding | input | import("@angular/core").InputSignal&lt;"auto" \| "async" \| "sync"&gt; | Browser hint for image decoding. |
| fetchPriority | input | import("@angular/core").InputSignal&lt;"auto" \| "high" \| "low"&gt; | Network priority for both preloaded and directly loaded images. |
| crossOrigin | input | import("@angular/core").InputSignal&lt;"" \| "anonymous" \| "use-credentials" \| null&gt; | CORS mode. `null` leaves the attribute unset and preserves the browser default. |
| referrerPolicy | input | import("@angular/core").InputSignal&lt;UiAvatarReferrerPolicy \| null&gt; | Allowed values for the request's referrer policy. |
| width | input | import("@angular/core").InputSignal&lt;number \| null&gt; | Intrinsic width. The avatar container controls the displayed size. |
| height | input | import("@angular/core").InputSignal&lt;number \| null&gt; | Intrinsic height used to calculate the native aspect ratio. |
| keepMounted | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Keeps `&lt;img&gt;` in the markup during loading and on error, including in server-rendered HTML. By default the image appears after preloading, as in Base UI. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Applies classes directly to `&lt;img&gt;` rather than its Angular wrapper. |
| loadingStatusChange | output | import("@angular/core").OutputEmitterRef&lt;UiAvatarImageLoadingStatus&gt; | Reports status changes once, even if the browser repeats an event. |

### UiAvatarFallbackComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| delay | input | import("@angular/core").InputSignalWithTransform&lt;number, unknown&gt; | Delay in milliseconds before the fallback first appears. Matches Base UI's `delay` and defaults to 0. |
| text | input | import("@angular/core").InputSignal&lt;string \| null&gt; | Name to use for initials. Without `text`, the component projects the content between its tags unchanged, including SVG. |
| asInitials | input | import("@angular/core").InputSignalWithTransform&lt;boolean, unknown&gt; | Converts `text` to initials. Set to `false` to show the full string. |
| maxCharacters | input | import("@angular/core").InputSignal&lt;number&gt; | Number of initials to display. Accepts 1 or 2 and defaults to 2 for any other value. |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Classes applied to the visible element override its default styles. |

### UiAvatarBadgeComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Use classes to customize the badge color, size, and ring. |

### UiAvatarGroupComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Customizes overlap, spacing, and group appearance. |

### UiAvatarGroupCountComponent

| Binding | Kind | Type | Description |
| --- | --- | --- | --- |
| class | input | import("@angular/core").InputSignal&lt;string&gt; | Custom counter classes. Use `role` and `aria-label` to describe the counter. |

## Keyboard interaction

No custom key handlers were detected. Keyboard behavior depends on the underlying controls.

## Example

Open `/foundations` in the gallery to try this example. See the [Angular source](../../apps/app/src/app/demo/examples/avatar-examples.component.ts) for imports, state, and event handlers.

```html
<div
    class="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-6 rounded-lg bg-background text-foreground dark:p-3"
    [dir]="avatarDirection()"
    [class.dark]="avatarDark()"
    [class.example-light]="!avatarDark()"
>
    <div class="grid content-start gap-3">
        <h3 class="text-sm font-semibold">Sizes and status</h3>
        <div class="example-row" data-example="avatar-sizes">
            @for (size of avatarSizes; track size; let index = $index) {
                @let person = avatarUsers[index];
                <ui-avatar [size]="size">
                    <ui-avatar-image [src]="person.src" [alt]="person.name" />
                    <ui-avatar-fallback>
                        {{ person.initials }}
                    </ui-avatar-fallback>
                    @if (size === 'lg') {
                        <ui-avatar-badge role="img" aria-label="Added to team">
                            <ui-icon [icon]="plusIcon" />
                        </ui-avatar-badge>
                    }
                </ui-avatar>
            }
            <ui-avatar class="size-12 rounded-xl">
                <ui-avatar-image [src]="avatarUsers[0].src" [alt]="avatarUsers[0].name" />
                <ui-avatar-fallback [text]="avatarUsers[0].name" />
                <ui-avatar-badge
                    class="bg-green-600 dark:bg-green-800"
                    role="img"
                    aria-label="Online"
                />
            </ui-avatar>
        </div>
    </div>

    <div class="grid content-start gap-3">
        <h3 class="text-sm font-semibold">Initials and guest</h3>
        <div class="example-row" data-example="avatar-fallbacks">
            <ui-avatar>
                <ui-avatar-fallback class="bg-primary text-primary-foreground">
                    JD
                </ui-avatar-fallback>
            </ui-avatar>
            <ui-avatar>
                <ui-avatar-fallback text="Noah Park" />
            </ui-avatar>
            <ui-avatar>
                <ui-avatar-fallback role="img" aria-label="Guest">
                    <ui-icon [icon]="userIcon" class="text-sm" />
                </ui-avatar-fallback>
            </ui-avatar>
        </div>
    </div>

    <div class="@container col-span-full grid min-w-0 grid-cols-1 gap-4 border-y py-5">
        <h3 class="text-sm font-semibold">Team members</h3>
        <div
            class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-2 @min-[30rem]:flex @min-[30rem]:flex-col @min-[30rem]:gap-3"
        >
            @for (invited of [false, true]; track invited) {
                <div
                    class="flex min-w-0 flex-1 flex-col items-center gap-3 @min-[30rem]:flex-row @min-[30rem]:justify-between"
                    [attr.data-example]="invited ? 'avatar-group-icon' : 'avatar-groups'"
                >
                    <span class="text-sm text-muted-foreground @min-[30rem]:w-20">
                        {{ invited ? 'Invited' : 'Active' }}
                    </span>
                    @for (size of avatarSizes; track size) {
                        <ui-avatar-group
                            [class]="size === 'lg' ? '-space-x-4 @min-[18em]:-space-x-2' : ''"
                            role="group"
                            [attr.aria-label]="invited ? 'Invited members' : 'Team members'"
                        >
                            @for (user of avatarUsers; track user.name) {
                                <ui-avatar [size]="size">
                                    <ui-avatar-image [src]="user.src" [alt]="user.name" />
                                    <ui-avatar-fallback>
                                        {{ user.initials }}
                                    </ui-avatar-fallback>
                                </ui-avatar>
                            }
                            @if (invited) {
                                <ui-avatar-group-count role="img" aria-label="Other members">
                                    <ui-icon [icon]="plusIcon" />
                                </ui-avatar-group-count>
                            } @else {
                                <ui-avatar-group-count role="img" aria-label="Three more members">
                                    +3
                                </ui-avatar-group-count>
                            }
                        </ui-avatar-group>
                    }
                </div>
            }
        </div>
    </div>

    <div class="grid min-w-0 grid-cols-1 content-start justify-items-start gap-3">
        <h3 class="text-sm font-semibold">Account menu</h3>
        <ui-dropdown-menu>
            <button
                uiButton
                uiDropdownMenuTrigger
                variant="outline"
                class="h-auto max-w-full gap-2 rounded-xl p-2"
            >
                <ui-avatar>
                    <ui-avatar-image [src]="avatarUsers[1].src" alt="" />
                    <ui-avatar-fallback>
                        {{ avatarUsers[1].initials }}
                    </ui-avatar-fallback>
                </ui-avatar>
                {{ avatarUsers[1].name }}
                <ui-icon [icon]="menuIcon" aria-hidden="true" />
            </button>
            <ui-dropdown-menu-portal>
                <ui-dropdown-menu-content align="end">
                    <ui-dropdown-menu-item (click)="avatarMenuAction.set('Profile opened')">
                        Profile
                    </ui-dropdown-menu-item>
                    <ui-dropdown-menu-item (click)="avatarMenuAction.set('Settings opened')">
                        Settings
                    </ui-dropdown-menu-item>
                </ui-dropdown-menu-content>
            </ui-dropdown-menu-portal>
        </ui-dropdown-menu>
        <p class="text-sm text-muted-foreground" aria-live="polite">
            {{ avatarMenuAction() }}
        </p>
    </div>

    <div class="grid content-start gap-3">
        <h3 class="text-sm font-semibold">Photo recovery</h3>
        <div class="example-row">
            <ui-avatar size="lg" data-example="avatar-loading">
                <ui-avatar-image
                    keepMounted
                    loading="lazy"
                    [src]="selectedAvatarSource()"
                    [alt]="selectedMember().name"
                    (loadingStatusChange)="avatarStatus.set($event)"
                />
                <ui-avatar-fallback [delay]="150">
                    {{ selectedMember().initials }}
                </ui-avatar-fallback>
            </ui-avatar>
            <div>
                <div class="text-sm font-medium">{{ selectedMember().name }}</div>
                <span class="text-sm text-muted-foreground" aria-live="polite">
                    {{ avatarStatusLabel() }}
                </span>
            </div>
        </div>
        <div class="flex flex-wrap gap-2">
            <button uiButton variant="outline" size="sm" (click)="changeAvatar()">
                Change photo
            </button>
            <button uiButton variant="outline" size="sm" (click)="toggleAvatarError()">
                {{ avatarBroken() ? 'Restore photo' : 'Test error' }}
            </button>
        </div>
    </div>
    <div class="col-span-full flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <span class="text-sm text-muted-foreground">Appearance</span>
        <div class="flex flex-wrap gap-2">
            <button
                uiButton
                variant="outline"
                size="sm"
                (click)="toggleAvatarDirection()"
                [attr.aria-pressed]="avatarDirection() === 'rtl'"
            >
                RTL
            </button>
            <button
                uiButton
                variant="outline"
                size="sm"
                (click)="toggleAvatarTheme()"
                [attr.aria-pressed]="avatarDark()"
            >
                Dark theme
            </button>
        </div>
    </div>
</div>
```

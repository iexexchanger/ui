import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    linkedSignal,
    signal,
} from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { ChevronDown, Plus, User } from '@lucide/icons';
import {
    UiAvatarBadgeComponent,
    UiAvatarComponent,
    UiAvatarFallbackComponent,
    UiAvatarGroupComponent,
    UiAvatarGroupCountComponent,
    UiAvatarImageComponent,
} from '@ui/components/avatar';
import type { UiAvatarImageLoadingStatus, UiAvatarSize } from '@ui/components/avatar';
import {
    UiDropdownMenuComponent,
    UiDropdownMenuContentComponent,
    UiDropdownMenuItemComponent,
    UiDropdownMenuPortalComponent,
    UiDropdownMenuTriggerDirective,
} from '@ui/components/dropdown-menu';
import { ThemeService } from '@ui/core/theme';
import { UiButtonComponent } from '@ui/components/button';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Demonstrates portraits, status badges, groups, and fallbacks with local photos. The component
 * page loads this module independently and the section overview reuses its cards. The menu
 * button takes its accessible name from visible text. Once the photo loads, the initials
 * disappear and only the member's name remains.
 */
@Component({
    selector: 'iex-avatar-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiAvatarComponent,
        UiAvatarImageComponent,
        UiAvatarFallbackComponent,
        UiAvatarBadgeComponent,
        UiIconComponent,
        UiAvatarGroupComponent,
        UiAvatarGroupCountComponent,
        UiDropdownMenuComponent,
        UiButtonComponent,
        UiDropdownMenuTriggerDirective,
        UiDropdownMenuPortalComponent,
        UiDropdownMenuContentComponent,
        UiDropdownMenuItemComponent,
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            id="avatar-examples"
            class="example-card-host--wide"
            title="Avatar"
            description="Show a profile photo with a status badge, then try initials when the photo fails to load."
            packageName="@ui/components/avatar"
        >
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
                            <ui-avatar-image
                                [src]="avatarUsers[0].src"
                                [alt]="avatarUsers[0].name"
                            />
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
                                [attr.data-example]="
                                    invited ? 'avatar-group-icon' : 'avatar-groups'
                                "
                            >
                                <span class="text-sm text-muted-foreground @min-[30rem]:w-20">
                                    {{ invited ? 'Invited' : 'Active' }}
                                </span>
                                @for (size of avatarSizes; track size) {
                                    <ui-avatar-group
                                        [class]="
                                            size === 'lg' ? '-space-x-4 @min-[18em]:-space-x-2' : ''
                                        "
                                        role="group"
                                        [attr.aria-label]="
                                            invited ? 'Invited members' : 'Team members'
                                        "
                                    >
                                        @for (user of avatarUsers; track user.name) {
                                            <ui-avatar [size]="size">
                                                <ui-avatar-image
                                                    [src]="user.src"
                                                    [alt]="user.name"
                                                />
                                                <ui-avatar-fallback>
                                                    {{ user.initials }}
                                                </ui-avatar-fallback>
                                            </ui-avatar>
                                        }
                                        @if (invited) {
                                            <ui-avatar-group-count
                                                role="img"
                                                aria-label="Other members"
                                            >
                                                <ui-icon [icon]="plusIcon" />
                                            </ui-avatar-group-count>
                                        } @else {
                                            <ui-avatar-group-count
                                                role="img"
                                                aria-label="Three more members"
                                            >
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
                                <ui-dropdown-menu-item
                                    (click)="avatarMenuAction.set('Profile opened')"
                                >
                                    Profile
                                </ui-dropdown-menu-item>
                                <ui-dropdown-menu-item
                                    (click)="avatarMenuAction.set('Settings opened')"
                                >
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
                <div
                    class="col-span-full flex flex-wrap items-center justify-between gap-3 border-t pt-4"
                >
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
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvatarDetailedExamplesComponent {
    /**
     * Lucide plus icon for the badge and member count.
     *
     * A named import lets the bundler drop unused icons. The avatar components handle sizing
     * and centering without offsets in the example.
     */
    protected readonly plusIcon = Plus;
    protected readonly menuIcon = ChevronDown;

    /**
     * Decorative Lucide icon for the missing-photo example. The fallback supplies the
     * accessible name.
     */
    protected readonly userIcon = User;

    /**
     * Local portraits and labels for fictional members, used to compare avatar sizes and
     * groups.
     *
     * The fixed, nonempty list also drives photo cycling. Separate initials exercise projection
     * of preformatted text.
     */
    protected readonly avatarUsers = [
        {
            name: 'Alina Davis',
            initials: 'AD',
            src: 'demo-data/avatars/alina.jpg',
        },
        {
            name: 'Marcus Lewis',
            initials: 'ML',
            src: 'demo-data/avatars/marcus.jpg',
        },
        {
            name: 'Hana Kim',
            initials: 'HK',
            src: 'demo-data/avatars/hana.jpg',
        },
    ] as const;

    /**
     * All supported sizes, smallest first. Individual avatars, badges, and groups use the same
     * order.
     */
    protected readonly avatarSizes: readonly UiAvatarSize[] = ['sm', 'default', 'lg'];

    /**
     * Local text direction for checking logical spacing without changing the rest of the page.
     */
    protected readonly avatarDirection = signal<'ltr' | 'rtl'>('ltr');

    /**
     * The card inherits the page palette until its local toggle overrides it. A site theme
     * change restores inheritance.
     */
    protected readonly avatarDark = linkedSignal(inject(ThemeService).isDarkTheme);

    /**
     * Menu action result, also announced through an aria-live region.
     */
    protected readonly avatarMenuAction = signal('Select a profile action.');

    /**
     * Switches to an invalid image to exercise the fallback.
     */
    protected readonly avatarBroken = signal(false);

    /**
     * Most recent state emitted by the image's public output.
     */
    protected readonly avatarStatus = signal<UiAvatarImageLoadingStatus>('idle');

    /**
     * Current photo index, which wraps within avatarUsers.
     */
    private readonly avatarIndex = signal(0);

    /**
     * Keeps the name, initials, and image source tied to one member. A loading error changes
     * only the image and preserves the selected profile.
     */
    protected readonly selectedMember = computed(() => this.avatarUsers[this.avatarIndex()]);

    /**
     * Selects the current photo or an invalid image to trigger a decoding error.
     *
     * A data URL avoids requests to a missing route. Taking the index modulo the length of a
     * fixed, nonempty list keeps it in range.
     */
    protected readonly selectedAvatarSource = computed<string>(() =>
        this.avatarBroken() ? 'data:image/png;base64,AA==' : this.selectedMember().src,
    );

    /**
     * Converts the image loading state to a visible label.
     *
     * Keys match the public image state union. The aria-live region announces the label when
     * the signal changes.
     */
    protected readonly avatarStatusLabel = computed<string>(
        () =>
            ({
                idle: 'No photo selected',
                loading: 'Loading photo…',
                loaded: 'Photo loaded',
                error: 'Fallback text displayed',
            })[this.avatarStatus()],
    );

    /**
     * Advances to the next photo and leaves the invalid-image example.
     *
     * The component stays mounted across profile changes to exercise loading state resets and
     * handling of stale image events.
     */
    protected changeAvatar(): void {
        this.avatarBroken.set(false);
        this.avatarIndex.update((index) => (index + 1) % this.avatarUsers.length);
    }

    /**
     * Toggles the entire example between LTR and RTL.
     *
     * Member order, badge placement, and logical spacing follow the direction. The counter
     * preserves the order of its sign and digits.
     */
    protected toggleAvatarDirection(): void {
        this.avatarDirection.update((direction) => (direction === 'ltr' ? 'rtl' : 'ltr'));
    }

    /**
     * Switches between the selected photo and an invalid image.
     *
     * Keeping the member index lets us retry the same photo after an error.
     */
    protected toggleAvatarError(): void {
        this.avatarBroken.update((broken) => !broken);
    }

    /**
     * Toggles the local avatar theme for color comparisons.
     *
     * Preserve loading state and group membership so outline, fallback background, and ring
     * differences remain visible across themes.
     */
    protected toggleAvatarTheme(): void {
        this.avatarDark.update((dark) => !dark);
    }
}

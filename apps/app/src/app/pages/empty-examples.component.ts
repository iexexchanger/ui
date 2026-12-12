import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { Bell, CloudUpload, Folder, Plus, Search } from '@lucide/icons';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiEmptyComponent,
    UiEmptyHeaderComponent,
    UiEmptyMediaComponent,
    UiEmptyTitleComponent,
    UiEmptyDescriptionComponent,
    UiEmptyContentComponent,
} from '@ui/components/empty';
import {
    UiInputGroupComponent,
    UiInputGroupInputDirective,
    UiInputGroupAddonComponent,
} from '@ui/components/input-group';
import {
    UiAvatarComponent,
    UiAvatarFallbackComponent,
    UiAvatarGroupComponent,
} from '@ui/components/avatar';

/**
 * Demonstrates empty states for projects, files, search, and users. Actions update a local
 * signal without network requests or background timers.
 */
@Component({
    selector: 'iex-empty-examples',
    imports: [
        UiIconComponent,
        UiButtonComponent,
        UiEmptyComponent,
        UiEmptyHeaderComponent,
        UiEmptyMediaComponent,
        UiEmptyTitleComponent,
        UiEmptyDescriptionComponent,
        UiEmptyContentComponent,
        UiInputGroupComponent,
        UiInputGroupInputDirective,
        UiInputGroupAddonComponent,
        UiAvatarComponent,
        UiAvatarFallbackComponent,
        UiAvatarGroupComponent,
    ],
    template: `
        <div [class.dark]="dark()" class="min-w-0 rounded-xl bg-background text-foreground">
            <div class="mb-6 flex flex-wrap items-center gap-3">
                <button
                    uiButton
                    variant="outline"
                    size="sm"
                    [attr.aria-pressed]="dark()"
                    (click)="dark.set(!dark())"
                >
                    Dark Empty theme
                </button>
                <p role="status" class="text-sm text-muted-foreground">{{ status() }}</p>
            </div>
            <div class="grid min-w-0 gap-6 lg:grid-cols-2">
                <section data-example="empty-projects" class="min-w-0">
                    <ui-empty>
                        <ui-empty-header>
                            <ui-empty-media variant="icon">
                                <ui-icon [icon]="folder" />
                            </ui-empty-media>
                            <ui-empty-title>No projects yet</ui-empty-title>
                            <ui-empty-description>
                                Create your first project or import an existing one to get started.
                            </ui-empty-description>
                        </ui-empty-header>
                        <ui-empty-content>
                            <div class="flex flex-wrap justify-center gap-2">
                                <button uiButton (click)="record('New project created')">
                                    <ui-icon [icon]="plus" />
                                    Create project
                                </button>
                                <button
                                    uiButton
                                    variant="outline"
                                    (click)="record('Project import selected')"
                                >
                                    Import
                                </button>
                            </div>
                            <a uiButton variant="link" href="foundations">Learn more</a>
                        </ui-empty-content>
                    </ui-empty>
                </section>
                <section data-example="empty-outline" class="min-w-0">
                    <ui-empty class="h-full border">
                        <ui-empty-header>
                            <ui-empty-media variant="icon">
                                <ui-icon [icon]="cloud" />
                            </ui-empty-media>
                            <ui-empty-title>Your cloud storage is empty</ui-empty-title>
                            <ui-empty-description>
                                Upload files to access them across your devices.
                            </ui-empty-description>
                        </ui-empty-header>
                        <ui-empty-content>
                            <button
                                uiButton
                                variant="outline"
                                (click)="record('File upload selected')"
                            >
                                Upload files
                            </button>
                        </ui-empty-content>
                    </ui-empty>
                </section>
                <section data-example="empty-background" class="min-w-0">
                    <ui-empty class="h-full bg-muted/50">
                        <ui-empty-header>
                            <ui-empty-media variant="icon">
                                <ui-icon [icon]="bell" />
                            </ui-empty-media>
                            <ui-empty-title>No new notifications</ui-empty-title>
                            <ui-empty-description>
                                Updates will appear here when they are available.
                            </ui-empty-description>
                        </ui-empty-header>
                        <ui-empty-content>
                            <button
                                uiButton
                                variant="outline"
                                (click)="record('Notifications updated')"
                            >
                                Refresh
                            </button>
                        </ui-empty-content>
                    </ui-empty>
                </section>
                <section data-example="empty-search" class="min-w-0">
                    <ui-empty class="border">
                        <ui-empty-header>
                            <ui-empty-title>404 — page not found</ui-empty-title>
                            <ui-empty-description>
                                Try finding a page by its title.
                            </ui-empty-description>
                        </ui-empty-header>
                        <ui-empty-content>
                            <ui-input-group class="w-full">
                                <input
                                    uiInputGroupInput
                                    aria-label="Search pages"
                                    placeholder="Page title…"
                                />
                                <ui-input-group-addon>
                                    <ui-icon [icon]="search" />
                                </ui-input-group-addon>
                            </ui-input-group>
                            <ui-empty-description>
                                Need help?
                                <a href="forms">Open form examples</a>
                            </ui-empty-description>
                        </ui-empty-content>
                    </ui-empty>
                </section>
                <section data-example="empty-avatar" class="min-w-0">
                    <ui-empty class="border">
                        <ui-empty-header>
                            <ui-empty-media>
                                <ui-avatar size="lg">
                                    <ui-avatar-fallback>AK</ui-avatar-fallback>
                                </ui-avatar>
                            </ui-empty-media>
                            <ui-empty-title>User is offline</ui-empty-title>
                            <ui-empty-description>
                                Alexander will return later. You can go back to the member list.
                            </ui-empty-description>
                        </ui-empty-header>
                        <ui-empty-content>
                            <a uiButton variant="outline" href="foundations#avatar-examples">
                                Members
                            </a>
                        </ui-empty-content>
                    </ui-empty>
                </section>
                <section data-example="empty-avatar-group" class="min-w-0" dir="rtl">
                    <ui-empty class="border">
                        <ui-empty-header>
                            <ui-empty-media>
                                <ui-avatar-group>
                                    <ui-avatar>
                                        <ui-avatar-fallback>A</ui-avatar-fallback>
                                    </ui-avatar>
                                    <ui-avatar>
                                        <ui-avatar-fallback>B</ui-avatar-fallback>
                                    </ui-avatar>
                                    <ui-avatar>
                                        <ui-avatar-fallback>C</ui-avatar-fallback>
                                    </ui-avatar>
                                </ui-avatar-group>
                            </ui-empty-media>
                            <ui-empty-title>Your team is ready</ui-empty-title>
                            <ui-empty-description>
                                Avatar group with right-to-left direction.
                            </ui-empty-description>
                        </ui-empty-header>
                        <ui-empty-content>
                            <button uiButton variant="outline" (click)="record('Members invited')">
                                Invite members
                            </button>
                        </ui-empty-content>
                    </ui-empty>
                </section>
            </div>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyExamplesComponent {
    readonly dark = signal(false);
    readonly status = signal('');
    protected readonly folder = Folder;
    protected readonly cloud = CloudUpload;
    protected readonly bell = Bell;
    protected readonly search = Search;
    protected readonly plus = Plus;

    /**
     * Reports the action result in the shared accessible status region.
     */
    protected record(message: string): void {
        this.status.set(message);
    }
}

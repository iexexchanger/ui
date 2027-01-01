import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiIconComponent } from '@ui/utils';
import {
    ArrowRight,
    Check,
    CircleCheck,
    Clock,
    GitBranch,
    Info,
    Paperclip,
    TriangleExclamationPoint,
} from '@lucide/icons';
import {
    UiMarkerComponent,
    UiMarkerContentComponent,
    UiMarkerIconComponent,
} from '@ui/components/marker';
import { UiButtonComponent } from '@ui/components/button';
import { UiSpinnerComponent } from '@ui/components/spinner';

/**
 * Shows system entries in a feed with variants, statuses, actions, and a shimmer effect.
 *
 * Lucide icons share a compact area. Theme and direction controls update the same elements
 * without duplicating the markup. The icon-only marker exposes its meaning as a named image.
 */
@Component({
    selector: 'iex-marker-examples',
    imports: [
        RouterLink,
        UiIconComponent,
        UiMarkerComponent,
        UiMarkerIconComponent,
        UiMarkerContentComponent,
        UiButtonComponent,
        UiSpinnerComponent,
    ],
    host: { class: 'block min-w-0 w-full' },
    template: `
        <div
            class="grid min-w-0 grid-cols-1 items-start gap-8 rounded-lg bg-background p-4 text-foreground sm:grid-cols-2"
            [dir]="direction()"
            [class.dark]="dark()"
            data-example="marker-showcase"
        >
            <section class="grid min-w-0 grid-cols-1 gap-4">
                <h3 class="text-sm font-medium">System records</h3>
                <ui-marker>
                    <ui-marker-icon><ui-icon [icon]="icons.check" /></ui-marker-icon>
                    <ui-marker-content>All changes saved.</ui-marker-content>
                </ui-marker>
                <ui-marker>
                    <ui-marker-icon><ui-icon [icon]="icons.branch" /></ui-marker-icon>
                    <ui-marker-content>
                        Branch
                        <span class="font-medium text-foreground">feature/marker</span>
                        merged.
                    </ui-marker-content>
                </ui-marker>
                <ui-marker>
                    <ui-marker-icon><ui-icon [icon]="icons.clock" /></ui-marker-icon>
                    <ui-marker-content>Updated 5 minutes ago.</ui-marker-content>
                </ui-marker>
            </section>

            <section class="grid min-w-0 grid-cols-1 gap-4">
                <h3 class="text-sm font-medium">Three variants</h3>
                <ui-marker><ui-marker-content>Standard record</ui-marker-content></ui-marker>
                <ui-marker variant="border">
                    <ui-marker-content>Bottom edge</ui-marker-content>
                </ui-marker>
                <ui-marker variant="separator">
                    <ui-marker-content>Today</ui-marker-content>
                </ui-marker>
            </section>

            <section class="grid min-w-0 grid-cols-1 gap-4">
                <h3 class="text-sm font-medium">Statuses</h3>
                <ui-marker role="status">
                    <ui-marker-icon><ui-spinner size="sm" [showTrack]="false" /></ui-marker-icon>
                    <ui-marker-content>Syncing changes…</ui-marker-content>
                </ui-marker>
                <ui-marker class="text-success-foreground">
                    <ui-marker-icon><ui-icon [icon]="icons.success" /></ui-marker-icon>
                    <ui-marker-content>Deployment completed</ui-marker-content>
                </ui-marker>
                <ui-marker class="text-warning-foreground">
                    <ui-marker-icon><ui-icon [icon]="icons.warning" /></ui-marker-icon>
                    <ui-marker-content>Review required</ui-marker-content>
                </ui-marker>
            </section>

            <section class="grid min-w-0 grid-cols-1 gap-4">
                <h3 class="text-sm font-medium">Shimmering text</h3>
                <ui-marker role="status">
                    <ui-marker-icon><ui-spinner size="sm" [showTrack]="false" /></ui-marker-icon>
                    <ui-marker-content class="shimmer">Preparing a reply…</ui-marker-content>
                </ui-marker>
                <ui-marker variant="separator">
                    <ui-marker-content class="shimmer" style="--shimmer-duration: 3s">
                        Processing data
                    </ui-marker-content>
                </ui-marker>
                <ui-marker variant="border">
                    <ui-marker-content class="shimmer" style="--shimmer-spread: 32px">
                        Loading report…
                    </ui-marker-content>
                </ui-marker>
            </section>

            <section class="grid min-w-0 grid-cols-1 gap-4">
                <h3 class="text-sm font-medium">Feed separators</h3>
                <ui-marker variant="separator">
                    <ui-marker-content>September 12</ui-marker-content>
                </ui-marker>
                <p class="rounded-lg bg-muted px-3 py-2 text-sm">
                    The team updated the project settings.
                </p>
                <ui-marker variant="separator" class="text-xs">
                    <ui-marker-icon><ui-icon [icon]="icons.info" /></ui-marker-icon>
                    <ui-marker-content>Start a new session</ui-marker-content>
                </ui-marker>
                <ui-marker variant="separator">
                    <ui-marker-content>
                        Long system messages wrap on narrow screens
                    </ui-marker-content>
                </ui-marker>
            </section>

            <section class="grid min-w-0 grid-cols-1 gap-4">
                <h3 class="text-sm font-medium">Links and buttons</h3>
                <a uiMarker routerLink="/foundations" fragment="badge-examples">
                    <ui-marker-icon><ui-icon [icon]="icons.arrow" /></ui-marker-icon>
                    <ui-marker-content>Explore Badge</ui-marker-content>
                </a>
                <ui-marker>
                    <ui-marker-icon><ui-icon [icon]="icons.clip" /></ui-marker-icon>
                    <ui-marker-content>
                        Resources are available in
                        <a routerLink="/data-display" fragment="collapsible-examples">details</a>
                        .
                    </ui-marker-content>
                </ui-marker>
                <button
                    uiMarker
                    type="button"
                    (click)="acknowledge()"
                    class="cursor-pointer rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                >
                    <ui-marker-icon><ui-icon [icon]="icons.check" /></ui-marker-icon>
                    <ui-marker-content>Mark as read</ui-marker-content>
                </button>
                <p role="status" class="text-xs text-muted-foreground">
                    {{ acknowledged() ? 'Marked as read' : 'The action runs when clicked' }}
                </p>
            </section>

            <section class="grid min-w-0 grid-cols-1 gap-4">
                <h3 class="text-sm font-medium">Placement and size</h3>
                <ui-marker class="flex-col gap-1">
                    <ui-marker-icon><ui-icon [icon]="icons.success" /></ui-marker-icon>
                    <ui-marker-content>Validation complete</ui-marker-content>
                </ui-marker>
                <ui-marker class="text-xs">
                    <ui-marker-icon><ui-icon [icon]="icons.check" /></ui-marker-icon>
                    <ui-marker-content>Compact record</ui-marker-content>
                </ui-marker>
                <ui-marker class="w-auto" role="img" aria-label="Changes saved">
                    <ui-marker-icon><ui-icon [icon]="icons.check" /></ui-marker-icon>
                </ui-marker>
            </section>

            <section class="grid min-w-0 grid-cols-1 gap-4">
                <h3 class="text-sm font-medium">Theme and direction</h3>
                <div class="flex flex-wrap gap-2">
                    <button
                        uiButton
                        variant="outline"
                        size="sm"
                        (click)="toggleTheme()"
                        [attr.aria-pressed]="dark()"
                    >
                        Dark Marker theme
                    </button>
                    <button
                        uiButton
                        variant="outline"
                        size="sm"
                        (click)="toggleDirection()"
                        [attr.aria-pressed]="direction() === 'rtl'"
                    >
                        RTL Marker
                    </button>
                </div>
                <p class="text-xs text-muted-foreground">
                    Reduced motion disables the shimmer effect.
                </p>
            </section>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MarkerExamplesComponent {
    protected readonly dark = signal(false);
    protected readonly direction = signal<'ltr' | 'rtl'>('ltr');
    protected readonly acknowledged = signal(false);
    protected readonly icons = {
        check: Check,
        branch: GitBranch,
        clock: Clock,
        success: CircleCheck,
        warning: TriangleExclamationPoint,
        info: Info,
        arrow: ArrowRight,
        clip: Paperclip,
    } as const;

    /**
     * Runs a button action and announces the result locally. Other examples retain their data,
     * and the action makes no server requests.
     */
    protected acknowledge(): void {
        this.acknowledged.set(true);
    }

    /**
     * Changes the demo theme independently of the surrounding page. Components continue to use
     * semantic color tokens.
     */
    protected toggleTheme(): void {
        this.dark.update((value) => !value);
    }

    /**
     * Changes text direction to check logical spacing and text layout. Entries retain their
     * state across LTR and RTL.
     */
    protected toggleDirection(): void {
        this.direction.update((value) => (value === 'ltr' ? 'rtl' : 'ltr'));
    }
}

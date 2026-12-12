import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { Bell, Italic, LayoutGrid, LetterB, List, Mail, Underline } from '@lucide/icons';
import { UiToggleGroupComponent, UiToggleGroupItemComponent } from '@ui/components/toggle-group';
import type { UiToggleGroupSize, UiToggleGroupValue } from '@ui/components/toggle-group';

/**
 * Demonstrates sizes, spacing, and connected toggles on native buttons. Each group has
 * independent state so comparisons leave neighboring groups intact.
 */
@Component({
    selector: 'iex-toggle-group-examples',
    imports: [UiIconComponent, UiToggleGroupComponent, UiToggleGroupItemComponent],
    template: `
        <div class="grid min-w-0 gap-8 md:grid-cols-2 xl:grid-cols-3">
            <section class="min-w-0 space-y-3">
                <h3 class="text-sm font-medium">Notification channels</h3>
                <ui-toggle-group
                    type="multiple"
                    variant="outline"
                    [(value)]="channels"
                    aria-label="Notification channels"
                >
                    <ui-toggle-group-item value="email">
                        <ui-icon [icon]="emailIcon" />
                        Email
                    </ui-toggle-group-item>
                    <ui-toggle-group-item value="push">
                        <ui-icon [icon]="bellIcon" />
                        Push
                    </ui-toggle-group-item>
                    <ui-toggle-group-item value="webhook">Webhook</ui-toggle-group-item>
                </ui-toggle-group>
                <p class="text-xs text-muted-foreground">
                    40 px high with an 8 px gap. Multiple channels can be selected.
                </p>
            </section>
            <section class="min-w-0 space-y-3">
                <h3 class="text-sm font-medium">Sizes</h3>
                @for (size of sizes; track size) {
                    <div class="flex min-w-0 flex-wrap items-center gap-3">
                        <span class="w-14 text-xs text-muted-foreground">{{ size }}</span>
                        <ui-toggle-group
                            [size]="size"
                            variant="outline"
                            [defaultValue]="'list'"
                            [attr.aria-label]="'View: ' + size"
                        >
                            <ui-toggle-group-item value="list" aria-label="List">
                                <ui-icon [icon]="listIcon" />
                            </ui-toggle-group-item>
                            <ui-toggle-group-item value="grid" aria-label="Grid">
                                <ui-icon [icon]="gridIcon" />
                            </ui-toggle-group-item>
                        </ui-toggle-group>
                    </div>
                }
            </section>
            <section class="min-w-0 space-y-3">
                <h3 class="text-sm font-medium">Connected buttons</h3>
                <ui-toggle-group
                    [spacing]="0"
                    variant="outline"
                    defaultValue="all"
                    aria-label="Message status"
                >
                    <ui-toggle-group-item value="all">All</ui-toggle-group-item>
                    <ui-toggle-group-item value="unread">Unread</ui-toggle-group-item>
                </ui-toggle-group>
                <p class="text-xs text-muted-foreground">
                    spacing="0" joins borders and outer corners.
                </p>
            </section>
            <section class="min-w-0 space-y-3">
                <h3 class="text-sm font-medium">Lucide icons</h3>
                <ui-toggle-group type="multiple" [defaultValue]="['bold']" aria-label="Formatting">
                    <ui-toggle-group-item value="bold" aria-label="Bold">
                        <ui-icon [icon]="boldIcon" />
                    </ui-toggle-group-item>
                    <ui-toggle-group-item value="italic" aria-label="Italic">
                        <ui-icon [icon]="italicIcon" />
                    </ui-toggle-group-item>
                    <ui-toggle-group-item value="underline" aria-label="Underlined">
                        <ui-icon [icon]="underlineIcon" />
                    </ui-toggle-group-item>
                </ui-toggle-group>
            </section>
            <section class="min-w-0 space-y-3">
                <h3 class="text-sm font-medium">Vertical group</h3>
                <ui-toggle-group
                    orientation="vertical"
                    [spacing]="0"
                    variant="outline"
                    defaultValue="list"
                    aria-label="List placement"
                >
                    <ui-toggle-group-item value="list">
                        <ui-icon [icon]="listIcon" />
                        List
                    </ui-toggle-group-item>
                    <ui-toggle-group-item value="grid">
                        <ui-icon [icon]="gridIcon" />
                        Grid
                    </ui-toggle-group-item>
                </ui-toggle-group>
            </section>
            <section class="min-w-0 space-y-3" dir="rtl">
                <h3 class="text-sm font-medium">RTL and disabled items</h3>
                <ui-toggle-group
                    variant="outline"
                    defaultValue="list"
                    aria-label="Right-to-left layout"
                >
                    <ui-toggle-group-item value="list" aria-label="List">
                        <ui-icon [icon]="listIcon" />
                    </ui-toggle-group-item>
                    <ui-toggle-group-item value="grid" aria-label="Grid">
                        <ui-icon [icon]="gridIcon" />
                    </ui-toggle-group-item>
                    <ui-toggle-group-item value="locked" disabled>Disabled</ui-toggle-group-item>
                </ui-toggle-group>
            </section>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToggleGroupExamplesComponent {
    protected readonly sizes: readonly UiToggleGroupSize[] = ['xs', 'sm', 'default', 'lg'];
    protected readonly channels = signal<UiToggleGroupValue>(['email']);
    protected readonly boldIcon = LetterB;
    protected readonly italicIcon = Italic;
    protected readonly underlineIcon = Underline;
    protected readonly listIcon = List;
    protected readonly gridIcon = LayoutGrid;
    protected readonly emailIcon = Mail;
    protected readonly bellIcon = Bell;
}

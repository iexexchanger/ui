import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiSeparatorComponent } from '@ui/components/separator';

/**
 * Demonstrates semantic and decorative separators in regular and reversed layouts. Vertical
 * lines follow the text height without a fixed container height.
 */
@Component({
    selector: 'iex-separator-examples',
    imports: [UiSeparatorComponent],
    host: { class: 'block min-w-0 w-full' },
    template: `
        <div class="grid min-w-0 items-start gap-8 py-2 sm:grid-cols-2">
            <section class="space-y-4" aria-label="Horizontal separator">
                <div class="space-y-1">
                    <h3 class="text-sm font-medium">Workspace settings</h3>
                    <p class="text-sm text-muted-foreground">
                        Manage team access and notifications.
                    </p>
                </div>
                <ui-separator />
                <div class="flex items-center gap-4 text-sm" data-example="separator-vertical">
                    <span>Overview</span>
                    <ui-separator orientation="vertical" decorative />
                    <span>Team</span>
                    <ui-separator orientation="vertical" decorative />
                    <span>Access</span>
                </div>
            </section>
            <section class="space-y-4" aria-label="List with separators">
                <h3 class="text-sm font-medium">Recent documents</h3>
                <div class="space-y-3 text-sm">
                    <p>Team handbook</p>
                    <hr uiSeparator />
                    <p>Interface design</p>
                    <hr uiSeparator />
                    <p>Next release plan</p>
                </div>
            </section>
            <section class="space-y-4" aria-label="Menu with descriptions">
                <h3 class="text-sm font-medium">Separating menu sections</h3>
                <div class="flex items-center gap-4 text-sm" data-example="separator-menu">
                    <div class="min-w-0 space-y-1">
                        <p class="font-medium">Settings</p>
                        <p class="text-xs text-muted-foreground">Project settings</p>
                    </div>
                    <ui-separator orientation="vertical" decorative />
                    <div class="min-w-0 space-y-1">
                        <p class="font-medium">Account</p>
                        <p class="text-xs text-muted-foreground">Profile and access</p>
                    </div>
                </div>
            </section>
            <section class="space-y-3" aria-label="Reverse direction">
                <h3 class="text-sm font-medium">Reverse direction · RTL</h3>
                <div dir="rtl" class="flex items-center gap-4 text-sm" data-example="separator-rtl">
                    <span>Overview</span>
                    <ui-separator orientation="vertical" decorative />
                    <span>Team</span>
                    <ui-separator orientation="vertical" decorative />
                    <span>Access</span>
                </div>
            </section>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeparatorExamplesComponent {}

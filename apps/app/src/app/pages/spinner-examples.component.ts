import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RefreshCw } from '@lucide/icons';
import { UiBadgeComponent } from '@ui/components/badge';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiEmptyComponent,
    UiEmptyDescriptionComponent,
    UiEmptyHeaderComponent,
    UiEmptyMediaComponent,
    UiEmptyTitleComponent,
} from '@ui/components/empty';
import {
    UiInputGroupComponent,
    UiInputGroupAddonComponent,
    UiInputGroupInputDirective,
} from '@ui/components/input-group';
import { UiSpinnerComponent } from '@ui/components/spinner';
import { UiToggleComponent } from '@ui/components/toggle';

/**
 * Gallery of spinner sizes and common layouts.
 *
 * Buttons, badges, and fields use the same Spinner without local SVG adjustments. Progress
 * changes on user input and CSS handles continuous rotation. The examples need no network
 * requests or timers.
 */
@Component({
    selector: 'iex-spinner-examples',
    imports: [
        UiSpinnerComponent,
        UiButtonComponent,
        UiBadgeComponent,
        UiToggleComponent,
        UiInputGroupComponent,
        UiInputGroupAddonComponent,
        UiInputGroupInputDirective,
        UiEmptyComponent,
        UiEmptyHeaderComponent,
        UiEmptyMediaComponent,
        UiEmptyTitleComponent,
        UiEmptyDescriptionComponent,
    ],
    template: `
        <div
            [class.dark]="dark()"
            class="min-w-0 rounded-xl bg-background p-3 text-foreground sm:p-4"
        >
            <div class="grid min-w-0 gap-8 md:grid-cols-2">
                <section class="space-y-3" data-example="spinner-basic">
                    <h3 class="text-sm font-medium">Default indicator</h3>
                    <ui-spinner />
                    <p class="text-sm text-muted-foreground">
                        16 px, inherited text color and continuous linear rotation.
                    </p>
                </section>

                <section class="space-y-3" data-example="spinner-sizes">
                    <h3 class="text-sm font-medium">Sizes</h3>
                    <div class="flex flex-wrap items-center gap-5">
                        @for (sizeClass of sizeClasses; track sizeClass) {
                            <ui-spinner
                                [class]="sizeClass"
                                [aria-label]="'Loading: ' + sizeClass"
                            />
                        }
                    </div>
                    <p class="text-xs text-muted-foreground">12 · 16 · 24 · 32 px</p>
                </section>

                <section class="space-y-3" data-example="spinner-button">
                    <h3 class="text-sm font-medium">In buttons</h3>
                    <div class="flex flex-wrap gap-3">
                        <button uiButton disabled>
                            <ui-spinner decorative data-icon="inline-start" />
                            Sending
                        </button>
                        <button uiButton variant="outline" disabled>
                            Saving
                            <ui-spinner decorative data-icon="inline-end" />
                        </button>
                        <button
                            uiButton
                            variant="outline"
                            size="icon"
                            disabled
                            aria-label="Loading"
                        >
                            <ui-spinner decorative />
                        </button>
                    </div>
                    <div class="flex flex-wrap items-center gap-3">
                        <button uiButton size="xs" variant="outline" disabled>
                            <ui-spinner size="xs" decorative data-icon="inline-start" />
                            Small
                        </button>
                        <button uiButton size="sm" variant="outline" disabled>
                            <ui-spinner class="size-3.5" decorative data-icon="inline-start" />
                            Compact
                        </button>
                        <button uiButton size="lg" variant="outline" disabled>
                            <ui-spinner decorative data-icon="inline-start" />
                            Large
                        </button>
                    </div>
                </section>

                <section class="space-y-3" data-example="spinner-badge">
                    <h3 class="text-sm font-medium">In a Badge</h3>
                    <div class="flex flex-wrap gap-3">
                        <ui-badge>
                            <ui-spinner size="xs" decorative data-icon="inline-start" />
                            Sync
                        </ui-badge>
                        <ui-badge variant="secondary">
                            <ui-spinner size="xs" decorative data-icon="inline-start" />
                            Processing
                        </ui-badge>
                        <ui-badge variant="outline">
                            Loading
                            <ui-spinner size="xs" decorative data-icon="inline-end" />
                        </ui-badge>
                    </div>
                </section>

                <section class="space-y-3" data-example="spinner-input-group">
                    <h3 class="text-sm font-medium">In an Input Group</h3>
                    <ui-input-group>
                        <input
                            uiInputGroupInput
                            placeholder="Search documents…"
                            aria-label="Search documents"
                        />
                        <ui-input-group-addon>
                            <ui-spinner label="Search documents" />
                        </ui-input-group-addon>
                    </ui-input-group>
                    <ui-input-group>
                        <input
                            uiInputGroupInput
                            value="September report"
                            aria-label="Document name"
                            readonly
                        />
                        <ui-input-group-addon align="inline-end">
                            <ui-spinner label="Saving document" />
                        </ui-input-group-addon>
                    </ui-input-group>
                </section>

                <section class="space-y-3" data-example="spinner-item">
                    <h3 class="text-sm font-medium">Status row</h3>
                    <div class="flex min-w-0 items-center gap-3 rounded-xl border p-4">
                        <ui-spinner label="Report preparation" />
                        <div class="min-w-0 space-y-1">
                            <p class="text-sm font-medium">Preparing your report</p>
                            <p class="text-xs text-muted-foreground">
                                This may take a few seconds.
                            </p>
                        </div>
                    </div>
                </section>

                <section class="space-y-3 md:col-span-2" data-example="spinner-empty">
                    <h3 class="text-sm font-medium">In an Empty state</h3>
                    <ui-empty class="rounded-xl border border-dashed">
                        <ui-empty-header>
                            <ui-empty-media variant="icon">
                                <ui-spinner class="size-6" label="File processing" />
                            </ui-empty-media>
                            <ui-empty-title>Processing files</ui-empty-title>
                            <ui-empty-description>
                                Please wait while we prepare your documents.
                            </ui-empty-description>
                        </ui-empty-header>
                    </ui-empty>
                </section>

                <section class="space-y-3" data-example="spinner-custom">
                    <h3 class="text-sm font-medium">Icon and color</h3>
                    <div class="flex flex-wrap items-center gap-5">
                        <ui-spinner [icon]="refreshIcon" label="Updating" />
                        <ui-spinner class="size-6 text-primary" label="Loading the main section" />
                        <ui-spinner tone="muted" label="Background loading" />
                        <ui-spinner tone="destructive" label="Retry" />
                    </div>
                </section>

                <section class="space-y-3" data-example="spinner-rtl" dir="rtl">
                    <h3 class="text-sm font-medium">Right to left</h3>
                    <div class="flex flex-wrap gap-3">
                        <button uiButton disabled>
                            <ui-spinner decorative data-icon="inline-start" />
                            جارٍ التحميل
                        </button>
                        <ui-badge variant="outline">
                            <ui-spinner size="xs" decorative data-icon="inline-start" />
                            تحديث
                        </ui-badge>
                    </div>
                </section>

                <section class="space-y-3" data-example="spinner-progress">
                    <h3 class="text-sm font-medium">Measurable progress</h3>
                    <div class="flex flex-wrap items-center gap-5">
                        <ui-spinner
                            size="xl"
                            [percent]="progress()"
                            showValue
                            label="Report upload"
                        />
                        <ui-spinner
                            size="2xl"
                            [percent]="progress()"
                            labelPosition="overlay"
                            showValue
                            label="Processing report"
                        />
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <button uiButton variant="outline" (click)="advanceProgress()">+25%</button>
                        <button uiButton variant="ghost" (click)="progress.set(0)">Reset</button>
                    </div>
                </section>

                <section class="space-y-3" data-example="spinner-additional">
                    <h3 class="text-sm font-medium">Additional variants</h3>
                    <div class="flex flex-wrap items-center gap-5">
                        <ui-spinner variant="dots" size="lg" label="Loading" />
                        <ui-spinner variant="bars" size="lg" label="Sync" />
                        <ui-spinner variant="pulse" label="Waiting" />
                        <ui-spinner size="lg" showLabel label="Saving…" />
                    </div>
                </section>
            </div>
            <div class="mt-6 flex flex-wrap gap-3 border-t pt-4">
                <button uiToggle variant="outline" [(pressed)]="dark">Dark theme</button>
                <p class="self-center text-xs text-muted-foreground">
                    The system reduced-motion setting disables animation.
                </p>
            </div>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SpinnerExamplesComponent {
    protected readonly refreshIcon = RefreshCw;
    protected readonly sizeClasses = ['size-3', 'size-4', 'size-6', 'size-8'] as const;
    protected readonly progress = signal(50);
    protected readonly dark = signal(false);

    /**
     * Advances progress up to 100%. Manual control lets users inspect completion without
     * waiting for a timer.
     */
    protected advanceProgress(): void {
        this.progress.update((value) => Math.min(100, value + 25));
    }
}

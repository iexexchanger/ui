import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiAvatarComponent, UiAvatarFallbackComponent } from '@ui/components/avatar';
import {
    UiHoverCardComponent,
    UiHoverCardContentComponent,
    UiHoverCardTriggerDirective,
} from '@ui/components/hover-card';
import type { UiHoverCardSide } from '@ui/components/hover-card';
import {
    UiDialogComponent,
    UiDialogTriggerDirective,
    UiDialogContentComponent,
    UiDialogTitleComponent,
    UiDialogDescriptionComponent,
} from '@ui/components/dialog';

/**
 * Demonstrates a profile preview, placement options, a shared portal, and nesting in a dialog.
 * Hover cards supplement their links with optional information.
 */
@Component({
    selector: 'iex-hover-card-examples',
    imports: [
        UiButtonComponent,
        UiAvatarComponent,
        UiAvatarFallbackComponent,
        UiHoverCardComponent,
        UiHoverCardContentComponent,
        UiHoverCardTriggerDirective,
        UiDialogComponent,
        UiDialogTriggerDirective,
        UiDialogContentComponent,
        UiDialogTitleComponent,
        UiDialogDescriptionComponent,
    ],
    template: `
        <div
            [class.dark]="dark()"
            class="min-w-0 space-y-8 rounded-xl bg-background text-foreground"
        >
            <button
                uiButton
                variant="outline"
                size="sm"
                [attr.aria-pressed]="dark()"
                (click)="dark.set(!dark())"
            >
                Dark Hover Card theme
            </button>
            <section data-example="hover-profile" class="space-y-3">
                <h3 class="text-sm font-medium">Profile preview</h3>
                <ui-hover-card>
                    <a
                        uiHoverCardTrigger
                        uiButton
                        variant="link"
                        href="foundations#avatar-examples"
                    >
                        iEX UI
                    </a>
                    <ui-hover-card-content class="w-80">
                        <div class="flex gap-4">
                            <ui-avatar><ui-avatar-fallback>iEX</ui-avatar-fallback></ui-avatar>
                            <div class="min-w-0 space-y-1.5">
                                <h4 class="font-semibold">iEX UI</h4>
                                <p>
                                    Angular interface components with consistent themes,
                                    accessibility and responsive composition.
                                </p>
                                <p class="text-xs text-muted-foreground">Design system</p>
                            </div>
                        </div>
                    </ui-hover-card-content>
                </ui-hover-card>
            </section>
            <section data-example="hover-sides" class="space-y-3">
                <h3 class="text-sm font-medium">All placements</h3>
                <div class="flex flex-wrap gap-2">
                    @for (side of sides; track side) {
                        <ui-hover-card>
                            <button
                                uiButton
                                variant="outline"
                                uiHoverCardTrigger
                                [delay]="100"
                                [closeDelay]="100"
                            >
                                {{ side }}
                            </button>
                            <ui-hover-card-content [side]="side">
                                <h4 class="mb-1.5 font-medium">Placement: {{ side }}</h4>
                                <p>The card chooses an available side when space is limited.</p>
                            </ui-hover-card-content>
                        </ui-hover-card>
                    }
                </div>
            </section>
            <section data-example="hover-multiple" class="space-y-3">
                <h3 class="text-sm font-medium">Multiple links, one card</h3>
                <ui-hover-card [openDelay]="150">
                    <div class="flex flex-wrap gap-3">
                        <a
                            uiHoverCardTrigger
                            href="foundations"
                            class="inline-flex items-center text-sm underline underline-offset-4 pointer-coarse:min-h-11"
                        >
                            Foundations
                        </a>
                        <a
                            uiHoverCardTrigger
                            href="forms"
                            class="inline-flex items-center text-sm underline underline-offset-4 pointer-coarse:min-h-11"
                        >
                            Forms
                        </a>
                    </div>
                    <ui-hover-card-content>
                        Both sections share theme tokens, sizing and accessible components.
                    </ui-hover-card-content>
                </ui-hover-card>
            </section>
            <section data-example="hover-controlled" class="flex flex-wrap items-center gap-3">
                <ui-hover-card [(open)]="opened">
                    <button uiButton variant="outline" uiHoverCardTrigger>Controlled card</button>
                    <ui-hover-card-content>
                        State is linked to the page signal through [(open)].
                    </ui-hover-card-content>
                </ui-hover-card>
                <button uiButton variant="secondary" (click)="opened.set(true)">
                    Open programmatically
                </button>
                <button uiButton variant="outline" (click)="opened.set(false)">
                    Close programmatically
                </button>
            </section>
            <section data-example="hover-rtl" dir="rtl">
                <ui-hover-card [openDelay]="100">
                    <button uiButton variant="outline" uiHoverCardTrigger>
                        RTL — logical side
                    </button>
                    <ui-hover-card-content side="inline-end">
                        The logical inline-end in RTL is to the left of the trigger.
                    </ui-hover-card-content>
                </ui-hover-card>
            </section>
            <section data-example="hover-dialog">
                <ui-dialog>
                    <button uiButton variant="outline" uiDialogTrigger>
                        Hover Card inside a dialog
                    </button>
                    <ui-dialog-content>
                        <ui-dialog-title>Preview in a dialog</ui-dialog-title>
                        <ui-dialog-description>
                            Hover over the link. Escape closes the card first.
                        </ui-dialog-description>
                        <ui-hover-card [openDelay]="100">
                            <a
                                uiHoverCardTrigger
                                href="foundations"
                                class="underline underline-offset-4"
                            >
                                About components
                            </a>
                            <ui-hover-card-content>
                                The preview appears above the current dialog.
                            </ui-hover-card-content>
                        </ui-hover-card>
                    </ui-dialog-content>
                </ui-dialog>
            </section>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HoverCardExamplesComponent {
    readonly dark = signal(false);
    readonly opened = signal(false);
    protected readonly sides: readonly UiHoverCardSide[] = [
        'top',
        'bottom',
        'left',
        'right',
        'inline-start',
        'inline-end',
    ];
}

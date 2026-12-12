import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { Info, Italic, LetterB, Save, Underline } from '@lucide/icons';
import { UiButtonComponent } from '@ui/components/button';
import { UiKbdComponent } from '@ui/components/kbd';
import {
    UiTooltipComponent,
    UiTooltipProviderComponent,
    UiTooltipTriggerDirective,
    UiTooltipTriggerComponent,
    UiTooltipContentComponent,
} from '@ui/components/tooltip';
import type { UiTooltipSide } from '@ui/components/tooltip';
import {
    UiDialogComponent,
    UiDialogTriggerDirective,
    UiDialogContentComponent,
    UiDialogTitleComponent,
    UiDialogDescriptionComponent,
} from '@ui/components/dialog';

/**
 * Demonstrates Tooltip composition and Angular integration.
 *
 * Each button has an accessible name. Examples cover basic tooltips, placement on every side,
 * keyboard shortcuts, links, disabled controls, and shared delays. Signals control theme,
 * direction, and visibility. For text triggers, the content supplies the name and the tooltip
 * adds a description.
 */
@Component({
    selector: 'iex-tooltip-examples',
    imports: [
        UiIconComponent,
        UiButtonComponent,
        UiKbdComponent,
        UiTooltipComponent,
        UiTooltipProviderComponent,
        UiTooltipTriggerDirective,
        UiTooltipTriggerComponent,
        UiTooltipContentComponent,
        UiDialogComponent,
        UiDialogTriggerDirective,
        UiDialogContentComponent,
        UiDialogTitleComponent,
        UiDialogDescriptionComponent,
    ],
    template: `
        <ui-tooltip-provider>
            <div
                class="min-w-0 space-y-8 rounded-xl bg-background text-foreground"
                [class.dark]="dark()"
            >
                <button
                    uiButton
                    variant="outline"
                    size="sm"
                    [attr.aria-pressed]="dark()"
                    (click)="dark.set(!dark())"
                >
                    Dark Tooltip theme
                </button>
                <section class="space-y-3">
                    <h3 class="text-sm font-medium">Default tooltip</h3>
                    <ui-tooltip>
                        <button
                            uiButton
                            uiTooltipTrigger
                            variant="outline"
                            aria-label="Add to library"
                        >
                            Add to library
                        </button>
                        <ui-tooltip-content>Add to library</ui-tooltip-content>
                    </ui-tooltip>
                </section>
                <section class="space-y-3">
                    <h3 class="text-sm font-medium">Placement and RTL</h3>
                    <button
                        uiButton
                        variant="outline"
                        size="sm"
                        [attr.aria-pressed]="rtl()"
                        (click)="rtl.set(!rtl())"
                    >
                        Direction: {{ rtl() ? 'RTL' : 'LTR' }}
                    </button>
                    <div class="flex flex-wrap gap-2" [attr.dir]="rtl() ? 'rtl' : 'ltr'">
                        @for (side of sides; track side) {
                            <ui-tooltip>
                                <button
                                    uiButton
                                    uiTooltipTrigger
                                    variant="outline"
                                    [attr.aria-label]="'Placement: ' + side"
                                >
                                    {{ side }}
                                </button>
                                <ui-tooltip-content [side]="side">
                                    Placement: {{ side }}
                                </ui-tooltip-content>
                            </ui-tooltip>
                        }
                    </div>
                </section>
                <section class="space-y-3">
                    <h3 class="text-sm font-medium">Icon and keyboard shortcut</h3>
                    <div class="flex flex-wrap items-center gap-2">
                        <ui-tooltip>
                            <button
                                uiButton
                                uiTooltipTrigger
                                variant="outline"
                                size="icon-sm"
                                aria-label="Save changes"
                                aria-keyshortcuts="Control+s Meta+s"
                            >
                                <ui-icon [icon]="icons.save" />
                            </button>
                            <ui-tooltip-content>
                                Save changes
                                <ui-kbd
                                    class="border-0 bg-background/20 text-background shadow-none"
                                >
                                    ⌘ S
                                </ui-kbd>
                            </ui-tooltip-content>
                        </ui-tooltip>
                        <ui-tooltip>
                            <button
                                uiButton
                                uiTooltipTrigger
                                variant="ghost"
                                size="icon-sm"
                                aria-label="Additional information"
                            >
                                <ui-icon [icon]="icons.info" />
                            </button>
                            <ui-tooltip-content>Additional information</ui-tooltip-content>
                        </ui-tooltip>
                    </div>
                </section>
                <section class="space-y-3">
                    <h3 class="text-sm font-medium">Disabled button</h3>
                    <ui-tooltip>
                        <span
                            uiTooltipTrigger
                            class="inline-flex w-fit"
                            tabindex="0"
                            aria-label="Export unavailable: select at least one file"
                        >
                            <button uiButton variant="outline" disabled>Export</button>
                        </span>
                        <ui-tooltip-content>Select at least one file</ui-tooltip-content>
                    </ui-tooltip>
                </section>
                <section class="space-y-3">
                    <h3 class="text-sm font-medium">Links and formatting</h3>
                    <div class="flex flex-wrap items-center gap-3">
                        <ui-tooltip>
                            <a
                                uiTooltipTrigger
                                class="text-sm underline underline-offset-4"
                                href="reference/tooltip"
                            >
                                Tooltip documentation
                            </a>
                            <ui-tooltip-content>Open Tooltip documentation</ui-tooltip-content>
                        </ui-tooltip>
                        <ui-tooltip>
                            <button
                                uiButton
                                uiTooltipTrigger
                                variant="outline"
                                aria-label="Status: active, updated two minutes ago"
                            >
                                Status
                            </button>
                            <ui-tooltip-content>
                                <div class="flex flex-col gap-1">
                                    <p class="font-semibold">Active</p>
                                    <p class="opacity-80">Updated two minutes ago</p>
                                </div>
                            </ui-tooltip-content>
                        </ui-tooltip>
                    </div>
                </section>
                <section class="space-y-3">
                    <h3 class="text-sm font-medium">Long text</h3>
                    <ui-tooltip>
                        <button uiButton uiTooltipTrigger variant="outline">Learn more</button>
                        <ui-tooltip-content>
                            The tooltip wraps long text, stays inside the viewport and lets you move
                            the pointer into the content. Important information should always remain
                            accessible without hovering.
                        </ui-tooltip-content>
                    </ui-tooltip>
                </section>
                <section class="space-y-3">
                    <h3 class="text-sm font-medium">Shared delay</h3>
                    <p class="text-sm text-muted-foreground">
                        The first tooltip appears after 600 ms. Nearby tooltips open immediately for
                        400 ms after closing.
                    </p>
                    <ui-tooltip-provider [delay]="600" [timeout]="400">
                        <div class="flex flex-wrap gap-1">
                            @for (item of formatting; track item.label) {
                                <ui-tooltip>
                                    <button
                                        uiButton
                                        uiTooltipTrigger
                                        variant="outline"
                                        size="icon-sm"
                                        [attr.aria-label]="item.label"
                                    >
                                        <ui-icon [icon]="item.icon" />
                                    </button>
                                    <ui-tooltip-content>{{ item.label }}</ui-tooltip-content>
                                </ui-tooltip>
                            }
                        </div>
                    </ui-tooltip-provider>
                </section>
                <section class="space-y-3">
                    <h3 class="text-sm font-medium">One tooltip for multiple buttons</h3>
                    <ui-tooltip #shared="uiTooltip">
                        <div class="flex flex-wrap gap-2">
                            <button uiButton uiTooltipTrigger variant="outline">Files</button>
                            <button uiButton uiTooltipTrigger variant="outline">All files</button>
                        </div>
                        <ui-tooltip-content>Open file list</ui-tooltip-content>
                    </ui-tooltip>
                    <button uiButton uiTooltipTrigger [tooltip]="shared" variant="outline">
                        External button
                    </button>
                </section>
                <section class="space-y-3">
                    <h3 class="text-sm font-medium">Controlled opening</h3>
                    <div class="flex flex-wrap items-center gap-2">
                        <button
                            uiButton
                            variant="outline"
                            [attr.aria-pressed]="controlled()"
                            (click)="controlled.set(!controlled())"
                        >
                            {{ controlled() ? 'Hide' : 'Show' }} tooltip
                        </button>
                        <ui-tooltip [(open)]="controlled">
                            <button
                                uiButton
                                uiTooltipTrigger
                                variant="secondary"
                                [closeOnClick]="false"
                            >
                                Angular signal
                            </button>
                            <ui-tooltip-content>State controlled by a signal</ui-tooltip-content>
                        </ui-tooltip>
                    </div>
                </section>
                <section class="space-y-3">
                    <h3 class="text-sm font-medium">Compatible wrapper and dialog</h3>
                    <div class="flex flex-wrap gap-2">
                        <ui-tooltip>
                            <ui-tooltip-trigger>
                                <button uiButton variant="outline">Wrapper</button>
                            </ui-tooltip-trigger>
                            <ui-tooltip-content>
                                Existing composition is supported
                            </ui-tooltip-content>
                        </ui-tooltip>
                        <ui-dialog>
                            <button uiButton uiDialogTrigger variant="outline">
                                Dialog with a tooltip
                            </button>
                            <ui-dialog-content>
                                <ui-dialog-title>Tooltip inside a dialog</ui-dialog-title>
                                <ui-dialog-description>
                                    Tab opens the tooltip. Escape closes it first, then the dialog.
                                </ui-dialog-description>
                                <ui-tooltip>
                                    <button
                                        uiButton
                                        uiTooltipTrigger
                                        variant="outline"
                                        aria-label="Additional dialog details"
                                    >
                                        Description
                                    </button>
                                    <ui-tooltip-content>
                                        Additional dialog details
                                    </ui-tooltip-content>
                                </ui-tooltip>
                            </ui-dialog-content>
                        </ui-dialog>
                    </div>
                </section>
            </div>
        </ui-tooltip-provider>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TooltipExamplesComponent {
    readonly dark = signal(false);
    readonly rtl = signal(false);
    readonly controlled = signal(false);
    readonly sides: readonly UiTooltipSide[] = [
        'top',
        'right',
        'bottom',
        'left',
        'inline-start',
        'inline-end',
    ];
    readonly icons = { save: Save, info: Info };
    readonly formatting = [
        { label: 'Bold', icon: LetterB },
        { label: 'Italic', icon: Italic },
        { label: 'Underlined', icon: Underline },
    ] as const;
}

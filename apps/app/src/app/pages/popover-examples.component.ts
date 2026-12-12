import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

import { UiButtonComponent } from '@ui/components/button';
import { UiInputDirective } from '@ui/components/input';
import { UiLabelDirective } from '@ui/components/label';
import {
    UiPopoverComponent,
    UiPopoverContentComponent,
    UiPopoverDescriptionComponent,
    UiPopoverHeaderComponent,
    UiPopoverTitleComponent,
    UiPopoverTriggerDirective,
} from '@ui/components/popover';
import type { UiPopoverAlign, UiPopoverSide } from '@ui/components/popover';

/**
 * Demonstrates Popover composition, placement options, and nested panels through public
 * components. Fields and interaction state stay local.
 */
@Component({
    selector: 'iex-popover-examples',
    imports: [
        UiButtonComponent,
        UiInputDirective,
        UiLabelDirective,
        UiPopoverComponent,
        UiPopoverContentComponent,
        UiPopoverDescriptionComponent,
        UiPopoverHeaderComponent,
        UiPopoverTitleComponent,
        UiPopoverTriggerDirective,
    ],
    template: `
        <div class="grid min-w-0 gap-8 md:grid-cols-2">
            <section class="space-y-3" data-example="popover-basic">
                <h3 class="text-sm font-medium">Default panel</h3>
                <ui-popover>
                    <button uiButton uiPopoverTrigger variant="outline">Open Popover</button>
                    <ui-popover-content>
                        <ui-popover-header>
                            <ui-popover-title>Sizes</ui-popover-title>
                            <ui-popover-description>
                                Set the width and height of the selected element.
                            </ui-popover-description>
                        </ui-popover-header>
                        <p>
                            The panel opens beside the trigger and closes on Escape or an outside
                            click.
                        </p>
                    </ui-popover-content>
                </ui-popover>
            </section>

            <section class="space-y-3" data-example="popover-align">
                <h3 class="text-sm font-medium">Alignment</h3>
                <div class="flex flex-wrap gap-2">
                    @for (alignment of alignments; track alignment) {
                        <ui-popover>
                            <button uiButton uiPopoverTrigger variant="outline">
                                {{ alignment }}
                            </button>
                            <ui-popover-content [align]="alignment">
                                <ui-popover-title>Alignment: {{ alignment }}</ui-popover-title>
                                <ui-popover-description>
                                    4 px from the trigger. The panel respects viewport boundaries.
                                </ui-popover-description>
                            </ui-popover-content>
                        </ui-popover>
                    }
                </div>
            </section>

            <section class="space-y-3" data-example="popover-sides">
                <h3 class="text-sm font-medium">All placements</h3>
                <div class="flex flex-wrap gap-2">
                    @for (placement of sides; track placement) {
                        <ui-popover>
                            <button uiButton uiPopoverTrigger variant="outline">
                                {{ placement }}
                            </button>
                            <ui-popover-content [side]="placement">
                                <ui-popover-title>Side: {{ placement }}</ui-popover-title>
                                <ui-popover-description>
                                    The panel switches sides when space is limited.
                                </ui-popover-description>
                            </ui-popover-content>
                        </ui-popover>
                    }
                </div>
            </section>

            <section class="space-y-3" data-example="popover-form">
                <h3 class="text-sm font-medium">Form and focus restoration</h3>
                <ui-popover #formPopover="uiPopover">
                    <button uiButton uiPopoverTrigger variant="outline">
                        Configure dimensions
                    </button>
                    <ui-popover-content align="start">
                        <ui-popover-header>
                            <ui-popover-title>Element dimensions</ui-popover-title>
                            <ui-popover-description>
                                Enter the dimensions and save the settings.
                            </ui-popover-description>
                        </ui-popover-header>
                        <div class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                            <label uiLabel for="popover-width">Width</label>
                            <input uiInput id="popover-width" value="100%" />
                            <label uiLabel for="popover-height">Height</label>
                            <input uiInput id="popover-height" value="auto" />
                        </div>
                        <button uiButton (click)="formPopover.closePopover({ restoreFocus: true })">
                            Save
                        </button>
                    </ui-popover-content>
                </ui-popover>
                <button uiButton variant="ghost" size="sm">Next action</button>
            </section>

            <section class="space-y-3" data-example="popover-nested">
                <h3 class="text-sm font-medium">Nested panels</h3>
                <ui-popover>
                    <button uiButton uiPopoverTrigger variant="outline">Open parent</button>
                    <ui-popover-content>
                        <ui-popover-title>Parent panel</ui-popover-title>
                        <ui-popover-description>
                            Escape closes the topmost panel first.
                        </ui-popover-description>
                        <ui-popover>
                            <button uiButton uiPopoverTrigger variant="outline">
                                Open nested panel
                            </button>
                            <ui-popover-content side="right">
                                <ui-popover-title>Nested panel</ui-popover-title>
                                <input uiInput aria-label="Nested item name" placeholder="Title" />
                            </ui-popover-content>
                        </ui-popover>
                    </ui-popover-content>
                </ui-popover>
            </section>

            <section class="space-y-3" data-example="popover-triggers">
                <h3 class="text-sm font-medium">One panel, two buttons</h3>
                <ui-popover>
                    <div class="flex flex-wrap gap-3">
                        <button uiButton uiPopoverTrigger variant="outline">First button</button>
                        <button uiButton uiPopoverTrigger variant="outline">Second button</button>
                    </div>
                    <ui-popover-content>
                        <ui-popover-title>Shared content</ui-popover-title>
                        <ui-popover-description>
                            The open panel follows the active trigger without removing its content.
                        </ui-popover-description>
                    </ui-popover-content>
                </ui-popover>
            </section>

            <section class="space-y-3" data-example="popover-scroll">
                <h3 class="text-sm font-medium">Long content</h3>
                <ui-popover>
                    <button uiButton uiPopoverTrigger variant="outline">Open long panel</button>
                    <ui-popover-content class="max-h-64" align="start">
                        <ui-popover-title>Available sections</ui-popover-title>
                        @for (item of sections; track item) {
                            <button uiButton variant="ghost" class="justify-start shrink-0">
                                Section {{ item }}
                            </button>
                        }
                    </ui-popover-content>
                </ui-popover>
            </section>

            <section class="space-y-3" data-example="popover-controlled">
                <h3 class="text-sm font-medium">State management</h3>
                <ui-popover [(open)]="controlledOpen">
                    <button uiButton uiPopoverTrigger variant="outline">Controlled panel</button>
                    <ui-popover-content>
                        <ui-popover-title>State linked to a signal</ui-popover-title>
                        <button uiButton variant="outline" (click)="controlledOpen.set(false)">
                            Close panel
                        </button>
                    </ui-popover-content>
                </ui-popover>
                <p class="text-sm text-muted-foreground">
                    {{ controlledOpen() ? 'Open' : 'Closed' }}
                </p>
                <ui-popover disabled>
                    <button uiButton uiPopoverTrigger variant="outline">Disabled Popover</button>
                    <ui-popover-content aria-label="Disabled panel">Disabled</ui-popover-content>
                </ui-popover>
            </section>

            <section dir="rtl" class="space-y-3" data-example="popover-rtl">
                <h3 class="text-sm font-medium">RTL</h3>
                <ui-popover>
                    <button uiButton uiPopoverTrigger variant="outline">فتح الإعدادات</button>
                    <ui-popover-content align="start" side="inline-end">
                        <ui-popover-title>الإعدادات</ui-popover-title>
                        <ui-popover-description>
                            تتبع المحاذاة اتجاه النص والمساحة المتاحة.
                        </ui-popover-description>
                    </ui-popover-content>
                </ui-popover>
            </section>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PopoverExamplesComponent {
    readonly alignments: readonly UiPopoverAlign[] = ['start', 'center', 'end'];
    readonly sides: readonly UiPopoverSide[] = [
        'top',
        'right',
        'bottom',
        'left',
        'inline-start',
        'inline-end',
    ];
    readonly sections: readonly number[] = Array.from({ length: 30 }, (_, index) => index + 1);
    readonly controlledOpen = signal(false);
}

import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { UiBadgeComponent } from '@ui/components/badge';
import { UiButtonComponent } from '@ui/components/button';
import { UiButtonGroupComponent } from '@ui/components/button-group';
import { UiColorPickerComponent, UiColorPickerDirective } from '@ui/components/color-picker';
import {
    UiPopoverComponent,
    UiPopoverContentComponent,
    UiPopoverTriggerDirective,
} from '@ui/components/popover';
import { ExampleCardComponent } from '../../example-card.component';
import { ExamplePageContext } from '../example-page-context';

/**
 * Shows an inline palette, a popover for label colors, and a native input with Signal Forms.
 * Each has its own value. The gallery renders just the palette to avoid creating unrelated
 * fields and listeners.
 */
@Component({
    selector: 'iex-color-picker-detailed-examples',
    imports: [
        ExampleCardComponent,
        FormField,
        UiBadgeComponent,
        UiButtonComponent,
        UiButtonGroupComponent,
        UiColorPickerComponent,
        UiColorPickerDirective,
        UiPopoverComponent,
        UiPopoverContentComponent,
        UiPopoverTriggerDirective,
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Color Picker"
            description="Choose a color with swatches, sliders or editable HEX, RGB and HSL values."
            packageName="@ui/components/color-picker"
        >
            <div class="picker-examples">
                <div [class]="showDetails ? 'rounded-xl border bg-card p-3 shadow-xs' : ''">
                    <ui-color-picker
                        aria-label="Project color"
                        [(value)]="projectColor"
                        [alpha]="true"
                        [swatches]="palette"
                        [readonly]="state().readonly"
                        [disabled]="state().disabled"
                    />
                </div>
                @if (showDetails) {
                    <ui-button-group aria-label="Picker state" class="mx-auto max-w-full">
                        @for (mode of modes; track mode.label) {
                            <button
                                uiButton
                                type="button"
                                size="sm"
                                [variant]="state() === mode ? 'secondary' : 'outline'"
                                [attr.aria-pressed]="state() === mode"
                                (click)="state.set(mode)"
                            >
                                {{ mode.label }}
                            </button>
                        }
                    </ui-button-group>

                    <section class="sample-row" aria-label="In a popover">
                        <div class="grid justify-items-start gap-2">
                            <h3 class="text-sm font-medium">Label color</h3>
                            <ui-badge variant="outline" [style.--label-color]="labelColor()">
                                <span
                                    aria-hidden="true"
                                    class="size-2 rounded-full bg-(--label-color) ring-1 ring-inset ring-foreground/10"
                                ></span>
                                Design
                            </ui-badge>
                        </div>
                        <ui-popover>
                            <button
                                uiButton
                                uiPopoverTrigger
                                type="button"
                                variant="outline"
                                [attr.aria-label]="'Change label color, ' + labelColor()"
                            >
                                <span
                                    aria-hidden="true"
                                    class="size-4 rounded-sm ring-1 ring-inset ring-foreground/10"
                                    [style.background-color]="labelColor()"
                                ></span>
                                <span dir="ltr" class="font-mono text-xs">{{ labelColor() }}</span>
                                <svg
                                    class="demo-icon size-3.5 text-muted-foreground"
                                    aria-hidden="true"
                                    viewBox="0 0 24 24"
                                >
                                    <path d="m6 9 6 6 6-6" />
                                </svg>
                            </button>
                            <ui-popover-content
                                aria-label="Label color"
                                align="end"
                                class="w-80 rounded-xl p-3"
                                initialFocus="[data-slot=color-picker-hex]"
                                [bodyTemplate]="labelPanel"
                            />
                            <ng-template #labelPanel>
                                <ui-color-picker
                                    aria-label="Design label"
                                    [(value)]="labelColor"
                                    [swatches]="palette"
                                />
                            </ng-template>
                        </ui-popover>
                    </section>

                    <section class="sample-row" aria-label="System picker">
                        <div class="inline-flex items-center gap-2.5">
                            <input
                                uiColorPicker
                                type="color"
                                id="system-accent-color"
                                list="color-picker-accents"
                                [formField]="fields.accent"
                            />
                            <span class="grid gap-0.5">
                                <label for="system-accent-color" class="font-medium">
                                    Accent color
                                </label>
                                <output dir="ltr" class="font-mono text-xs text-muted-foreground">
                                    {{ colors().accent }}
                                </output>
                            </span>
                        </div>
                        <datalist id="color-picker-accents">
                            @for (color of accents; track color) {
                                <option [value]="color"></option>
                            }
                        </datalist>
                        <button
                            uiButton
                            variant="outline"
                            type="button"
                            size="sm"
                            (click)="colors.set({ accent: initial })"
                        >
                            Restore color
                        </button>
                    </section>
                }
            </div>
        </iex-example-card>
    `,
    styles: `
        .picker-examples {
            display: grid;
            grid-template-columns: minmax(0, 1fr);
            gap: 1rem;
            inline-size: min(100%, 20rem);
            margin-inline: auto;
            font-size: 0.875rem;
        }

        .sample-row {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 0.75rem 0.5rem;
            padding-block-start: 1rem;
            border-block-start: 1px solid var(--border);
        }

        ui-badge {
            background-color: color-mix(in srgb, var(--label-color) 10%, var(--background));
            border-color: color-mix(in srgb, var(--label-color) 28%, var(--border));
        }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ColorPickerDetailedExamplesComponent {
    protected readonly showDetails = inject(ExamplePageContext, { optional: true }) !== null;
    protected readonly projectColor = signal('#4f46e5cc');
    protected readonly labelColor = signal('#16a34a');
    protected readonly palette = [
        '#dc2626',
        '#ea580c',
        '#eab308',
        '#16a34a',
        '#0891b2',
        '#2563eb',
        '#7c3aed',
        '#db2777',
    ];
    protected readonly modes = [
        { label: 'Editable', readonly: false, disabled: false },
        { label: 'Read only', readonly: true, disabled: false },
        { label: 'Disabled', readonly: false, disabled: true },
    ] as const;
    protected readonly state = signal<(typeof this.modes)[number]>(this.modes[0]);

    protected readonly initial = '#3453a4';
    protected readonly accents = [this.initial, '#078261', '#ce5520', '#8e4fb1'];
    protected readonly colors = signal({ accent: this.initial });
    protected readonly fields = form(this.colors);
}

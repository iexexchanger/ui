import { ChangeDetectionStrategy, Component, computed, signal, viewChild } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiInputDirective } from '@ui/components/input';
import { UiLabelDirective } from '@ui/components/label';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import type { UiSelectValue } from '@ui/components/select';
import {
    UiStepperComponent,
    UiStepperDescriptionComponent,
    UiStepperIndicatorComponent,
    UiStepperItemComponent,
    UiStepperSeparatorComponent,
    UiStepperTitleComponent,
    UiStepperTriggerComponent,
    type UiStepperOrientation,
} from '@ui/components/stepper';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Demonstrates a linear form whose steps and buttons share one model. Switching orientation
 * preserves the current step and data. Finishing displays a local summary without creating a
 * workspace elsewhere.
 */
@Component({
    selector: 'iex-stepper-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiButtonComponent,
        UiInputDirective,
        UiLabelDirective,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
        UiStepperComponent,
        UiStepperItemComponent,
        UiStepperTriggerComponent,
        UiStepperIndicatorComponent,
        UiStepperTitleComponent,
        UiStepperDescriptionComponent,
        UiStepperSeparatorComponent,
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Stepper"
            description="Move through a multi-step form and review your choices."
            packageName="@ui/components/stepper"
        >
            <div class="workspace-demo grid min-w-0 w-full gap-5 text-sm">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <strong class="text-base font-semibold tracking-tight">New workspace</strong>
                    @if (!finished()) {
                        <div
                            class="flex gap-0.5 rounded-lg bg-muted p-0.5"
                            role="group"
                            aria-label="Step layout"
                        >
                            @for (layout of layouts; track layout.value) {
                                <button
                                    type="button"
                                    class="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs"
                                    [attr.aria-label]="layout.label"
                                    [attr.title]="layout.label"
                                    [attr.aria-pressed]="orientation() === layout.value"
                                    (click)="orientation.set(layout.value)"
                                >
                                    <svg
                                        class="size-4"
                                        [class.rotate-90]="layout.value === 'vertical'"
                                        viewBox="0 0 20 20"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="1.5"
                                        aria-hidden="true"
                                    >
                                        <circle cx="4" cy="10" r="2.5" />
                                        <path d="M6.5 10h7" />
                                        <circle cx="16" cy="10" r="2.5" />
                                    </svg>
                                    <span class="layout-label">{{ layout.label }}</span>
                                </button>
                            }
                        </div>
                    }
                </div>

                @if (finished()) {
                    <p
                        role="status"
                        class="flex min-h-32 flex-col items-center justify-center gap-3 text-center font-medium [overflow-wrap:anywhere]"
                    >
                        <svg
                            aria-hidden="true"
                            class="size-9 rounded-full bg-primary p-2 text-primary-foreground"
                            viewBox="0 0 16 16"
                            fill="none"
                        >
                            <path
                                d="m3 8 3.25 3.25L13 4.5"
                                stroke="currentColor"
                                stroke-width="1.8"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            />
                        </svg>
                        <span dir="auto">{{ workspaceName().trim() }} is ready.</span>
                    </p>
                } @else {
                    <div
                        class="workspace-layout grid min-w-0 gap-5"
                        [class.vertical]="orientation() === 'vertical'"
                    >
                        <ui-stepper
                            [orientation]="orientation()"
                            [value]="step()"
                            (valueChange)="step.set($event ?? 1)"
                            aria-label="Workspace setup"
                        >
                            @for (entry of steps; track entry.title; let index = $index) {
                                <ui-stepper-item
                                    [step]="index + 1"
                                    [disabled]="index > 0 && missingName()"
                                >
                                    <label class="workspace-step">
                                        <ui-stepper-indicator aria-hidden="true" />
                                        <span class="step-copy">
                                            <ui-stepper-trigger [class]="'min-h-0 px-0'">
                                                <ui-stepper-title>
                                                    {{ entry.title }}
                                                </ui-stepper-title>
                                            </ui-stepper-trigger>
                                            <ui-stepper-description>
                                                {{ entry.description }}
                                            </ui-stepper-description>
                                        </span>
                                    </label>
                                    @if (!$last) {
                                        <ui-stepper-separator />
                                    }
                                </ui-stepper-item>
                            }
                        </ui-stepper>

                        <div
                            class="workspace-fields grid min-w-0 content-center gap-2 border-t pt-5"
                        >
                            @switch (step()) {
                                @case (1) {
                                    <label class="grid min-w-0 gap-2 font-medium">
                                        Workspace name
                                        <input
                                            uiInput
                                            #name
                                            type="text"
                                            required
                                            maxlength="48"
                                            class="font-normal"
                                            placeholder="Enter a name"
                                            [value]="workspaceName()"
                                            (input)="workspaceName.set(name.value)"
                                        />
                                    </label>
                                }
                                @case (2) {
                                    <label uiLabel class="grid min-w-0 gap-2">
                                        Default access
                                        <ui-select
                                            class="w-full max-w-full"
                                            [items]="accessOptions"
                                            [value]="defaultAccess()"
                                            (valueChange)="chooseAccess($event)"
                                        >
                                            <ui-select-trigger
                                                size="default"
                                                aria-label="Default access"
                                            >
                                                <ui-select-value />
                                            </ui-select-trigger>
                                            <ui-select-content
                                                [alignItemWithTrigger]="false"
                                                align="start"
                                            >
                                                @for (option of accessOptions; track option.value) {
                                                    <ui-select-item [value]="option.value">
                                                        {{ option.label }}
                                                    </ui-select-item>
                                                }
                                            </ui-select-content>
                                        </ui-select>
                                    </label>
                                }
                                @case (3) {
                                    <dl
                                        class="grid min-h-17 min-w-0 content-center gap-2 [overflow-wrap:anywhere]"
                                    >
                                        <div
                                            class="flex flex-wrap items-baseline justify-between gap-x-3"
                                        >
                                            <dt class="text-muted-foreground">Workspace</dt>
                                            <dd dir="auto" class="font-medium">
                                                {{ workspaceName().trim() }}
                                            </dd>
                                        </div>
                                        <div
                                            class="flex flex-wrap items-baseline justify-between gap-x-3"
                                        >
                                            <dt class="text-muted-foreground">Access</dt>
                                            <dd class="font-medium">{{ defaultAccess() }}</dd>
                                        </div>
                                    </dl>
                                }
                            }
                        </div>
                    </div>
                }

                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs tabular-nums text-muted-foreground" role="status">
                        @if (!finished()) {
                            Step {{ step() }} of {{ steps.length }}
                        }
                    </span>
                    <div class="flex items-center gap-2">
                        @if (!finished()) {
                            <button
                                uiButton
                                type="button"
                                size="sm"
                                variant="outline"
                                [disabled]="step() === 1"
                                (click)="stepper()?.prevStep()"
                            >
                                Back
                            </button>
                        }
                        <button
                            uiButton
                            type="button"
                            size="sm"
                            class="min-w-18"
                            [disabled]="missingName()"
                            (click)="advance()"
                        >
                            @if (finished()) {
                                Start over
                            } @else if (step() === steps.length) {
                                Finish
                            } @else {
                                Next
                                <svg
                                    aria-hidden="true"
                                    class="size-3.5 rtl:-scale-x-100"
                                    viewBox="0 0 16 16"
                                    fill="none"
                                >
                                    <path
                                        d="M3 8h10M8 3l5 5-5 5"
                                        stroke="currentColor"
                                        stroke-width="1.5"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                    />
                                </svg>
                            }
                        </button>
                    </div>
                </div>
            </div>
        </iex-example-card>
    `,
    styles: [
        `
            .workspace-demo {
                container-type: inline-size;
            }

            /* The label keeps the number and description clickable. The button contains only
               the step title, and Stepper links it to the description. */
            .workspace-step {
                display: flex;
                flex-direction: column;
                align-items: center;
                max-width: 100%;
                min-width: 0;
                gap: 0.5rem;
                padding-inline: 0.25rem;
                cursor: pointer;
            }

            ui-stepper-item[data-disabled='true'] .workspace-step {
                cursor: default;
            }

            .step-copy {
                display: flex;
                flex-direction: column;
                align-items: center;
                min-width: 0;
                max-width: 100%;
                align-self: center;
            }

            .vertical .workspace-step {
                flex-direction: row;
                align-items: flex-start;
                gap: 0.75rem;
                padding-inline: 0;
            }

            .vertical .step-copy {
                align-items: flex-start;
            }

            @container (width < 24rem) {
                .layout-label,
                .workspace-layout:not(.vertical) ui-stepper-description {
                    display: none;
                }
            }

            @container (width >= 29rem) {
                .workspace-layout.vertical {
                    grid-template-columns: 11rem minmax(0, 1fr);
                    gap: 1.5rem;
                }

                .vertical .workspace-fields {
                    padding-block-start: 0;
                    padding-inline-start: 1.5rem;
                    border-block-start: 0;
                    border-inline-start: 1px solid var(--border);
                }
            }
        `,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StepperDetailedExamplesComponent {
    private readonly initialName = 'North Studio';
    private readonly initialAccess = 'Invite only';

    protected readonly layouts = [
        { value: 'horizontal', label: 'Horizontal' },
        { value: 'vertical', label: 'Vertical' },
    ] as const;
    protected readonly steps = [
        { title: 'Details', description: 'Workspace name' },
        { title: 'Access', description: 'Permissions' },
        { title: 'Review', description: 'Confirmation' },
    ] as const;
    protected readonly stepper = viewChild(UiStepperComponent);
    protected readonly orientation = signal<UiStepperOrientation>('horizontal');
    protected readonly step = signal(1);
    protected readonly workspaceName = signal<string>(this.initialName);
    protected readonly accessOptions = [
        { value: this.initialAccess, label: this.initialAccess },
        { value: 'Anyone with the link', label: 'Anyone with the link' },
    ];
    protected readonly defaultAccess = signal<string>(this.initialAccess);
    protected readonly missingName = computed(() => !this.workspaceName().trim());
    protected readonly finished = signal(false);

    /**
     * Keep the last valid access choice when returning to this step.
     * @param value Option shown in the summary and restored on backward navigation.
     */
    protected chooseAccess(value: UiSelectValue): void {
        if (typeof value === 'string') {
            this.defaultAccess.set(value);
        }
    }

    /**
     * Delegates navigation to Stepper so the buttons and indicators follow the same rules.
     * After showing the result, reset the data and keep the chosen orientation.
     */
    protected advance(): void {
        if (this.finished()) {
            this.step.set(1);
            this.workspaceName.set(this.initialName);
            this.defaultAccess.set(this.initialAccess);
            this.finished.set(false);
            return;
        }

        if (this.step() === this.steps.length) {
            this.finished.set(true);
            return;
        }

        this.stepper()?.nextStep();
    }
}

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiOnboardingComponent } from '@ui/components/onboarding';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Guide readers through a sequence and distinguish completion from dismissal.
 */
@Component({
    selector: 'iex-onboarding-detailed-examples',
    imports: [ExampleCardComponent, UiOnboardingComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Onboarding"
            packageName="@ui/components/onboarding"
            description="Guide readers through a sequence and distinguish completion from dismissal."
        >
            <div class="grid w-full min-w-0 grid-cols-1 gap-3">
                <ui-onboarding [steps]="steps" [(open)]="open" [(index)]="index" />
                @if (!open()) {
                    <button
                        type="button"
                        class="min-h-11 rounded-md border px-3"
                        (click)="index.set(0); open.set(true)"
                    >
                        Start again
                    </button>
                }
            </div>
        </iex-example-card>
    `,
})
export class OnboardingDetailedExamplesComponent {
    protected readonly steps = [
        { title: 'Choose a workspace', description: 'Use the navigation menu to switch projects.' },
        { title: 'Keep changes', description: 'Review your choices before saving.' },
    ];
    protected readonly open = signal(true);
    protected readonly index = signal(0);
}

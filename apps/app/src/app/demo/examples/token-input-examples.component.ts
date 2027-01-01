import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiTokenInputComponent } from '@ui/components/token-input';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Adds multiple tags by keyboard or paste. Native form submission sends the list as repeated
 * parameters. Bind the count to the output element so a native reset can replace its text node.
 */
@Component({
    selector: 'iex-token-input-detailed-examples',
    imports: [ExampleCardComponent, UiTokenInputComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Token Input"
            description="Confirm individual tags or paste a list. Duplicates are skipped."
            packageName="@ui/components/token-input"
        >
            <form class="grid w-full min-w-0 gap-3 text-sm">
                <div class="flex items-center justify-between gap-2">
                    <label for="token-input-topics" class="font-medium">Topics</label>
                    <output
                        dir="ltr"
                        class="text-muted-foreground tabular-nums"
                        [textContent]="topics().length + ' / 5'"
                    ></output>
                </div>
                <ui-token-input
                    id="token-input-topics"
                    name="topic"
                    [(value)]="topics"
                    maxTokens="5"
                    aria-describedby="token-input-help"
                    placeholder="Add a topic"
                    removeLabel="Remove"
                />
                <p id="token-input-help" dir="auto" class="text-muted-foreground">
                    Press Enter or comma to add a topic. Backspace removes the last topic when the
                    field is empty.
                </p>
                <button
                    type="reset"
                    class="justify-self-start text-primary underline underline-offset-4 pointer-coarse:min-h-11"
                >
                    Reset topics
                </button>
            </form>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TokenInputDetailedExamplesComponent {
    protected readonly topics = signal(['Angular', 'TypeScript']);
}

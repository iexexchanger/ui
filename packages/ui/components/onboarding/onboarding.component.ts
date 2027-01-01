import { uiLabel } from '../../utils/locale';
import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';

/**
 * Accessible inline walkthrough. The host controls the steps, repeat policy and persistence.
 * A skipped walkthrough and a completed walkthrough are distinct results.
 */
@Component({
    selector: 'ui-onboarding',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        @if (current(); as item) {
            <section [attr.aria-label]="item.title">
                <div aria-live="polite">
                    <small dir="ltr">{{ position() + 1 }} / {{ steps().length }}</small>
                    <h3>{{ item.title }}</h3>
                    <p>{{ item.description }}</p>
                </div>
                <footer>
                    <button type="button" (click)="finish('skipped')">{{ localizedSkipLabel() }}</button>
                    @if (position() > 0) {
                        <button type="button" (click)="index.set(position() - 1)">
                            {{ localizedBackLabel() }}
                        </button>
                    }
                    <button type="button" (click)="advance()">
                        {{ last() ? localizedDoneLabel() : localizedNextLabel() }}
                    </button>
                </footer>
            </section>
        }
    `,
    styles: `
        section {
            border: 1px solid var(--border);
            padding: 1rem;
            border-radius: var(--radius);
            overflow-wrap: anywhere;
        }
        small,
        p {
            color: var(--muted-foreground);
        }
        h3 {
            font-weight: 500;
            margin-block: 0.375rem;
        }
        footer {
            display: flex;
            flex-wrap: wrap;
            gap: 0.5rem;
            align-items: center;
            margin-block-start: 0.75rem;
        }
        button {
            min-height: 44px;
            padding: 0.5rem 0.75rem;
            border-radius: var(--radius);
        }
        button:first-child {
            margin-inline-end: auto;
        }
        button:last-child {
            background: var(--primary);
            color: var(--primary-foreground);
        }
    `,
})
export class UiOnboardingComponent {
    /** Descriptive, localized steps in reading order. */
    readonly steps =
        input.required<readonly { readonly title: string; readonly description: string }[]>();
    /** Current zero-based position. */
    readonly index = model(0);
    /** A host can reopen the introduction by setting this model to true. */
    readonly open = model(true);
    /** Exit without recording completion. */
    readonly skipLabel = input('Skip');
    protected readonly localizedSkipLabel = uiLabel(
        this.skipLabel, 'ui.onboarding.skipLabel', 'Skip', 'Пропустить',
    );
    /** Return to the previous page. */
    readonly backLabel = input('Back');
    protected readonly localizedBackLabel = uiLabel(
        this.backLabel, 'ui.onboarding.backLabel', 'Back', 'Назад',
    );
    /** Advance one page. */
    readonly nextLabel = input('Next');
    protected readonly localizedNextLabel = uiLabel(
        this.nextLabel, 'ui.onboarding.nextLabel', 'Next', 'Далее',
    );
    /** Confirm the last page. */
    readonly doneLabel = input('Done');
    protected readonly localizedDoneLabel = uiLabel(
        this.doneLabel, 'ui.onboarding.doneLabel', 'Done', 'Готово',
    );
    /** Fires once on explicit completion or dismissal. */
    readonly finished = output<'skipped' | 'completed'>();
    protected readonly position = computed(() =>
        Math.max(0, Math.min(this.steps().length - 1, Math.floor(this.index()))),
    );
    protected readonly current = computed(() =>
        this.open() ? this.steps()[this.position()] : undefined,
    );
    protected readonly last = computed(() => this.position() + 1 >= this.steps().length);
    /**
     * Complete only after an explicit click on the final page.
     */
    protected advance(): void {
        if (this.last()) this.finish('completed');
        else this.index.set(this.position() + 1);
    }
    /**
     * Close before delivering the result so consumers can safely destroy this view.
     */
    protected finish(result: 'skipped' | 'completed'): void {
        if (!this.open()) return;
        this.open.set(false);
        this.finished.emit(result);
    }
}

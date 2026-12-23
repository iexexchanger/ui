import { DOCUMENT } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    Injector,
    afterNextRender,
    inject,
    input,
    output,
} from '@angular/core';
import type { AfterRenderRef } from '@angular/core';
import type { UiFormIssue, UiFormTarget } from './form-errors';

/**
 * Lists errors after submission, including errors on another step. The owner can reveal a lazy
 * step synchronously through the reveal output. Focus waits until Angular has rendered that step.
 */
@Component({
    selector: 'ui-form-error-summary',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { 'data-slot': 'form-error-summary' },
    template: `
        @if (submitted() && issues().length) {
            <section
                role="alert"
                class="rounded-lg border border-error p-3 text-sm text-error-foreground"
            >
                <h3 class="font-medium">{{ heading() }}</h3>
                <ul class="list-disc ps-5">
                    @for (issue of issues(); track $index) {
                        <li>
                            @if (issue.target; as target) {
                                <button
                                    type="button"
                                    class="text-start underline underline-offset-2"
                                    (click)="focusField(target)"
                                >
                                    {{ target.label }} — {{ issue.message }}
                                </button>
                            } @else {
                                {{ issue.message }}
                            }
                        </li>
                    }
                </ul>
            </section>
        }
    `,
})
export class UiFormErrorSummaryComponent {
    private readonly document = inject(DOCUMENT);
    private readonly injector = inject(Injector);
    private pending?: AfterRenderRef;

    /**
     * A translated introduction for the error list.
     */
    readonly heading = input.required<string>();
    /**
     * Include field errors and any messages applying to the entire form.
     */
    readonly issues = input.required<readonly UiFormIssue[]>();
    /**
     * Hide the summary before submission and after reset.
     */
    readonly submitted = input(false);
    /**
     * Open the target step or panel before the next render.
     */
    readonly reveal = output<UiFormTarget>();

    /**
     * Cancels older focus requests. Native details ancestors expand automatically, while custom
     * panels are controlled by the parent. Render hooks belong to the component injector.
     */
    protected focusField(target: UiFormTarget): void {
        this.pending?.destroy();
        this.reveal.emit(target);
        this.pending = afterNextRender(
            () => {
                if (
                    !this.submitted() ||
                    !this.issues().some((item) => item.target?.id === target.id)
                )
                    return;
                const field = this.document.getElementById(target.id);
                if (!field) return;
                for (let node = field.parentElement; node; node = node.parentElement) {
                    if (node.localName === 'details') node.setAttribute('open', '');
                }
                field.focus();
            },
            { injector: this.injector },
        );
    }
}

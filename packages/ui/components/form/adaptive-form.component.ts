import { preventUiDefault } from '../../utils/activation';
import { uiLabel } from '../../utils/locale';
import { UiNativeResetScheduler } from '../../utils/native-reset';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    afterNextRender,
    computed,
    contentChildren,
    inject,
    input,
    signal,
} from '@angular/core';

/**
 * A logical group of controls. The native form retains every field during step changes.
 * Put actions shared between steps outside these groups.
 */
@Component({
    selector: 'ui-form-step',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <h3>{{ heading() }}</h3>
        <ng-content />
    `,
    styles: `
        :host {
            display: grid;
            grid-template-columns: repeat(
                auto-fit,
                minmax(min(100%, var(--ui-field-width, 16rem)), 1fr)
            );
            gap: 0.875rem;
            min-width: 0;
        }
        :host([hidden]) {
            display: none;
        }
        h3 {
            grid-column: 1/-1;
            font-weight: 500;
        }
    `,
})
export class UiFormStepComponent {
    /** Localized heading displayed at the start of the step. */
    readonly heading = input.required<string>();
    readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
}

type Editor = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/**
 * Exclude disabled and non-editable native controls from focus movement. Validation still
 * belongs to the browser and custom validity messages stay intact.
 */
function isEditor(node: Element): node is Editor {
    return (
        (node instanceof HTMLInputElement ||
            node instanceof HTMLSelectElement ||
            node instanceof HTMLTextAreaElement) &&
        !node.matches(
            ':disabled,[type=hidden],[type=submit],[type=reset],[type=button],[type=image]',
        )
    );
}

/**
 * Adds a responsive grid, keyboard navigation and optional review steps to a native form.
 * Keep submit buttons in the actions slot. The browser owns validity and FormData, including
 * when validation needs to reveal a previous step. A native reset returns to the first step
 * and refreshes the required count unless the application cancels the event.
 */
@Component({
    selector: 'form[uiAdaptiveForm]',
    exportAs: 'uiAdaptiveForm',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '(input)': 'updateValidity()',
        '(change)': 'updateValidity()',
        '(keydown.enter)': 'onEnter($event)',
        '(focusin)': 'refresh()',
        'data-slot': 'adaptive-form',
    },
    template: `
        <div class="fields">
            <ng-content />
        </div>
        <footer>
            @if (requiredCount()) {
                <!-- A native reset can replace the text node inside an output. Bind its owner. -->
                <output [textContent]="remainingSummary()"></output>
            }
            @if (cursor() >= 0) {
                <button type="button" [disabled]="cursor() === 0" (click)="move(-1)">
                    {{ localizedPreviousFieldLabel() }}
                </button>
                <button
                    type="button"
                    [disabled]="cursor() === editors().length - 1"
                    (click)="move(1)"
                >
                    {{ localizedNextFieldLabel() }}
                </button>
            }
            @if (steps().length > 1) {
                <span dir="ltr">{{ current() + 1 }} / {{ steps().length }}</span>
                <button type="button" [disabled]="!current()" (click)="go(current() - 1)">
                    {{ localizedBackLabel() }}
                </button>
                @if (!last()) {
                    <button type="button" (click)="advance()">{{ localizedNextLabel() }}</button>
                }
            }
            <div [hidden]="!last()"><ng-content select="[uiFormActions]" /></div>
        </footer>
    `,
    styles: `
        :host {
            display: block;
            min-inline-size: 0;
            --ui-field-width: 16rem;
        }
        .fields {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--ui-field-width)), 1fr));
            gap: 0.875rem;
            align-items: start;
        }
        footer {
            position: sticky;
            inset-block-end: max(var(--ui-keyboard, 0px), var(--ui-host-keyboard, 0px));
            background: var(--background);
            display: flex;
            flex-wrap: wrap;
            gap: 0.5rem;
            align-items: center;
            padding-block: 0.5rem max(0.5rem, env(safe-area-inset-bottom, 0px));
            z-index: 1;
        }
        footer > div {
            margin-inline-start: auto;
            max-inline-size: 100%;
        }
        button {
            border: 1px solid var(--border);
            padding: 0.25rem 0.625rem;
            border-radius: var(--radius);
            min-block-size: 44px;
            overflow-wrap: anywhere;
        }
        button:disabled {
            opacity: 0.5;
        }
        output {
            font-size: 0.8125rem;
            overflow-wrap: anywhere;
        }
    `,
})
export class UiAdaptiveFormComponent {
    /** Localized labels for the action row. */
    readonly previousFieldLabel = input('Previous field');
    protected readonly localizedPreviousFieldLabel = uiLabel(
        this.previousFieldLabel, 'ui.adaptiveForm.previousFieldLabel', 'Previous field', 'Предыдущее поле',
    );
    /** Name for moving focus to the next visible field. */
    readonly nextFieldLabel = input('Next field');
    protected readonly localizedNextFieldLabel = uiLabel(
        this.nextFieldLabel, 'ui.adaptiveForm.nextFieldLabel', 'Next field', 'Следующее поле',
    );
    /** Returns to the preceding group without clearing its draft. */
    readonly backLabel = input('Back');
    protected readonly localizedBackLabel = uiLabel(
        this.backLabel, 'ui.adaptiveForm.backLabel', 'Back', 'Назад',
    );
    /** Advances to the next group after native validation succeeds. */
    readonly nextLabel = input('Continue');
    protected readonly localizedNextLabel = uiLabel(
        this.nextLabel, 'ui.adaptiveForm.nextLabel', 'Continue', 'Продолжить',
    );
    /** Identifies the count of invalid required controls. */
    readonly remainingLabel = input('Required fields left');
    protected readonly localizedRemainingLabel = uiLabel(
        this.remainingLabel, 'ui.adaptiveForm.remainingLabel', 'Required fields left', 'Осталось обязательных полей',
    );
    private readonly form = inject<ElementRef<HTMLFormElement>>(ElementRef).nativeElement;
    private readonly nativeReset = new UiNativeResetScheduler();

    protected readonly steps = contentChildren(UiFormStepComponent);
    protected readonly current = signal(0);
    protected readonly last = computed(() => this.current() >= this.steps().length - 1);
    protected readonly editors = signal<readonly Editor[]>([]);
    protected readonly cursor = signal(-1);
    protected readonly requiredCount = signal(0);
    protected readonly remaining = signal(0);

    /**
     * Keep the native output as plain text because a form reset replaces its children.
     * The built-in English and Russian labels end in a strong left-to-right letter.
     * Otherwise isolate the fraction so the total cannot move ahead of the remainder.
     */
    protected readonly remainingSummary = computed<string>(() => {
        const label = this.localizedRemainingLabel();
        const count = `${this.remaining()} / ${this.requiredCount()}`;
        const endsInLtrLetter = /[\p{Script=Latin}\p{Script=Cyrillic}]$/u.test(label);
        return endsInLtrLetter ? `${label} ${count}` : `${label} \u2066${count}\u2069`;
    });

    /**
     * Restrict all measurements to this form. Release native listeners and observers when
     * the form is removed. A delayed invalid event cannot focus a disconnected field.
     */
    constructor() {
        const destroy = inject(DestroyRef);
        afterNextRender(() => {
            const view = this.form.ownerDocument.defaultView;
            if (!view) return;
            let queued = false;
            /**
             * Reveal the first invalid field even if the active step hides its ancestor.
             */
            const invalid = (event: Event): void => {
                const field = event.target;
                if (!(field instanceof HTMLElement)) return;
                const position = this.steps().findIndex((step) => step.element.contains(field));
                const hidden = position >= 0 && position !== this.current();
                if (hidden) event.preventDefault();
                if (queued) return;
                queued = true;
                if (hidden) this.go(position, false);
                queueMicrotask(() => {
                    queued = false;
                    if (hidden && field.isConnected) field.focus();
                });
            };
            /**
             * The Enter key must not submit a partially completed wizard.
             */
            const submit = (event: Event): void => {
                if (this.last()) return;
                const canceled = event.defaultPrevented;
                event.preventDefault();
                // A native cancellation still reaches Angular submit listeners on this form.
                event.stopImmediatePropagation();
                if (!canceled) this.advance();
            };
            /**
             * Move the action bar above an overlaid keyboard without double-counting
             * keyboards that resize the layout viewport.
             */
            const resize = (): void => {
                const viewport = view.visualViewport;
                const offset =
                    viewport?.scale === 1
                        ? Math.max(0, view.innerHeight - viewport.height - viewport.offsetTop)
                        : 0;
                this.form.style.setProperty('--ui-keyboard', offset + 'px');
            };
            const observer = new view.MutationObserver(() => this.sync());
            observer.observe(this.form, {
                subtree: true,
                childList: true,
                attributes: true,
                attributeFilter: ['disabled', 'required', 'readonly', 'hidden', 'inert', 'type'],
            });
            this.form.addEventListener('invalid', invalid, true);
            this.form.addEventListener('submit', submit, true);
            this.form.addEventListener('reset', this.reset);
            view.visualViewport?.addEventListener('resize', resize);
            view.visualViewport?.addEventListener('scroll', resize);
            resize();
            this.sync();
            destroy.onDestroy(() => {
                observer.disconnect();
                this.form.removeEventListener('invalid', invalid, true);
                this.form.removeEventListener('submit', submit, true);
                this.form.removeEventListener('reset', this.reset);
                view.visualViewport?.removeEventListener('resize', resize);
                view.visualViewport?.removeEventListener('scroll', resize);
            });
        });
    }

    /**
     * Wait for ancestor listeners and the browser's default action. A microtask can run
     * between listeners when a user clicks a reset button, before either has finished.
     *
     * @param event Native reset whose cancellation leaves the current step intact.
     */
    private readonly reset = (event: Event): void => {
        this.nativeReset.schedule(event, () => {
            if (this.form.isConnected) this.go(0, false);
        });
    };

    /**
     * Keep all step nodes mounted so external forms and browser autofill keep their identity.
     */
    private sync(): void {
        if (this.current() >= this.steps().length)
            this.current.set(Math.max(0, this.steps().length - 1));
        this.steps().forEach((step, index) => {
            const hidden = index !== this.current();
            if (step.element.hidden !== hidden) step.element.hidden = hidden;
        });
        this.refresh();
    }

    /**
     * Advance before implicit submission can validate a later step. Leave multiline
     * editing, suggestions, IME confirmation and custom keyboard commands to the editor.
     */
    protected onEnter(event: Event): void {
        if (
            this.last() ||
            event.defaultPrevented ||
            !(event instanceof KeyboardEvent) ||
            event.isComposing ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey
        )
            return;
        const field = event.target;
        if (
            !(field instanceof HTMLInputElement) ||
            field.form !== this.form ||
            field.matches('[list],[role="combobox"]') ||
            !['text', 'email', 'url', 'tel', 'password', 'number'].includes(field.type)
        )
            return;
        preventUiDefault(event);
        this.advance();
    }

    /**
     * Count required controls across all steps without forcing a layout on every keystroke.
     */
    protected updateValidity(
        fields: readonly Editor[] = Array.from(this.form.elements).filter(isEditor),
    ): void {
        const required = fields.filter((field) => field.required && field.willValidate);
        this.requiredCount.set(required.length);
        this.remaining.set(required.filter((field) => !field.validity.valid).length);
    }

    /**
     * Recheck programmatically edited fields without firing input or validation events.
     */
    refresh(): void {
        const fields = Array.from(this.form.elements).filter(isEditor);
        this.updateValidity(fields);
        const visible = fields.filter(
            (field) => field.getClientRects().length && !field.closest('[inert]'),
        );
        const previous = this.editors()[this.cursor()];
        const active = this.form.ownerDocument.activeElement;
        const index = visible.findIndex((field) => field === active);
        this.editors.set(visible);
        if (index >= 0 || !previous) this.cursor.set(index);
        else this.cursor.set(visible.indexOf(previous));
    }

    /**
     * Focus the next eligible field without synthesizing keyboard input.
     */
    protected move(direction: number): void {
        const next = this.editors()[this.cursor() + direction];
        next?.focus();
        next?.scrollIntoView({ block: 'nearest' });
    }

    /**
     * Validate only the group being left.
     */
    protected advance(): void {
        this.refresh();
        for (const field of this.editors()) {
            if (!field.reportValidity()) return;
        }
        this.go(this.current() + 1);
    }

    /**
     * Return to a group and announce its heading when it has no focusable fields.
     */
    protected go(index: number, focus = true): void {
        this.current.set(index);
        this.sync();
        if (!focus) return;
        const step = this.steps()[index]?.element;
        if (!step) return;
        step.tabIndex = -1;
        const next = this.editors().find((field) => step.contains(field)) ?? step;
        next.focus();
    }
}

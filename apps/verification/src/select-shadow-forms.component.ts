import {
    ChangeDetectionStrategy,
    Component,
    ViewEncapsulation,
    afterNextRender,
    input,
    model,
    signal,
} from '@angular/core';
import {
    UiSelectComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import type { UiSelectOption, UiSelectValue } from '@ui/components/select';

/**
 * Checks native Select form ownership inside an open ShadowRoot. Replacing the form preserves
 * Select, its form input, and the parent model. The reset event stays within the shadow tree.
 */
@Component({
    selector: 'verification-select-shadow-controls',
    encapsulation: ViewEncapsulation.ShadowDom,
    imports: [UiSelectComponent, UiSelectTriggerComponent, UiSelectValueComponent],
    template: `
        <section (reset)="onNativeReset($event)">
            @if (formVisible()) {
                @if (revision() % 2 === 0) {
                    <form id="select-shadow-owner" data-shadow-owner data-revision="even"></form>
                } @else {
                    <form id="select-shadow-owner" data-shadow-owner data-revision="odd"></form>
                }
            }
            <ui-select
                virtualScroll
                name="choice"
                form="select-shadow-owner"
                defaultValue="0"
                [(value)]="value"
                [items]="items"
            >
                <ui-select-trigger aria-label="Выбор внутри ShadowRoot">
                    <ui-select-value />
                </ui-select-trigger>
            </ui-select>
            <button id="select-shadow-reset" type="reset" form="select-shadow-owner">
                Сбросить текущую ShadowRoot-форму
            </button>
            <span
                data-shadow-reset-count
                [attr.data-count]="resetCount()"
                [attr.data-prevented]="lastResetPrevented()"
            ></span>
        </section>
    `,
    styles: ':host { display: grid; gap: 1rem; padding: 1rem; border: 1px solid currentColor; }',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectShadowControlsComponent {
    /**
     * The external consumer owns the model independently of the form instance.
     */
    readonly value = model<UiSelectValue>('4999');

    /**
     * An external button creates the form after Select first binds.
     */
    readonly formVisible = input(true);

    /**
     * Even and odd values alternate between Angular branches with distinct native form nodes.
     */
    readonly revision = input(0);

    /**
     * A form ancestor cancels reset after the helper’s capture listeners run in the same
     * ShadowRoot.
     */
    readonly cancelReset = input(false);
    protected readonly resetCount = signal(0);
    protected readonly lastResetPrevented = signal(false);

    /**
     * The full collection verifies that reset works independently of the mounted virtual rows.
     */
    protected readonly items: readonly UiSelectOption[] = Array.from(
        { length: 5000 },
        (_, index) => ({
            value: String(index),
            label: `Вариант ${index}`,
        }),
    );

    /**
     * Reports delivery and final cancellation of the native event in the fixture DOM.
     *
     * @param event The inner form’s bubbling, non-composed reset event.
     */
    protected onNativeReset(event: Event): void {
        if (this.cancelReset()) event.preventDefault();
        this.lastResetPrevented.set(event.defaultPrevented);
        this.resetCount.update((count) => count + 1);
    }
}

/**
 * Reproduces matching form IDs in separate tree scopes and replaces the owner at runtime. The
 * status element stays outside form association so WebKit cannot replace Angular-managed text
 * during native reset.
 */
@Component({
    selector: 'verification-select-shadow-forms',
    imports: [SelectShadowControlsComponent],
    template: `
        <main
            id="select-shadow-fixture"
            class="grid gap-4 p-6"
            [attr.data-hydrated]="ready() ? 'ready' : 'pending'"
        >
            <h1>Select: формы разных DOM-деревьев</h1>
            <form id="select-shadow-owner">
                <button id="select-document-reset" type="reset">Сбросить форму документа</button>
            </form>
            <div class="flex flex-wrap gap-4">
                <button
                    id="select-shadow-replace"
                    type="button"
                    (click)="revision.set(revision() + 1)"
                >
                    Заменить ShadowRoot-форму
                </button>
                <button
                    id="select-shadow-toggle-form"
                    type="button"
                    (click)="formVisible.set(!formVisible())"
                >
                    Показать или удалить ShadowRoot-форму
                </button>
                <button id="select-shadow-restore" type="button" (click)="value.set('4999')">
                    Установить последний вариант
                </button>
                <button
                    id="select-shadow-toggle-cancel"
                    type="button"
                    [attr.aria-pressed]="cancelReset()"
                    (click)="cancelReset.set(!cancelReset())"
                >
                    Отменять reset внутри ShadowRoot
                </button>
            </div>
            <verification-select-shadow-controls
                [revision]="revision()"
                [formVisible]="formVisible()"
                [cancelReset]="cancelReset()"
                [(value)]="value"
            />
            <span id="select-shadow-value" role="status">{{ value() }}</span>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectShadowFormsComponent {
    protected readonly value = signal<UiSelectValue>('4999');
    protected readonly revision = signal(0);
    protected readonly formVisible = signal(true);
    protected readonly cancelReset = signal(false);
    protected readonly ready = signal(false);

    /**
     * Marks the completed client render separately from the production build marker.
     */
    constructor() {
        afterNextRender(() => this.ready.set(true));
    }
}

import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
    UiQuestionnaireComponent,
    UiQuestionnaireItemDirective,
    UiQuestionnaireTitleDirective,
    UiQuestionnaireDescriptionComponent,
    UiQuestionnaireChoicesComponent,
    UiQuestionnaireChoiceComponent,
    UiQuestionnaireInputDirective,
    UiQuestionnaireErrorComponent,
    UiQuestionnaireProgressComponent,
    UiQuestionnairePreviousComponent,
    UiQuestionnaireNextComponent,
    UiQuestionnaireSkipComponent,
    UiQuestionnaireSubmitComponent,
} from '@ui/components/questionnaire';
import type {
    UiQuestionnaireAnswer,
    UiQuestionnaireAnswers,
    UiQuestionnaireSubmitEvent,
    UiQuestionnaireStatus,
    UiQuestionnaireValidator,
} from '@ui/components/questionnaire';

/**
 * Exercise a native form with a conditional step, multiple answer types, built-in navigation
 * buttons, and serialization of all completed questions.
 */
@Component({
    imports: [
        UiQuestionnaireComponent,
        UiQuestionnaireItemDirective,
        UiQuestionnaireTitleDirective,
        UiQuestionnaireDescriptionComponent,
        UiQuestionnaireChoicesComponent,
        UiQuestionnaireChoiceComponent,
        UiQuestionnaireInputDirective,
        UiQuestionnaireErrorComponent,
        UiQuestionnaireProgressComponent,
        UiQuestionnairePreviousComponent,
        UiQuestionnaireNextComponent,
        UiQuestionnaireSkipComponent,
        UiQuestionnaireSubmitComponent,
    ],
    template: `
        <form
            uiQuestionnaire
            #questionnaire="uiQuestionnaire"
            [(value)]="value"
            shortcuts="letters"
            [disabled]="disabled()"
            [validate]="validator()"
            (submitted)="submitted = $event"
            (reset)="cancelReset() ? $event.preventDefault() : null"
        >
            <ui-questionnaire-progress />
            <fieldset uiQuestionnaireItem name="role" required [invalid]="invalid()"
                (statusChange)="roleStatuses.push($event)">
                <legend uiQuestionnaireTitle>Роль</legend>
                <ui-questionnaire-description>Выберите вариант или введите свой</ui-questionnaire-description>
                <ui-questionnaire-choices>
                    <ui-questionnaire-choice value="blocked" disabled>Недоступно</ui-questionnaire-choice>
                    @if (extraRole()) {
                        <ui-questionnaire-choice value="writer">Автор</ui-questionnaire-choice>
                    }
                    @for (option of roles(); track option.value) {
                        <ui-questionnaire-choice [value]="option.value">{{ option.label }}</ui-questionnaire-choice>
                    }
                </ui-questionnaire-choices>
                <input uiQuestionnaireInput aria-label="Своя роль" />
                <ui-questionnaire-error />
            </fieldset>
            @if (showMulti()) {
                <fieldset uiQuestionnaireItem name="tools" multiple required>
                    <legend uiQuestionnaireTitle>Инструменты</legend>
                    <ui-questionnaire-choice value="angular" [defaultChecked]="angularDefault()">Angular</ui-questionnaire-choice>
                    <ui-questionnaire-choice value="figma" [disabled]="blockedTool()">
                        Figma
                    </ui-questionnaire-choice>
                    <input uiQuestionnaireInput aria-label="Свои инструменты" [disabled]="blockedInput()"
                        [defaultValue]="toolDefault()" />
                    <ui-questionnaire-error />
                </fieldset>
            }
            <fieldset uiQuestionnaireItem name="email" [required]="requiredEmail()">
                <legend uiQuestionnaireTitle>Почта</legend>
                <input uiQuestionnaireInput type="email" aria-label="Почта" />
                <ui-questionnaire-error />
            </fieldset>
            <button uiQuestionnairePrevious id="previous">Назад</button>
            <button uiQuestionnaireSkip id="skip">Пропустить</button>
            <button uiQuestionnaireNext id="next">Далее</button>
            <button uiQuestionnaireSubmit id="submit">Отправить</button>
            <button type="reset" id="reset">Сбросить</button>
        </form>
    `,
})
class QuestionnaireHost {
    readonly value = signal<UiQuestionnaireAnswers>({});
    readonly disabled = signal(false);
    readonly invalid = signal(false);
    readonly extraRole = signal(false);
    readonly roles = signal([
        { value: 'a', label: 'Разработчик' },
        { value: 'b', label: 'Дизайнер' },
    ]);
    readonly showMulti = signal(true);
    readonly blockedTool = signal(false);
    readonly blockedInput = signal(false);
    readonly toolDefault = signal('');
    readonly angularDefault = signal(false);
    readonly requiredEmail = signal(false);
    readonly cancelReset = signal(false);
    readonly roleStatuses: UiQuestionnaireStatus[] = [];
    readonly validator = signal<UiQuestionnaireValidator | null>(null);
    submitted: UiQuestionnaireSubmitEvent | undefined;
}

/**
 * Build a serializable answer for the draft restoration scenario.
 */
function answer(choices: readonly string[] = [], input = '', inputSelected = false): UiQuestionnaireAnswer {
    return { choices, input, inputSelected, skipped: false };
}

/**
 * Find a native form element without accessing protected handlers.
 */
function element<T extends HTMLElement = HTMLElement>(selector: string): T {
    const found = document.querySelector<T>(selector);
    if (!found) {
        throw new Error(`No element matches ${selector}.`);
    }
    return found;
}

/**
 * Edit the native text input and notify the directive of user input.
 */
function text(label: string, value: string): void {
    const input = element<HTMLInputElement>(`input[aria-label="${label}"]`);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * Send a keystroke to the active question and allow separate checks for cancellation.
 */
function key(target: HTMLElement, key: string, options: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options });
    target.dispatchEvent(event);
    return event;
}

/**
 * Collect text from the nodes that describe the question. Missing references must fail the check,
 * even when required is removed dynamically.
 *
 * @param question Native group for one questionnaire step.
 * @returns Hint, required status, and visible error in ARIA reference order.
 */
function descriptions(question: HTMLFieldSetElement): string {
    return (question.getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .filter(Boolean)
        .map((id) => {
            const description = document.getElementById(id);
            if (!description) {
                throw new Error(`Missing question description with ID ${id}.`);
            }
            return description.textContent ?? '';
        })
        .join(' ');
}

/**
 * Mount the template with all controls and return the public root.
 */
async function setup(initial: UiQuestionnaireAnswers = {}) {
    const fixture = TestBed.createComponent(QuestionnaireHost);
    fixture.componentInstance.value.set(initial);
    await fixture.whenStable();
    const root = fixture.debugElement
        .query(By.directive(UiQuestionnaireComponent))
        .injector.get(UiQuestionnaireComponent);
    return { fixture, root, host: fixture.componentInstance };
}

describe('Questionnaire answers and navigation', () => {
    it('emits statusChange once when typing changes the status to answered', async () => {
        const { fixture, host } = await setup();
        text('Своя роль', 'А');
        await fixture.whenStable();
        text('Своя роль', 'Автор');
        await fixture.whenStable();
        text('Своя роль', '');
        await fixture.whenStable();
        expect(host.roleStatuses).toEqual(['unanswered', 'answered', 'unanswered']);
    });

    it('validates each answer once on Ctrl+Enter at the last step', async () => {
        const { fixture, root, host } = await setup({
            role: answer(['a']),
            tools: answer(['angular']),
            email: answer([], 'user@example.com', true),
        });
        const validated: string[] = [];
        host.validator.set((name) => {
            validated.push(name);
            return null;
        });
        root.item.set('email');
        await fixture.whenStable();
        key(element('input[aria-label="Почта"]'), 'Enter', { ctrlKey: true });
        await fixture.whenStable();
        expect(validated).toEqual(['role', 'tools', 'email']);
        expect(host.submitted?.formData.get('email')).toBe('user@example.com');
    });

    it('links the legend and description and hides other steps without disabling them', async () => {
        const { root } = await setup();
        expect(root.total()).toBe(3);
        expect(root.current()).toBe(1);
        expect(element<HTMLFieldSetElement>('fieldset[name="role"]')?.hidden).toBe(false);
        const hidden = element<HTMLFieldSetElement>('fieldset[name="tools"]');
        expect(hidden.hidden).toBe(true);
        expect(hidden.hasAttribute('inert')).toBe(true);
        expect(hidden.disabled).toBe(false);
        expect(element('[role="progressbar"]').getAttribute('aria-valuenow')).toBe('1');
        expect(element<HTMLButtonElement>('#previous').hidden).toBe(true);
        expect(element<HTMLButtonElement>('#skip').hidden).toBe(true);
    });

    it('describes the required question, hint, and error without unsupported aria-required', async () => {
        const { fixture, root, host } = await setup();
        const question = element<HTMLFieldSetElement>('fieldset[name="role"]');
        expect(question.hasAttribute('aria-required')).toBe(false);
        expect(question.firstElementChild?.tagName).toBe('LEGEND');
        expect(descriptions(question)).toContain('Обязательный вопрос');
        expect(descriptions(question)).toContain('Выберите вариант или введите свой');
        expect(question.querySelectorAll('input[required]')).toHaveLength(0);

        element<HTMLButtonElement>('#next').click();
        await fixture.whenStable();
        expect(descriptions(question)).toContain('Обязательный вопрос');
        expect(descriptions(question)).toContain(root.error('role'));

        const email = element<HTMLFieldSetElement>('fieldset[name="email"]');
        expect(descriptions(email)).not.toContain('Обязательный вопрос');
        host.requiredEmail.set(true);
        await fixture.whenStable();
        expect(descriptions(email)).toContain('Обязательный вопрос');
        host.requiredEmail.set(false);
        await fixture.whenStable();
        expect(descriptions(email)).not.toContain('Обязательный вопрос');
    });

    it('shows an error for an empty required step and keeps Next available', async () => {
        const { fixture, root } = await setup();
        expect(element<HTMLButtonElement>('#next').disabled).toBe(false);
        element<HTMLButtonElement>('#next').click();
        await fixture.whenStable();
        expect(root.current()).toBe(1);
        expect(root.error('role')).toContain('обязательный');
        expect(document.activeElement).toBe(element('input[value="a"]'));
        expect(root.skip()).toBe(false);
    });

    it('excludes free text on radio selection but keeps the draft for later', async () => {
        const { fixture, root } = await setup();
        text('Своя роль', 'Аналитик');
        await fixture.whenStable();
        expect(root.answer('role').inputSelected).toBe(true);
        element<HTMLInputElement>('input[value="a"]').click();
        await fixture.whenStable();
        expect(root.answer('role')).toEqual(answer(['a'], 'Аналитик', false));
        text('Своя роль', 'Инженер');
        await fixture.whenStable();
        expect(root.answer('role')).toEqual(answer([], 'Инженер', true));
        expect(element<HTMLInputElement>('input[value="a"]').checked).toBe(false);
    });

    it('combines multiple choices with free text and submits only enabled values', async () => {
        const { fixture, root, host } = await setup({
            role: answer(['a']),
            tools: answer(['angular', 'figma'], 'Собственный', true),
            email: { ...answer(), skipped: true },
        });
        host.blockedTool.set(true);
        host.blockedInput.set(true);
        await fixture.whenStable();
        expect(root.submit()).toBe(true);
        expect(host.submitted?.formData.getAll('role')).toEqual(['a']);
        expect(host.submitted?.formData.getAll('tools')).toEqual(['angular']);
        expect(host.submitted?.formData.has('email')).toBe(false);
    });

    it('requires an explicit skip for an optional question and completes without a value', async () => {
        const { fixture, root, host } = await setup({ role: answer(['a']), tools: answer(['angular']) });
        root.item.set('email');
        await fixture.whenStable();
        expect(root.submit()).toBe(false);
        expect(root.error('email')).toContain('пропустите');
        expect(root.skip()).toBe(true);
        await fixture.whenStable();
        expect(root.status('email')).toBe('skipped');
        expect(host.submitted?.formData.has('email')).toBe(false);
        expect(element<HTMLButtonElement>('#submit').type).toBe('submit');
    });

    it('checks native email validity and the custom schema on the last step', async () => {
        const { fixture, root, host } = await setup({ role: answer(['b']), tools: answer(['figma']) });
        root.item.set('email');
        host.requiredEmail.set(true);
        host.validator.set((name, answer) =>
            name === 'email' && !answer.input.endsWith('@example.com') ? 'Нужен example.com' : null,
        );
        await fixture.whenStable();
        text('Почта', 'не почта');
        await fixture.whenStable();
        expect(root.submit()).toBe(false);
        text('Почта', 'test@other.example');
        await fixture.whenStable();
        expect(root.submit()).toBe(false);
        expect(root.error('email')).toBe('Нужен example.com');
        text('Почта', 'test@example.com');
        await fixture.whenStable();
        element<HTMLButtonElement>('#submit').click();
        await fixture.whenStable();
        expect(host.submitted?.formData.get('email')).toBe('test@example.com');
    });

    it('navigates to the first hidden step with an error and respects external invalid state', async () => {
        const { fixture, root, host } = await setup({
            role: answer(['a']),
            tools: answer(['angular']),
            email: answer([], 'test@example.com', true),
        });
        root.item.set('email');
        host.invalid.set(true);
        await fixture.whenStable();
        expect(root.submit()).toBe(false);
        await fixture.whenStable();
        expect(root.activeName()).toBe('role');
        expect(document.activeElement).toBe(element('input[value="a"]'));
    });

    it('recalculates conditional steps and excludes removed answers from submission', async () => {
        const { fixture, root, host } = await setup({
            role: answer(['a']),
            tools: answer(['angular']),
            email: { ...answer(), skipped: true },
        });
        root.item.set('tools');
        host.showMulti.set(false);
        await fixture.whenStable();
        expect(root.total()).toBe(2);
        expect(root.activeName()).toBe('role');
        expect(root.submit()).toBe(true);
        expect(host.submitted?.formData.has('tools')).toBe(false);
        expect(root.answer('tools').choices).toEqual(['angular']);
    });

    it('restores an edited draft when a field with defaultValue reappears', async () => {
        const { fixture, root, host } = await setup();
        host.showMulti.set(false);
        host.toolDefault.set('Начальный текст');
        host.angularDefault.set(true);
        await fixture.whenStable();
        host.showMulti.set(true);
        await fixture.whenStable();
        expect(root.answer('tools')).toEqual(answer(['angular'], 'Начальный текст', true));
        text('Свои инструменты', 'Мой черновик');
        await fixture.whenStable();
        host.showMulti.set(false);
        await fixture.whenStable();
        host.showMulti.set(true);
        await fixture.whenStable();
        expect(root.answer('tools').input).toBe('Мой черновик');
        element<HTMLFormElement>('form').reset();
        await fixture.whenStable();
        expect(root.answer('tools')).toEqual(answer(['angular'], 'Начальный текст', true));
    });

    it('keeps the original answer cleared externally when a field with defaultValue appears', async () => {
        const initial = { tools: answer([], 'Сохранённый ответ', true) };
        const { fixture, root, host } = await setup(initial);
        host.showMulti.set(false);
        host.value.set({});
        host.toolDefault.set('Локальное умолчание');
        await fixture.whenStable();
        host.showMulti.set(true);
        await fixture.whenStable();

        expect(host.value()).toEqual({});
        expect(root.answer('tools').input).toBe('');
        element<HTMLFormElement>('form').reset();
        await fixture.whenStable();
        expect(root.value()).toEqual(initial);
    });

    it('preserves external removal of an answer previously built from local defaults', async () => {
        const { fixture, root, host } = await setup();
        host.showMulti.set(false);
        host.toolDefault.set('Локальное умолчание');
        await fixture.whenStable();
        host.showMulti.set(true);
        await fixture.whenStable();
        expect(root.answer('tools').input).toBe('Локальное умолчание');
        host.showMulti.set(false);
        host.value.set({});
        await fixture.whenStable();
        host.showMulti.set(true);
        await fixture.whenStable();
        expect(host.value()).toEqual({});
        element<HTMLFormElement>('form').reset();
        await fixture.whenStable();
        expect(root.answer('tools').input).toBe('Локальное умолчание');
    });

    it('skips disabled options when assigning shortcuts and respects text input and IME', async () => {
        const { fixture, root } = await setup();
        const fieldset = element<HTMLFieldSetElement>('fieldset[name="role"]');
        fieldset.focus();
        key(fieldset, 'a');
        await fixture.whenStable();
        expect(root.answer('role').choices).toEqual(['a']);
        key(fieldset, 'b', { isComposing: true });
        expect(root.answer('role').choices).toEqual(['a']);
        const input = element<HTMLInputElement>('input[aria-label="Своя роль"]');
        expect(key(input, 'b').defaultPrevented).toBe(false);
        text('Своя роль', 'Длинный ответ');
        expect(key(input, 'ArrowUp').defaultPrevented).toBe(false);
        key(input, 'Enter', { ctrlKey: true });
        await fixture.whenStable();
        expect(root.activeName()).toBe('tools');
    });

    it('assigns A to a new first visible option inserted before existing ones', async () => {
        const { fixture, root, host } = await setup();
        host.extraRole.set(true);
        await fixture.whenStable();
        const first = element('input[value="writer"]');
        expect(first.getAttribute('aria-keyshortcuts')).toBe('A');
        key(element('fieldset[name="role"]'), 'a');
        await fixture.whenStable();
        expect(root.answer('role').choices).toEqual(['writer']);
    });

    it('reassigns shortcuts when tracked @for options move', async () => {
        const { fixture, root, host } = await setup();
        const designer = element('input[value="b"]');
        expect(designer.getAttribute('aria-keyshortcuts')).toBe('B');
        host.roles.update((roles) => [...roles].reverse());
        await fixture.whenStable();
        expect(element('input[value="b"]')).toBe(designer);
        expect(designer.getAttribute('aria-keyshortcuts')).toBe('A');
        key(element('fieldset[name="role"]'), 'a');
        await fixture.whenStable();
        expect(root.answer('role').choices).toEqual(['b']);
    });

    it('selects the last enabled field on ArrowUp from the fieldset', async () => {
        const { fixture } = await setup();
        const fieldset = element<HTMLFieldSetElement>('fieldset[name="role"]');
        fieldset.focus();
        key(fieldset, 'ArrowUp');
        await fixture.whenStable();
        expect(document.activeElement).toBe(element('input[aria-label="Своя роль"]'));
    });

    it('restores the initial model and honors reset cancellation', async () => {
        const initial = { role: answer(['b']) };
        const { fixture, root, host } = await setup(initial);
        element<HTMLInputElement>('input[value="a"]').click();
        root.next();
        host.cancelReset.set(true);
        element<HTMLFormElement>('form').reset();
        await fixture.whenStable();
        expect(root.activeName()).toBe('tools');
        expect(root.answer('role').choices).toEqual(['a']);
        host.cancelReset.set(false);
        element<HTMLFormElement>('form').reset();
        await fixture.whenStable();
        expect(root.value()).toEqual(initial);
        expect(root.activeName()).toBe('role');
    });

    it('blocks all actions when disabled and skips focus on a destroyed step', async () => {
        const { fixture, root } = await setup({ role: answer(['a']) });
        root.next();
        fixture.destroy();
        fixture.nativeElement.remove();
        await Promise.resolve();
        expect(document.querySelector('fieldset')).toBeNull();
        const second = await setup({ role: answer(['a']) });
        second.host.disabled.set(true);
        await second.fixture.whenStable();
        expect(second.root.next()).toBe(false);
        expect(second.root.submit()).toBe(false);
        expect(second.root.skip()).toBe(false);
    });
});

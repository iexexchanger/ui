import { UiDraftValueDirective } from '../../utils/draft-value.directive';
import { NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    Injector,
    afterNextRender,
    afterRenderEffect,
    computed,
    forwardRef,
    inject,
    input,
    linkedSignal,
    model,
    output,
    signal,
    viewChildren,
    type OnChanges,
    type OnInit,
    type SimpleChanges,
    type TemplateRef,
} from '@angular/core';
import {
    NG_VALUE_ACCESSOR,
    Validators,
    FormControl,
    type ControlValueAccessor,
} from '@angular/forms';
import { UI_FORMS, UiChanges, type UiSaveChanges } from '../../core/behavior/changes';
import { UiIdGenerator } from '../../utils/id-generator';
import { injectUiText } from '../../utils/locale';
import { UiFieldComponent, UiFieldErrorComponent, UiFieldLabelDirective } from '../field';
import { UiInputDirective } from '../input/input.directive';
import { UiTextareaDirective } from '../textarea';
import { UiDynamicChoiceComponent } from './choice.component';
import { UiDecimalFieldComponent } from '../decimal-field/decimal-field.component';
import { parseUiDecimal } from '../decimal-field/decimal';
import { UiButtonComponent } from '../button/button.component';
import { buildUiForm, updateUiForm, type FormRow } from './form-state';
import { isUiDynamicValue } from './field-guards';
import { parseUiFields } from './schema';
import type {
    UiDynamicField,
    UiDynamicEditor,
    UiFieldCalculation,
    UiFieldSource,
    UiFieldFile,
    UiDynamicValue,
    UiDynamicValidator,
    UiDynamicFieldContext,
} from './dynamic-form.types';

/**
 * Render an allowlisted schema with Field labels, errors and registered editor families.
 * The model keeps the editable draft. Submission emits only validated, visible fields.
 */
@Component({
    selector: 'ui-dynamic-form',
    exportAs: 'uiDynamicForm',
    imports: [
        UiDraftValueDirective,
        NgTemplateOutlet,
        UiFieldComponent,
        UiFieldErrorComponent,
        UiFieldLabelDirective,
        UiInputDirective,
        UiTextareaDirective,
        UiDynamicChoiceComponent,
        UiDecimalFieldComponent,
        UiButtonComponent,
    ],
    providers: [
        UiChanges,
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UiDynamicFormComponent),
            multi: true,
        },
    ],
    templateUrl: './dynamic-form.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { 'data-slot': 'dynamic-form', '(focusout)': 'touch()', '[attr.aria-busy]': 'pending()' },
    styles: [
        `
            :host {
                display: block;
                min-width: 0;
                width: 100%;
                container-type: inline-size;
                contain-intrinsic-inline-size: 32rem;
            }
            .fields {
                display: grid;
                gap: 1rem;
                grid-template-columns: minmax(0, 1fr);
            }
            .wide {
                grid-column: 1 / -1;
            }
            ui-field {
                overflow-wrap: anywhere;
            }
            @container (min-width: 36rem) {
                .fields {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                }
            }
        `,
    ],
})
export class UiDynamicFormComponent implements ControlValueAccessor, OnInit, OnChanges {
    private readonly owner = inject(DestroyRef);
    private readonly injector = inject(Injector);
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly policy = inject(UI_FORMS);
    private readonly controlValue = signal<UiDynamicValue | null>(null);
    private readonly controlDisabled = signal(false);
    private readonly pickers = viewChildren(UiDynamicChoiceComponent);
    private readonly files = viewChildren<ElementRef<HTMLInputElement>>('upload');
    private readonly keys = signal<ReadonlyMap<string, readonly number[]>>(new Map());
    private readonly nativeResetRevision = signal(0);
    private readonly failures = signal<Readonly<Record<string, string>>>({});
    private initial: UiDynamicValue = {};
    private published: UiDynamicValue | undefined;
    private nextKey = 100;
    private validation: AbortController | undefined;
    private changed?: (value: UiDynamicValue) => void;
    protected touch: () => void = () => undefined;
    protected readonly text = injectUiText();
    protected readonly prefix = inject(UiIdGenerator).getId('ui-dynamic-');
    readonly changes = inject(UiChanges);

    /**
     * An ordered schema. Conditional references must point to earlier sibling fields.
     */
    readonly fields = input.required<readonly UiDynamicField[]>();
    /**
     * Resolve named option lists using declared sibling values and an abort signal.
     */
    readonly sources = input<Readonly<Record<string, UiFieldSource>>>({});
    /**
     * Trusted, synchronous derived text editors. A schema can only reference a registered key.
     */
    readonly calculations = input<Readonly<Record<string, UiFieldCalculation>>>({});
    /**
     * Emit the native selection on a file change. Files never enter the serializable draft.
     */
    readonly fileChange = output<UiFieldFile>();
    /**
     * The editable model includes hidden drafts until reset. Defaults to an empty object.
     * A replacement record becomes the reset baseline and clears native file selections.
     */
    readonly value = model<UiDynamicValue>({});
    /**
     * Named application validators. Unknown names fail closed on submit.
     */
    readonly validators = input<Readonly<Record<string, UiDynamicValidator>>>({});
    /**
     * Trusted application templates keyed by custom editor name.
     */
    readonly templates = input<Readonly<Record<string, TemplateRef<UiDynamicFieldContext>>>>({});
    /**
     * Errors by dotted field path. Blank messages never override local validation.
     * Clear resolved errors in the host after an edit.
     */
    readonly serverErrors = input<Readonly<Record<string, string>>>({});
    /**
     * Disable all editing and exclude native fields from FormData.
     */
    readonly disabled = input(false);
    /**
     * Optional save handler for the nearest confirmation scope.
     */
    readonly saveChanges = input<UiSaveChanges>();
    /**
     * Override the inherited protection setting for this editor.
     */
    readonly protectUnsavedChanges = input<boolean>();
    /**
     * Emit once after all active fields pass validation. Call markSaved after persistence.
     */
    readonly submitted = output<UiDynamicValue>();
    readonly dirty = signal(false);
    readonly pending = signal(false);
    readonly data = computed<UiDynamicValue>(() => {
        const value = this.controlValue() ?? this.value();
        return isUiDynamicValue(value) ? value : {};
    });
    private readonly schema = computed(() => parseUiFields(this.fields()));
    protected readonly state = computed(() =>
        buildUiForm(
            this.schema(),
            this.data(),
            this.keys(),
            this.calculations(),
            this.nativeResetRevision() + ':',
        ),
    );
    protected readonly unavailable = computed(() => this.controlDisabled() || this.disabled());
    private readonly serverMessages = computed(() =>
        Object.fromEntries(
            Object.entries(this.serverErrors()).filter(
                ([, message]) => typeof message === 'string' && message.trim().length > 0,
            ),
        ),
    );
    protected readonly errors = computed(() => ({ ...this.failures(), ...this.serverMessages() }));
    protected readonly steps = computed(() => this.state().steps);
    protected readonly step = linkedSignal<readonly number[], number>({
        source: this.steps,
        computation: (steps, previous) =>
            previous && steps.includes(previous.value) ? previous.value : steps[0],
    });
    protected readonly index = computed(() => this.steps().indexOf(this.step()));

    /**
     * Participate in the closest panel or page guard. Attach native listeners only while
     * a containing form exists, after hydration.
     */
    constructor() {
        this.changes.register(
            {
                dirty: () =>
                    Boolean(this.protectUnsavedChanges() ?? this.policy.protectUnsavedChanges) &&
                    this.dirty(),
                save: this.saveChanges,
                revision: this.data,
            },
            this.owner,
        );
        this.owner.onDestroy(() => this.cancel());
        afterRenderEffect((cleanup) => {
            const form = this.host.closest('form');
            if (!form) return;
            const controller = new AbortController();
            if (!this.changed) {
                form.addEventListener(
                    'submit',
                    (event) => {
                        if (event.defaultPrevented) return;
                        event.preventDefault();
                        void this.submit();
                    },
                    { signal: controller.signal },
                );
            }
            form.addEventListener(
                'reset',
                (event) => {
                    queueMicrotask(() => {
                        if (event.defaultPrevented || controller.signal.aborted) return;
                        // The browser has reset even unchanged DOM properties. Remount them
                        // from the model, letting Angular Forms own its own reset and events.
                        this.nativeResetRevision.update((revision) => revision + 1);
                        if (this.changed) this.clearEditors();
                        else this.reset();
                    });
                },
                { signal: controller.signal },
            );
            cleanup(() => controller.abort());
        });
    }

    /**
     * Preserve the initial draft for native reset without serializing it.
     */
    ngOnInit(): void {
        this.initial = this.data();
    }

    /**
     * A two-way binding writes the exact published object back to this component.
     * Only a new record replaces the saved draft. A new schema also invalidates files
     * because an identical native name might now belong to a different field.
     */
    ngOnChanges(changes: SimpleChanges): void {
        const valueChanged = Boolean(changes['value']);
        const echo =
            valueChanged && this.published !== undefined && this.value() === this.published;
        if (valueChanged) this.published = undefined;
        if (echo && Object.keys(changes).length === 1) return;
        this.cancel();
        const replacement = valueChanged && !echo && !this.changed;
        if (replacement || changes['fields']) {
            this.clearEditors();
            this.failures.set({});
        }
        if (replacement) this.markSaved();
    }

    /**
     * Accept the draft captured before a save. A later edit remains dirty even if the
     * previous request succeeded. Omit the snapshot for an immediate local acceptance.
     * @param snapshot The exact data() reference submitted by the caller.
     */
    markSaved(snapshot: UiDynamicValue = this.data()): void {
        if (snapshot !== this.data()) return;
        this.initial = snapshot;
        this.dirty.set(false);
    }

    /**
     * Restore the last saved snapshot, clearing local errors and returning to the first step.
     */
    reset(): void {
        this.clearEditors();
        this.publish(this.initial);
        this.step.set(this.steps()[0]);
        this.dirty.set(false);
    }

    /**
     * Angular Forms writes do not notify the owning control.
     */
    writeValue(value: unknown): void {
        this.cancel();
        this.clearEditors();
        const next = isUiDynamicValue(value) ? value : {};
        this.controlValue.set(next);
        this.failures.set({});
        this.markSaved();
    }

    /**
     * Notify Angular Forms only after a user edit or an explicit reset.
     */
    registerOnChange(fn: (value: UiDynamicValue) => void): void {
        this.changed = fn;
    }

    /**
     * Delegate touched state to the host form on focus exit.
     */
    registerOnTouched(fn: () => void): void {
        this.touch = fn;
    }

    /**
     * Stop validation immediately when a parent form disables this editor.
     */
    setDisabledState(disabled: boolean): void {
        this.controlDisabled.set(disabled);
        if (disabled) this.cancel();
    }

    /**
     * Traverse only declared groups, skipping the numerical index of repeat items.
     */
    private siblings(path: string): readonly UiDynamicField[] {
        let fields = this.schema();
        for (const name of path.split('.').slice(0, -1)) {
            if (/^\d+$/u.test(name)) continue;
            const branch = fields.find((item) => item.name === name);
            if (!branch || !('fields' in branch)) return [];
            fields = branch.fields;
        }
        return fields;
    }

    /**
     * OTP keeps leading zeros. Range sliders use the browser's native 0–100 control.
     */
    protected inputType(type: UiDynamicEditor['type']): string {
        if (type === 'otp') return 'text';
        if (type === 'slider') return 'range';
        return type;
    }

    /**
     * Drop identities tied to the previous repeat items and clear native selections
     * before Angular can reuse a file input at the same field path.
     */
    private clearEditors(): void {
        this.keys.set(new Map());
        for (const file of this.files()) file.nativeElement.value = '';
    }

    /**
     * Invalidate late validation and save responses without storing a private filename.
     */
    protected selectFile(row: FormRow, element: HTMLInputElement): void {
        if (this.unavailable() || row.step !== this.step()) return;
        this.publish({ ...this.data() });
        this.fileChange.emit({ path: row.path, file: element.files?.item(0) ?? null });
    }

    /**
     * Read a text edit only after IME composition commits.
     */
    protected edit(
        row: FormRow,
        input: HTMLInputElement | HTMLTextAreaElement,
        event: Event,
    ): void {
        if ('isComposing' in event && event.isComposing) return;
        this.update(row, input.value);
    }

    /**
     * Ignore late callbacks from templates removed by a condition or a step change.
     */
    protected update(row: FormRow, value: string): void {
        if (this.unavailable() || row.kind !== 'editor' || row.step !== this.step()) return;
        const latest = this.state().rows.find(
            (item) => item.kind === 'editor' && item.key === row.key,
        );
        if (
            latest?.kind !== 'editor' ||
            latest.path !== row.path ||
            latest.field !== row.field ||
            latest.field.compute ||
            latest.value === value
        )
            return;
        let draft = updateUiForm(this.data(), row.path, () => value);
        // Resolve dependencies in declaration order. Only siblings in this repeat item
        // may lose their selection. A hidden dependent must also forget its previous ID.
        const prefix = row.path.slice(0, row.path.lastIndexOf('.') + 1);
        const affected = new Set([row.field.name]);
        for (const field of this.siblings(row.path)) {
            if ('fields' in field || !field.dependsOn?.some((name) => affected.has(name))) continue;
            affected.add(field.name);
            if ('source' in field && field.source)
                draft = updateUiForm(draft, prefix + field.name, () => '');
        }
        this.publish(draft);
    }

    /**
     * Keep template callbacks outside the markup and preserve native label associations.
     */
    protected context(row: FormRow): UiDynamicFieldContext {
        return {
            $implicit: row.kind === 'editor' ? row.value : '',
            id: this.prefix + row.path,
            name: row.path,
            disabled: this.unavailable(),
            errorId: this.errors()[row.path] ? this.prefix + row.path + ':error' : null,
            update: (value) => this.update(row, value),
        };
    }

    /**
     * Preserve surviving DOM identities when a middle row is removed.
     */
    protected repeat(row: FormRow): void {
        if (this.unavailable() || (row.kind !== 'add' && row.kind !== 'remove')) return;
        if (row.kind === 'add' && !row.canAdd) return;
        const path = row.kind === 'add' ? row.path : row.group;
        const key = row.kind === 'add' ? row.key : row.key.slice(0, row.key.lastIndexOf('.'));
        const keys = new Map(this.keys());
        const data = updateUiForm(this.data(), path, (value) => {
            const items: readonly UiDynamicValue[] = Array.isArray(value) ? value : [];
            const ids = keys.get(key) ?? items.map((_, i) => i);
            if (row.kind === 'remove') {
                keys.set(
                    key,
                    ids.filter((_, i) => i !== row.index),
                );
                return items.filter((_, i) => i !== row.index);
            }
            if (items.length >= 100) return items;
            keys.set(key, [...ids, this.nextKey++]);
            return [...items, {}];
        });
        this.keys.set(keys);
        this.publish(data);
    }

    /**
     * Return to a previous step without discarding the current draft.
     */
    protected back(): void {
        this.cancel();
        this.step.set(this.steps()[Math.max(0, this.index() - 1)]);
    }

    /**
     * Validate the current step before advancing. On the final step recheck the entire
     * visible model and reveal the first failing step, including server errors.
     */
    async submit(): Promise<boolean> {
        if (this.pending() || this.unavailable()) return false;
        this.touch();
        const snapshot = this.state();
        const final = this.index() === this.steps().length - 1;
        const errors: Record<string, string> = {};
        const controller = new AbortController();
        this.validation = controller;
        this.pending.set(true);
        try {
            for (const row of snapshot.rows) {
                if (row.kind !== 'editor' || (!final && row.step !== this.step())) continue;
                if (this.serverMessages()[row.path]) continue;
                const error = await this.validate(row, snapshot.data, controller.signal);
                if (controller.signal.aborted || this.state() !== snapshot) return false;
                if (error) errors[row.path] = error;
            }
            this.failures.set(errors);
            const first = snapshot.rows.find(
                (row) =>
                    row.kind === 'editor' &&
                    (final || row.step === this.step()) &&
                    this.errors()[row.path],
            );
            if (first) {
                this.step.set(first.step);
                if (this.policy.focusFirstError !== false) this.focus(first.path);
                return false;
            }
            if (!final) {
                this.step.set(this.steps()[this.index() + 1]);
                return false;
            }
            this.submitted.emit(snapshot.data);
            return true;
        } finally {
            if (this.validation === controller) this.cancel();
        }
    }

    /**
     * Built-in checks run before a trusted named validator. Never render exception text.
     */
    private async validate(
        row: Extract<FormRow, { kind: 'editor' }>,
        data: UiDynamicValue,
        signal: AbortSignal,
    ): Promise<string | null> {
        const { field, value } = row;
        const invalid = this.text(
            'form.validation.invalid',
            'Invalid value.',
            'Enter a valid value.',
            'Значение заполнено некорректно.',
        );
        const file = field.type === 'file';
        const toggle = field.type === 'checkbox' || field.type === 'switch';
        const missing = file
            ? !this.files().some(
                  (item) =>
                      item.nativeElement.name === row.path && item.nativeElement.files?.length,
              )
            : !value.trim() || (toggle && value !== 'true');
        if (row.required && missing)
            return this.text(
                'form.validation.required',
                'Required',
                'This field is required.',
                'Поле обязательно для заполнения.',
            );
        if (field.type === 'custom' && !this.templates()[field.template]) return invalid;
        if (value) {
            if (
                ['select', 'radio', 'multi-select', 'combobox', 'date', 'date-range'].includes(
                    field.type,
                ) &&
                !this.pickers()
                    .find((child) => child.row().key === row.key)
                    ?.valid()
            )
                return invalid;
            if (toggle && value !== 'true' && value !== 'false') return invalid;
            if (field.type === 'number' && !/^-?(?:\d+|\d*\.\d+)(?:e[+-]?\d+)?$/iu.test(value))
                return invalid;
            if (field.type === 'time' && !/^(?:[01]\d|2[0-3]):[0-5]\d$/u.test(value))
                return invalid;
            if (field.type === 'color' && !/^#[a-f0-9]{6}$/iu.test(value)) return invalid;
            if (field.type === 'slider' && (!/^\d+$/u.test(value) || Number(value) > 100))
                return invalid;
            if (
                field.type === 'decimal' &&
                parseUiDecimal(value, { scale: field.scale ?? 2 }).kind !== 'valid'
            )
                return invalid;
            if (field.type === 'email' && Validators.email(new FormControl(value))) return invalid;
        }
        if (!field.validator) return null;
        const validator = this.validators()[field.validator];
        if (!validator) return invalid;
        try {
            return await validator(value, data, signal);
        } catch {
            return invalid;
        }
    }

    /**
     * Resolve the new control after its step becomes visible, scoped to this document.
     */
    private focus(path: string): void {
        afterNextRender(
            () => {
                const editor = this.host.ownerDocument.getElementById(this.prefix + path);
                if (editor && this.host.contains(editor) && this.errors()[path]) editor.focus();
            },
            { injector: this.injector },
        );
    }

    /**
     * Keep only one draft owner for the current integration mode.
     */
    private publish(value: UiDynamicValue): void {
        this.cancel();
        this.failures.set({});
        this.dirty.set(true);
        if (this.changed) {
            this.controlValue.set(value);
            this.changed(value);
        } else {
            this.published = value;
            this.value.set(value);
        }
    }

    /**
     * Abort pending work on edits, external writes, resets and destruction.
     */
    private cancel(): void {
        this.validation?.abort();
        this.validation = undefined;
        this.pending.set(false);
    }
}

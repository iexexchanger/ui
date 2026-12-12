import {
    ChangeDetectionStrategy,
    Component,
    afterNextRender,
    computed,
    signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import type { UiSelectChangeEvent, UiSelectOption, UiSelectValue } from '@ui/components/select';

/**
 * Switches how Select binds to the form while sharing the data and panel.
 */
type VirtualSelectMode = 'model' | 'cva' | 'signal' | 'multiple' | 'blur' | 'cancel' | 'disabled';

/**
 * Uses the three public density settings without imposing a test row height.
 */
type VirtualSelectDensity = 'compact' | 'default' | 'comfortable';

/**
 * Creates 5,000 option records without mounting Item components. Disabling the penultimate option
 * tests navigation beyond the mounted rows.
 *
 * @returns The full collection with stable string values.
 */
function createVirtualOptions(): readonly UiSelectOption[] {
    return Array.from({ length: 5000 }, (_, index) => ({
        value: String(index),
        label: `Вариант ${index}`,
        disabled: index === 4998,
    }));
}

/**
 * Exercises virtual Select in production using public inputs, forms, and DOM events. Initial
 * selection 4500 tests the label during SSR and before the row window mounts. Unmounting
 * separately lets a click measure a cold mount.
 */
@Component({
    selector: 'verification-select-virtual',
    imports: [
        ReactiveFormsModule,
        FormField,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    template: `
        <main id="select-virtual-fixture" [attr.data-hydrated]="hydrated() ? 'ready' : 'pending'">
            <h1>Виртуальный Select: 5000 вариантов</h1>
            <div class="verification-stack">
                <label for="virtual-mode">Режим Select</label>
                <select id="virtual-mode" [value]="mode()" (change)="setMode($event)">
                    <option value="model">Модель</option>
                    <option value="cva">CVA</option>
                    <option value="signal">Signal Forms</option>
                    <option value="multiple">Несколько значений</option>
                    <option value="blur">CVA updateOn blur</option>
                    <option value="cancel">Отмена выбора</option>
                    <option value="disabled">Все варианты disabled</option>
                </select>
                <label for="virtual-density">Плотность Select</label>
                <select id="virtual-density" [value]="density()" (change)="setDensity($event)">
                    <option value="compact">Компактная</option>
                    <option value="default">Обычная</option>
                    <option value="comfortable">Просторная</option>
                </select>
                <label>
                    <input
                        type="checkbox"
                        [checked]="searchable()"
                        (change)="toggleSearch($event)"
                    />
                    Включить поиск
                </label>
                <label>
                    <input
                        type="checkbox"
                        [checked]="cancelReset()"
                        (change)="toggleReset($event)"
                    />
                    Отменять reset
                </label>
                <button id="virtual-remove" type="button" (click)="mounted.set(false)">
                    Удалить Select
                </button>
                <button id="virtual-mount" type="button" (click)="mount()">
                    Создать Select с 5000 вариантами
                </button>
            </div>
            <section (reset)="cancelReset() ? $event.preventDefault() : null">
                @if (mounted()) {
                    @switch (mode()) {
                        @case ('cva') {
                            <form id="virtual-form" [formGroup]="cvaGroup">
                                <ui-select
                                    virtualScroll
                                    name="choice"
                                    [items]="options()"
                                    [density]="density()"
                                    [searchable]="searchable()"
                                    formControlName="choice"
                                >
                                    <ui-select-trigger aria-label="Виртуальный выбор">
                                        <ui-select-value />
                                    </ui-select-trigger>
                                    <ui-select-content />
                                </ui-select>
                                <button type="reset">Сбросить форму</button>
                            </form>
                        }
                        @case ('blur') {
                            <form id="virtual-form">
                                <ui-select
                                    virtualScroll
                                    name="choice"
                                    [items]="options()"
                                    [density]="density()"
                                    [searchable]="searchable()"
                                    [formControl]="blurControl"
                                >
                                    <ui-select-trigger aria-label="Виртуальный выбор">
                                        <ui-select-value />
                                    </ui-select-trigger>
                                    <ui-select-content />
                                </ui-select>
                                <button type="reset">Сбросить форму</button>
                            </form>
                        }
                        @case ('signal') {
                            <form id="virtual-form" (reset)="fields().reset({ choice: '4500' })">
                                <ui-select
                                    virtualScroll
                                    [items]="options()"
                                    [density]="density()"
                                    [searchable]="searchable()"
                                    [formField]="fields.choice"
                                >
                                    <ui-select-trigger aria-label="Виртуальный выбор">
                                        <ui-select-value />
                                    </ui-select-trigger>
                                    <ui-select-content />
                                </ui-select>
                                <button type="reset">Сбросить форму</button>
                            </form>
                        }
                        @default {
                            <form id="virtual-form">
                                <ui-select
                                    virtualScroll
                                    name="choice"
                                    [items]="options()"
                                    [density]="density()"
                                    [searchable]="searchable()"
                                    [multiple]="mode() === 'multiple'"
                                    [defaultValue]="defaultValue()"
                                    [(value)]="value"
                                    [(touched)]="touched"
                                    (valueChangeDetails)="onSelection($event)"
                                >
                                    <ui-select-trigger aria-label="Виртуальный выбор">
                                        <ui-select-value />
                                    </ui-select-trigger>
                                    <ui-select-content />
                                </ui-select>
                                <button type="reset">Сбросить форму</button>
                            </form>
                        }
                    }
                }
            </section>
            <button id="virtual-after" type="button">Поле после Select</button>
            <output data-testid="virtual-value">{{ currentValue() }}</output>
            <output data-testid="virtual-touched">{{ currentTouched() }}</output>
            <output data-testid="virtual-dirty">{{ currentDirty() }}</output>
            <output data-testid="virtual-logical-count">{{ options().length }}</output>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectVirtualFixtureComponent {
    protected readonly hydrated = signal(false);
    protected readonly mounted = signal(true);
    protected readonly mode = signal<VirtualSelectMode>('model');
    protected readonly density = signal<VirtualSelectDensity>('default');
    protected readonly searchable = signal(false);
    protected readonly cancelReset = signal(false);
    protected readonly value = signal<UiSelectValue>('4500');
    protected readonly touched = signal(false);
    private readonly allOptions = signal(createVirtualOptions());
    protected readonly options = computed(() => {
        const options = this.allOptions();
        return this.mode() === 'disabled'
            ? options.map((option) => ({ ...option, disabled: true }))
            : options;
    });
    protected readonly defaultValue = computed<UiSelectValue>(() =>
        this.mode() === 'multiple' ? ['4500'] : '4500',
    );
    protected readonly cvaControl = new FormControl('4500', { nonNullable: true });
    protected readonly cvaGroup = new FormGroup({ choice: this.cvaControl });
    protected readonly blurControl = new FormControl('4500', {
        nonNullable: true,
        updateOn: 'blur',
    });
    private readonly cvaValue = toSignal(this.cvaControl.valueChanges, { initialValue: '4500' });
    private readonly blurValue = toSignal(this.blurControl.valueChanges, { initialValue: '4500' });
    private readonly cvaEvents = toSignal(this.cvaControl.events, { initialValue: null });
    private readonly blurEvents = toSignal(this.blurControl.events, { initialValue: null });
    protected readonly signalData = signal({ choice: '4500' });
    protected readonly fields = form(this.signalData, { name: 'virtualSignal' });
    protected readonly currentValue = computed(() => {
        switch (this.mode()) {
            case 'cva':
                return JSON.stringify(this.cvaValue());
            case 'blur':
                return JSON.stringify(this.blurValue());
            case 'signal':
                return JSON.stringify(this.signalData().choice);
            default:
                return JSON.stringify(this.value());
        }
    });
    /**
     * Angular reads public CVA getters outside reactive tracking. A control event invalidates the
     * computed signal so the fixture reflects touched without an explicit tick.
     */
    protected readonly currentTouched = computed(() => {
        switch (this.mode()) {
            case 'cva':
                this.cvaEvents();
                return this.cvaControl.touched;
            case 'blur':
                this.blurEvents();
                return this.blurControl.touched;
            case 'signal':
                return this.fields.choice().touched();
            default:
                return this.touched();
        }
    });
    /**
     * Tracks dirty through the same public events. Standalone model changes must not appear as
     * Angular form state when no form exists.
     */
    protected readonly currentDirty = computed(() => {
        switch (this.mode()) {
            case 'cva':
                this.cvaEvents();
                return this.cvaControl.dirty;
            case 'blur':
                this.blurEvents();
                return this.blurControl.dirty;
            case 'signal':
                return this.fields.choice().dirty();
            default:
                return false;
        }
    });

    /**
     * Marks only the browser render. The marker stays pending on the server.
     */
    constructor() {
        afterNextRender(() => this.hydrated.set(true));
    }

    /**
     * Creates a fresh collection during a trusted click, matching the baseline workload, then
     * mounts a new Select without warming it up first.
     */
    protected mount(): void {
        this.allOptions.set(createVirtualOptions());
        this.mounted.set(true);
    }

    /**
     * Switches form bindings and resets the scenario to an independent starting state.
     * @param event Native change event from the fixed list of modes.
     */
    protected setMode(event: Event): void {
        const value = event.target instanceof HTMLSelectElement ? event.target.value : '';
        switch (value) {
            case 'model':
            case 'cva':
            case 'signal':
            case 'multiple':
            case 'blur':
            case 'cancel':
            case 'disabled':
                this.mode.set(value);
                break;
            default:
                return;
        }
        this.value.set(value === 'multiple' ? ['4500'] : '4500');
        this.touched.set(false);
        this.cvaControl.reset('4500');
        this.blurControl.reset('4500');
        this.fields().reset({ choice: '4500' });
    }

    /**
     * Applies a public density setting so the viewport measures the actual CSS.
     * @param event Native selection of one of three supported values.
     */
    protected setDensity(event: Event): void {
        const value = event.target instanceof HTMLSelectElement ? event.target.value : '';
        if (value === 'compact' || value === 'default' || value === 'comfortable')
            this.density.set(value);
    }

    /**
     * Enables built-in search before opening the portal.
     * @param event The checkbox change triggered by the user.
     */
    protected toggleSearch(event: Event): void {
        if (event.target instanceof HTMLInputElement) this.searchable.set(event.target.checked);
    }

    /**
     * Allows a form ancestor to cancel reset late in event propagation.
     * @param event The checkbox change triggered by the user.
     */
    protected toggleReset(event: Event): void {
        if (event.target instanceof HTMLInputElement) this.cancelReset.set(event.target.checked);
    }

    /**
     * Cancels selection synchronously through the public event before the model updates.
     * @param event Cancelable Select request carrying the original user action.
     */
    protected onSelection(event: UiSelectChangeEvent): void {
        if (this.mode() === 'cancel') event.cancel();
    }
}

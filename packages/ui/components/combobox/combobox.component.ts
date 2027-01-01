import { uiLabel } from '../../utils/locale';
import { UiPanelTarget } from '../../core/overlay/adaptive';
import {
    adjacentOptionIndex,
    createVirtualEntries,
    refineListSearch,
    UiListIndex,
    UiVirtualListEntry,
    UiVirtualNavigation,
} from '../../utils/virtual-list';
import { UiProjectedListOrder } from '../../utils/virtual-order';
import { UiNativeFormName } from '../../utils/native-form-name';
import { UiNativeDisabledState } from '../../utils/native-disabled';
import type { UiListDensity } from '../../utils/list-density';
import { UiNativeResetScheduler } from '../../utils/native-reset';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    afterRenderEffect,
    booleanAttribute,
    computed,
    effect,
    forwardRef,
    inject,
    input,
    linkedSignal,
    model,
    signal,
    untracked,
} from '@angular/core';
import type { OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import type { ControlValueAccessor } from '@angular/forms';
import type { FormValueControl } from '@angular/forms/signals';
import { isDomNode, UiIdGenerator, UiItemRegistry } from '../../utils';
import { isUiFocusAvailable } from '../../utils/focus';
import { UI_FORM_CONTROL_BRIDGE } from '../form/form.tokens';
import type { UiFormControlBridge, UiFormControlState } from '../form/form.tokens';
import { UiFormFieldComponent } from '../form/form-field.component';
import { mergeIds } from '../form/form.utils';
import { UI_COMBOBOX_CONTEXT } from './combobox.tokens';
import type { UiComboboxContext, UiComboboxRegisteredItem } from './combobox.tokens';
import type { UiComboboxOpenFocusMode, UiComboboxOption, UiComboboxValue } from './combobox.types';
import { normalizeComboboxText } from './combobox.utils';

/**
 * Shared navigation source. A logical virtual row may have no DOM node until it scrolls into view.
 */
type UiLogicalComboboxItem = UiComboboxRegisteredItem | UiVirtualListEntry;

/**
 * Coordinates selection, search, and accessible navigation. The form stores stable IDs while
 * `items` supplies labels and metadata, making selected text available before the portal first
 * mounts.
 */
@Component({
    selector: 'ui-combobox',
    template: `
        <ng-content />
        <!--
            Mirror the selection to the proxy's defaultValue. Native reset must preserve
            required-field validity when a standalone FormControl retains its value.
        -->
        @if (isRequired()) {
            <input
                type="text"
                class="sr-only pointer-events-none"
                tabindex="-1"
                aria-hidden="true"
                required
                [readOnly]="readonly()"
                [disabled]="isDisabled()"
                [attr.value]="hasSelection() ? 'selected' : ''"
                [value]="hasSelection() ? 'selected' : ''"
                (invalid)="onNativeInvalid($event)"
            />
        }
        @if (nativeName()) {
            @for (selected of getSelectedValues(); track $index) {
                <input type="hidden" [name]="nativeName()" [value]="selected" [disabled]="isDisabled()" />
            }
        }
    `,
    styles: [':host { display: block; width: 100%; min-width: 0; }'],
    providers: [
        UiPanelTarget,
        { provide: UI_COMBOBOX_CONTEXT, useExisting: forwardRef(() => UiComboboxComponent) },
        { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => UiComboboxComponent), multi: true },
        { provide: UI_FORM_CONTROL_BRIDGE, useExisting: forwardRef(() => UiComboboxComponent) },
    ],
    exportAs: 'uiCombobox',
    host: {
        'data-slot': 'combobox',
        '[attr.id]': 'null',
        '[attr.aria-describedby]': 'null',
        '[attr.data-state]': 'isOpen() ? "open" : "closed"',
        '[attr.data-disabled]': 'isDisabled() ? "" : null',
        '[attr.data-invalid]': 'isInvalid() ? "" : null',
        '[attr.data-multiple]': 'multiple() ? "" : null',
        '(focusout)': 'onFocusOut($event)',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiComboboxComponent
    implements
        UiComboboxContext,
        ControlValueAccessor,
        FormValueControl<UiComboboxValue>,
        UiFormControlBridge,
        OnInit,
        OnChanges
{
    private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly destroyRef = inject(DestroyRef);
    private readonly formField = inject(UiFormFieldComponent, { optional: true });
    private readonly nativeReset = new UiNativeResetScheduler();
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-combobox-');
    private readonly itemRegistry = new UiItemRegistry<UiComboboxRegisteredItem>();
    private readonly formState = signal<UiFormControlState | null>(null);
    private readonly cvaDisabled = signal(false);
    private readonly editing = signal(false);
    private readonly triggerElement = signal<HTMLElement | null>(null);
    private inputElement: HTMLInputElement | null = null;
    private readonly nativeInputElement = signal<HTMLInputElement | null>(null);
    private externalInput: HTMLInputElement | null = null;
    private inputInPopup = false;
    /**
     * The outer fieldset governs the original trigger or input, independently of portal search.
     * Check it synchronously to block selection before the observer closes the session.
     */
    private readonly nativeDisabled = new UiNativeDisabledState(
        () => {
            const input = this.nativeInputElement();
            return this.triggerElement() ?? (this.inputInPopup ? null : input);
        },
        () => this.closeCombobox({ restoreFocus: false }),
    );
    private readonly panelTarget = inject(UiPanelTarget);
    private readonly panel = signal<HTMLElement | null>(null);
    private readonly listElement = signal<HTMLElement | null>(null);
    private pendingFocus: UiComboboxOpenFocusMode = 'input';
    private restoringFocus = false;
    private valueWasProvided = false;
    private hasWrittenValue = false;
    private readonly closingQuery = signal<string | null>(null);
    private initialValue: UiComboboxValue = null;
    private onChange: (value: UiComboboxValue) => void = () => {};
    private onTouched: () => void = () => {};

    /**
     * Sets row height, outer padding, and option spacing. `compact` preserves the original density
     * and `comfortable` offers larger touch targets.
     */
    readonly density = input<UiListDensity>('default');
    private readonly explicitDensity = signal(false);
    /**
     * Increase default touch rows and virtual pitch together. A consumer-specified density
     * always wins, including an explicit default.
     */
    readonly panelDensity = computed<UiListDensity>(() =>
        this.panelTarget.dialogId() && !this.explicitDensity() ? 'comfortable' : this.density(),
    );

    /**
     * Holds a string or null in single mode and an array in multiple mode.
     * A form reset can clear either selection with null.
     */
    readonly value = model<UiComboboxValue>(null);
    readonly defaultValue = input<UiComboboxValue>(null);
    readonly items = input<readonly UiComboboxOption[]>([]);
    /**
     * Builds rows from `items` and mounts only the visible window. With virtualization off, `items`
     * still supplies labels for projected options.
     */
    readonly virtualScroll = input(false, { transform: booleanAttribute });
    readonly multiple = input(false, { transform: booleanAttribute });
    readonly open = model<boolean | null>(null);
    readonly defaultOpen = input(false, { transform: booleanAttribute });
    readonly inputValue = model('');
    readonly touched = model(false);
    readonly id = input<string | null>(null);
    readonly name = input('');

    /**
     * Resolves the internal field name for Signal Forms while honoring an explicit `name`.
     */
    private readonly nativeFormName = new UiNativeFormName(this.name);
    protected readonly nativeName = this.nativeFormName.value;
    readonly placeholder = input($localize`:@@uiCombobox.placeholder:Выберите`);
    protected readonly localizedPlaceholder = uiLabel(this.placeholder, 'uiCombobox.placeholder', 'Select');
    readonly searchPlaceholder = input($localize`:@@uiCombobox.searchPlaceholder:Поиск`);
    protected readonly localizedSearchPlaceholder = uiLabel(this.searchPlaceholder, 'uiCombobox.searchPlaceholder', 'Search');
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly readonly = input(false, { transform: booleanAttribute });
    readonly required = input(false, { transform: booleanAttribute });
    readonly invalid = input(false, { transform: booleanAttribute });
    readonly ariaDescribedBy = input<string | null>(null, { alias: 'aria-describedby' });
    readonly nullable = input(false, { transform: booleanAttribute });
    readonly clearable = input(false, { transform: booleanAttribute });
    readonly autoHighlight = input(false, { transform: booleanAttribute });
    readonly loopFocus = input(true, { transform: booleanAttribute });

    /**
     * Disable built-in filtering for server results. A custom filter receives the searchable label
     * and the original query.
     */
    readonly filter = input<boolean | ((label: string, query: string) => boolean)>(true);
    /**
     * Checks the value and current query just before selection. A loader can reject a stale row
     * from the previous page before the template updates.
     */
    readonly canSelect = input<(value: string, query: string) => boolean>();
    private readonly selectedValues = computed<readonly string[]>(() => {
        const value = this.value();
        if (this.multiple()) {
            return Array.isArray(value) ? value : [];
        }
        return typeof value === 'string' ? [value] : [];
    });
    private readonly selectedSet = computed(() => new Set(this.selectedValues()));
    private readonly labels = computed(() => {
        const labels = new Map<string, string>();
        for (const item of this.items()) {
            labels.set(
                typeof item === 'string' ? item : item.value,
                typeof item === 'string' ? item : item.label,
            );
        }
        if (this.virtualScroll()) return labels;
        for (const item of this.itemRegistry.items()) {
            labels.set(item.value(), item.label());
        }
        return labels;
    });
    /**
     * Retains the last known labels across pages only for selected values. New metadata replaces
     * old labels and deselection releases the entry.
     */
    private readonly selectedLabels = linkedSignal<readonly string[], ReadonlyMap<string, string>>({
        source: this.selectedValues,
        computation: (values, previous) => {
            const labels = new Map<string, string>();
            for (const value of values) {
                const label = this.labels().get(value) ?? previous?.value.get(value);
                if (label !== undefined) {
                    labels.set(value, label);
                }
            }
            return labels;
        },
    });
    /**
     * Keep the logical dataset independent of mounted rows. Scrolling preserves the filter index
     * and row order.
     */
    private readonly logicalItems = computed<readonly UiLogicalComboboxItem[]>(() =>
        this.virtualScroll()
            ? createVirtualEntries(this.items(), this.getContentId())
            : this.itemRegistry.items(),
    );
    /**
     * Cache normalized fields independently of the query. Match each field separately to prevent
     * matches across field boundaries.
     */
    private readonly searchIndex = computed(() => this.logicalItems().map((item) => ({
        item,
        fields: [
            item.label(),
            item.value(),
            ...item.keywords(),
            ...(item instanceof UiVirtualListEntry ? [item.groupId] : []),
        ].map(normalizeComboboxText),
    })));
    private readonly activeQuery = computed(() => this.closingQuery() ?? this.inputValue());
    private readonly normalizedSearch = computed(() => normalizeComboboxText(this.activeQuery()));
    private readonly defaultMatches = refineListSearch(
        this.searchIndex,
        this.normalizedSearch,
        ({ fields }, query) => fields.some((field) => field.includes(query)),
    );
    private readonly navigationOrder = new UiProjectedListOrder<UiComboboxRegisteredItem>();
    /**
     * Custom matchers always see the original query and every label. Only built-in substring
     * matching can safely reuse a subset of the previous results.
     */
    private readonly visibleItems = computed(() => {
        const search = this.normalizedSearch();
        const filter = this.filter();
        if (!search || filter === false) {
            return this.logicalItems();
        }
        if (typeof filter === 'function') {
            const query = this.activeQuery();
            return this.logicalItems().filter((item) => filter(item.label(), query));
        }
        return this.defaultMatches().map(({ item }) => item);
    });
    private readonly visibleIds = computed(() => new UiListIndex(this.visibleItems()));
    private readonly visibleGroups = computed(
        () =>
            new Set(
                this.visibleItems().map((item) =>
                    item instanceof UiVirtualListEntry ? item.groupId : item.getGroupId(),
                ),
            ),
    );
    private readonly navigableItems = computed(() =>
        this.visibleItems().filter((item) => !item.disabled()),
    );

    /**
     * Mounted rows and the full dataset have separate lifetimes. Virtual rows retain their filtered
     * order and positions.
     */
    private readonly virtualItems = computed(() =>
        this.visibleItems().filter((item) => item instanceof UiVirtualListEntry),
    );
    private readonly projectedVisible = computed(() =>
        this.visibleItems().filter((item) => 'element' in item),
    );
    private readonly projectedNavigable = computed(() =>
        this.navigableItems().filter((item) => 'element' in item),
    );
    private readonly virtualByValue = computed(() =>
        new Map(this.virtualItems().map((item) => [item.value(), item])),
    );
    private readonly virtualIndices = computed(() => new UiListIndex(this.navigableItems()));

    /**
     * Keeps a manually highlighted option while available. On search or open, picks the first
     * automatic match in current DOM order. Lazy evaluation batches registrations without tracking
     * `listElement` or DOM order as extra reactive dependencies.
     */
    private readonly highlightedId = linkedSignal({
        source: () => ({
            items: this.navigableItems(),
            query: this.inputValue(),
            open: this.isOpen(),
            automatic: this.autoHighlight(),
        }),
        computation: (source, previous): string | null => {
            if (!source.open) {
                return null;
            }
            if (source.automatic && (!previous?.source.open || source.query !== previous.source.query)) {
                return untracked(() => this.getNavigableItems()[0]?.id ?? null);
            }
            const previousId = previous?.value;
            if (previousId != null) {
                const retained = this.virtualScroll()
                    ? this.virtualIndices().has(previousId)
                    : source.items.some((item) => item.id === previousId);
                if (retained) return previousId;
            }
            if (!source.automatic) return null;
            return untracked(() => this.getNavigableItems()[0]?.id ?? null);
        },
    });

    private readonly keyboardNavigation = new UiVirtualNavigation(this.highlightedId);

    /**
     * Scrolls the highlighted row after rendering. Projected options outlive their portal,
     * so release the DOM order observer whenever the list closes or switches to virtual
     * navigation. An external open binding can bypass `closeCombobox`.
     *
     * Defer native reset to the next task so an ancestor can still call `preventDefault`.
     * The shared helper rechecks form ownership after DOM moves, tracks zoneless stability,
     * and cancels pending work on unsubscribe.
     */
    constructor() {
        afterRenderEffect(() => {
            const id = this.highlightedId();
            if (!this.isOpen() || this.virtualScroll()) {
                this.navigationOrder.reset();
                return;
            }
            if (id) {
                this.itemRegistry.get(id)?.scrollIntoView();
            }
        });
        effect(() => {
            if (this.isDisabled() || this.readonly()) {
                this.closeCombobox();
            }
        });
        afterRenderEffect((cleanup) => {
            const release = this.nativeReset.bind(
                () => this.hostElement.closest('form'),
                () => {
                    if (this.hasWrittenValue) {
                        return;
                    }
                    this.writeValue(this.initialValue);
                    this.hasWrittenValue = false;
                    this.touched.set(false);
                    this.closeCombobox();
                },
            );
            cleanup(release);
        });
    }

    /**
     * Reads explicit value bindings before applying defaults. Model changes
     * refresh chip labels even with the list closed. External writes never call the form change
     * handler.
     */
    ngOnChanges(changes: SimpleChanges): void {
        if (changes['density']) this.explicitDensity.set(true);
        this.nativeFormName.onChanges(changes);
        this.valueWasProvided ||= !!changes['value'];
        this.selectedLabels();
    }

    /**
     * Saves the initial selection for native form reset. A value written by Angular Forms before
     * initialization takes precedence over `defaultValue`.
     */
    ngOnInit(): void {
        this.nativeFormName.initialize();
        if (!this.valueWasProvided) {
            this.writeValue(this.defaultValue());
            this.hasWrittenValue = false;
        }
        this.initialValue = this.multiple() ? [...this.selectedValues()] : this.value();
    }

    /**
     * Normalizes unknown CVA input without coercing objects to strings. Copies arrays and removes
     * duplicates without mutating the caller's model.
     */
    writeValue(value: unknown): void {
        this.valueWasProvided = true;
        this.hasWrittenValue = true;
        const normalized = Array.isArray(value)
            ? [...new Set(value.filter((item): item is string => typeof item === 'string'))]
            : typeof value === 'string'
              ? value
              : null;
        this.value.set(normalized);
        // The template may skip reading labels between synchronous CVA writes.
        this.selectedLabels();
        this.clearSearch();
    }

    /**
     * Registers a model change handler for user selections only.
     */
    registerOnChange(callback: (value: UiComboboxValue) => void): void {
        this.onChange = callback;
    }

    /**
     * Marks the control touched when focus leaves the entire combobox.
     */
    registerOnTouched(callback: () => void): void {
        this.onTouched = callback;
    }

    /**
     * Combines form and local disabled states while preserving both sources.
     */
    setDisabledState(disabled: boolean): void {
        this.cvaDisabled.set(disabled);
    }

    /**
     * Forwards the accessible name, errors, and constraints from the enclosing Field.
     */
    setUiFormControlState(state: UiFormControlState | null): void {
        this.formState.set(state);
    }

    /**
     * Shares the selected density with every part of the control, including the portal.
     */
    getDensity(): UiListDensity {
        return this.panelDensity();
    }

    /**
     * Returns the stable ID used by the native field and its ARIA references.
     */
    getRootId(): string {
        return this.id() ?? this.formState()?.id ?? this.fallbackId;
    }

    /**
     * Provides a stable field-to-list relationship before the portal mounts.
     */
    getContentId(): string {
        return `${this.getRootId()}-content`;
    }

    /**
     * Expose the content ID early but point `aria-controls` only at a mounted, open list. Reactive
     * panel registration adds the attribute after attachment and removes it as closing begins,
     * before the exit animation finishes.
     */
    getAriaControls(): string | null {
        const panel = this.panel();
        const id = this.getContentId();
        // An ID alone cannot track `@if`. Track list registration so DOM changes refresh ARIA even
        // when the panel remains open with the same ID.
        const list = this.listElement() ?? panel?.ownerDocument.getElementById(id);
        return this.isOpen() && list?.isConnected && panel?.contains(list) ? id : null;
    }

    /**
     * Resolves the open state while supporting `defaultOpen`.
     */
    isOpen(): boolean {
        return this.open() ?? this.defaultOpen();
    }

    /**
     * Opens an available list without reopening it during focus restoration.
     */
    openCombobox(options: { focus?: UiComboboxOpenFocusMode } = {}): void {
        if (this.isDisabled() || this.readonly() || this.isOpen() || this.restoringFocus) {
            return;
        }
        this.closingQuery.set(null);
        this.pendingFocus = options.focus ?? 'input';
        this.open.set(true);
    }

    /**
     * Ends editing and restores the selected label. Wait for visibility to change before restoring
     * focus and cancel pending restoration on teardown.
     */
    closeCombobox(options: { restoreFocus?: boolean } = {}): void {
        if (this.isOpen()) {
            this.closingQuery.set(this.inputValue());
        }
        this.open.set(false);
        this.editing.set(false);
        this.inputValue.set('');
        if (options.restoreFocus) {
            this.panelTarget.restore(() => {
                if (!this.destroyRef.destroyed && !this.isOpen()) {
                    this.focusTrigger();
                }
            });
        }
    }

    /**
     * Toggles the panel from a separate trigger or the field's arrow button.
     */
    toggleCombobox(options: { focus?: UiComboboxOpenFocusMode } = {}): void {
        if (this.isOpen()) {
            this.closeCombobox();
        } else {
            this.openCombobox(options);
        }
    }

    /**
     * Tracks the positioning anchor separately from the text input. Chips and in-panel search must
     * not shift or resize the open list.
     */
    registerTrigger(element: HTMLElement): void {
        this.triggerElement.set(element);
    }

    /**
     * Removes the anchor only if the departing element still owns it.
     */
    unregisterTrigger(element: HTMLElement): void {
        if (this.triggerElement() === element) {
            this.triggerElement.set(null);
        }
    }

    /**
     * Returns the current anchor for the shared overlay controller.
     */
    getTriggerElement(): HTMLElement | null {
        return this.triggerElement();
    }

    /**
     * Registers the text input as the keyboard target without changing the anchor. View replacement
     * updates fieldset observation even without a separate trigger.
     */
    registerInput(element: HTMLInputElement | null, insidePopup = false): void {
        if (!insidePopup) this.externalInput = element;
        this.inputElement = element ?? this.externalInput;
        this.inputInPopup = insidePopup && element !== null;
        this.nativeInputElement.set(this.externalInput ?? element);
    }

    /**
     * Tracks the portal to detect focus leaving the complete control.
     */
    registerPanel(panel: HTMLElement | null): void {
        this.panel.set(panel);
    }

    /** Registers the mounted list separately from the panel. */
    registerList(list: HTMLElement): void {
        this.listElement.set(list);
    }

    /**
     * Disconnects the order observer and releases the list. Tearing down an old panel leaves its
     * replacement registered.
     */
    unregisterList(list: HTMLElement): void {
        if (this.listElement() === list) {
            this.navigationOrder.reset();
            this.listElement.set(null);
        }
    }

    /**
     * Restores focus without scrolling the page or automatically opening the list.
     */
    focusTrigger(): void {
        this.restoringFocus = true;
        try {
            const input = this.externalInput;
            const target = input?.isConnected ? input : this.triggerElement();
            target?.focus({ preventScroll: true });
        } finally {
            this.restoringFocus = false;
        }
    }

    /**
     * Distinguishes outside clicks from interactions with the field, chips, or their buttons.
     */
    shouldCloseFromOutsidePointer(event: MouseEvent): boolean {
        return (
            !isDomNode(event.target) ||
            (!this.hostElement.contains(event.target) && !this.triggerElement()?.contains(event.target))
        );
    }

    /**
     * Reads the search query independently of the displayed selection label.
     */
    getSearchValue(): string {
        return this.inputValue();
    }

    /**
     * Keep a cleared input empty while editing. Restore the label only when the user selects an
     * option or closes the panel.
     */
    setSearchValue(value: string): void {
        this.editing.set(true);
        this.inputValue.set(value);
    }

    /**
     * Resets the filter and exits editing after selection.
     */
    clearSearch(): void {
        this.inputValue.set('');
        this.editing.set(false);
    }

    /**
     * Returns the field text for the current editing and selection modes.
     */
    getDisplayValue(): string {
        return this.multiple() || this.editing() ? this.inputValue() : (this.getSelectedLabel() ?? '');
    }

    /**
     * Supplies the selection placeholder to child inputs and triggers.
     */
    getPlaceholder(): string {
        return this.localizedPlaceholder();
    }

    /**
     * Returns the separate placeholder for in-panel search.
     */
    getSearchPlaceholder(): string {
        return this.localizedSearchPlaceholder();
    }

    /**
     * Exposes selection mode to child components through the typed context.
     */
    isMultiple(): boolean {
        return this.multiple();
    }

    /**
     * Checks local, Angular Forms, Field, and native fieldset restrictions. Read the DOM
     * synchronously to block selection before `MutationObserver` runs.
     */
    isDisabled(): boolean {
        return this.disabled() || this.cvaDisabled() || this.formState()?.disabled === true ||
            this.nativeDisabled.isDisabled();
    }

    /**
     * Allows reading and focus in `readonly` mode while preventing changes.
     */
    isReadonly(): boolean {
        return this.readonly();
    }

    /**
     * Combines local validation errors with the enclosing Field's state.
     */
    isInvalid(): boolean {
        return this.invalid() || this.formState()?.invalid === true;
    }

    /**
     * Forwards the required state to the accessible input itself.
     */
    isRequired(): boolean {
        return this.required() || this.formState()?.required === true;
    }

    /**
     * Returns references to the form hint and validation message.
     */
    getDescribedBy(): string | null {
        return mergeIds(this.ariaDescribedBy(), this.formState()?.describedBy);
    }

    /**
     * Preserves the visibility setting for the built-in clear button.
     */
    isClearable(): boolean {
        return this.clearable();
    }

    /**
     * Checks for selected IDs in constant time.
     */
    hasSelection(): boolean {
        return this.selectedValues().length > 0;
    }

    /**
     * Clears the selection and filter in a single user change.
     */
    clearSelection(): void {
        if (!this.isDisabled() && !this.readonly()) {
            this.commit(this.multiple() ? [] : null);
            this.clearSearch();
        }
    }

    /**
     * Removes an enabled chip while preserving the order of the remaining selection.
     */
    removeValue(value: string): void {
        if (!this.isDisabled() && !this.readonly() && this.isSelected(value)) {
            this.commit(this.multiple() ? this.selectedValues().filter((item) => item !== value) : null);
        }
    }

    /**
     * Validates an enabled option against the current query before changing the form. Single
     * selection closes the panel. Multiple selection keeps focus in the field.
     *
     * @param value Option ID from a row or keyboard highlight.
     */
    selectValue(value: string): void {
        if (this.isDisabled() || this.readonly() || this.canSelect()?.(value, this.inputValue()) === false) {
            return;
        }
        const registered = this.virtualScroll()
            ? this.virtualByValue().get(value)
            : this.itemRegistry.items().find((item) => item.value() === value);
        if ((this.virtualScroll() && !registered) || registered?.disabled()) {
            return;
        }
        if (this.multiple()) {
            const selected = this.selectedValues();
            this.commit(
                selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value],
            );
            this.clearSearch();
            this.inputElement?.focus({ preventScroll: true });
        } else {
            this.commit(this.nullable() && this.isSelected(value) ? null : value);
            this.closeCombobox({ restoreFocus: true });
        }
    }

    /**
     * Updates the model and notifies the form only when the selection changes. Confirming the same
     * option or clearing an empty multi-select leaves the CVA pristine. Compare arrays by value and
     * order.
     */
    private commit(value: UiComboboxValue): void {
        const previous = this.value();
        const changed = Array.isArray(value) && Array.isArray(previous)
            ? value.length !== previous.length || value.some((entry, index) => entry !== previous[index])
            : value !== previous;
        if (!changed) {
            return;
        }
        this.value.set(value);
        // Closing the portal or starting a query can remove the selected row before render.
        this.selectedLabels();
        this.onChange(value);
        // Selecting in the portal does not send a DOM `change` event through `FormField`.
        this.formField?.dismissErrorAfterUserChange();
    }

    /**
     * Checks the computed selection index without scanning every chip again.
     */
    isSelected(value: string): boolean {
        return this.selectedSet().has(value);
    }

    /**
     * Returns the last known label for a single selection, falling back to its ID.
     */
    getSelectedLabel(): string | null {
        const value = this.selectedValues()[0];
        return value === undefined ? null : (this.selectedLabels().get(value) ?? value);
    }

    /**
     * Orders labels to match the selected IDs.
     */
    getSelectedLabels(): string[] {
        const labels = this.selectedLabels();
        return this.selectedValues().map((value) => labels.get(value) ?? value);
    }

    /**
     * Returns a copy so callers cannot mutate the internal selection array.
     */
    getSelectedValues(): string[] {
        return [...this.selectedValues()];
    }

    /**
     * Adds an option to the reactive registry once its DOM exists.
     */
    registerItem(item: UiComboboxRegisteredItem): void {
        this.itemRegistry.register(item);
    }

    /**
     * Removes a destroyed item from navigation and restores focus if it held it. Wait for rendering
     * to finish and skip restoration while the panel closes.
     *
     * @param id ID of the departing option.
     * @param restoreFocus Whether the item held native focus before DOM removal.
     */
    unregisterItem(id: string, restoreFocus = false): void {
        const removed = this.itemRegistry.get(id)?.element;
        this.itemRegistry.unregister(id);
        if (restoreFocus && removed) {
            this.recoverRemovedItemFocus(removed);
        }
    }

    /**
     * Returns focus to an available input after removing a focused option from an open combobox.
     * Recheck ownership to avoid stealing external focus and abort on teardown or disablement.
     * Measure at most two targets, only after removing the focused item.
     *
     * @param removed DOM element that held focus before the list changed.
     */
    private recoverRemovedItemFocus(removed: HTMLElement): void {
        const panel = this.panel();
        if (!panel || !this.isOpen()) {
            return;
        }

        queueMicrotask(() => {
            if (
                this.destroyRef.destroyed || !this.hostElement.isConnected ||
                this.panel() !== panel || !panel.isConnected || !this.isOpen() || this.isDisabled()
            ) {
                return;
            }

            const documentRef = removed.ownerDocument;
            const active = documentRef.activeElement;
            const focusFellToDocument = active === documentRef.body || active === documentRef.documentElement;
            if (!focusFellToDocument && !removed.contains(active)) {
                return;
            }

            const target = [this.inputElement, this.triggerElement()].find((candidate) =>
                candidate !== null && isUiFocusAvailable(candidate));
            if (!target) {
                return;
            }

            this.restoringFocus = true;
            try {
                target.focus({ preventScroll: true });
            } finally {
                this.restoringFocus = false;
            }
        });
    }

    /**
     * Returns mounted registrations available for DOM operations. Use `getVirtualItems` for the
     * full filtered dataset.
     */
    getVisibleItems(): readonly UiComboboxRegisteredItem[] {
        if (this.virtualScroll()) {
            return this.itemRegistry.items().filter((item) => this.isItemVisible(item.id));
        }
        return this.projectedVisible();
    }

    /**
     * Supplies filtered data before clipping it to the visible window.
     */
    getVirtualItems(): readonly UiVirtualListEntry[] {
        return this.virtualItems();
    }

    /**
     * Reports whether results exist independently of button registration timing.
     */
    hasVisibleItems(): boolean {
        return this.visibleItems().length > 0;
    }

    /**
     * Returns the logical highlight even if its option has yet to mount.
     */
    getHighlightedItemId(): string | null {
        return this.keyboardNavigation.target();
    }

    /**
     * Exposes only mounted IDs to the input. Manual scrolling preserves the logical selection but
     * removes references to rows outside the window.
     */
    getActiveDescendantId(): string | null {
        const id = this.highlightedId();
        return id && this.itemRegistry.get(id) ? id : null;
    }

    /**
     * Confirms the logical selection from the keyboard even when Angular will render the newly
     * highlighted row on its next pass.
     */
    selectHighlightedItem(): void {
        const id = this.highlightedId();
        if (!id) return;
        const index = this.virtualScroll() ? this.virtualIndices().position(id) : undefined;
        const item = index === undefined ? this.itemRegistry.get(id) : this.navigableItems()[index];
        if (item && !item.disabled()) this.selectValue(item.value());
    }

    /**
     * Keeps virtual focus on the stable list. Projected options can still move native focus to
     * individual buttons.
     */
    focusHighlightedItem(): void {
        const id = this.highlightedId();
        if (!id) return;
        if (this.virtualScroll()) {
            this.listElement()?.focus({ preventScroll: true });
        } else {
            this.itemRegistry.get(id)?.focus();
        }
    }

    /**
     * Checks option visibility by index without filtering the array again.
     */
    isItemVisible(id: string): boolean {
        return this.visibleIds().has(id);
    }

    /**
     * Hides the group label when no options match the query.
     */
    hasVisibleItemsInGroup(id: string): boolean {
        return this.visibleGroups().has(id);
    }

    /**
     * Tracks keyboard highlighting separately from the committed form value.
     */
    isItemHighlighted(id: string): boolean {
        return this.highlightedId() === id;
    }

    /**
     * Highlights an enabled option through the visible key index. Pointer movement checks only the
     * requested item regardless of list length.
     *
     * @param id Option ID, or `null` to clear the highlight.
     */
    setHighlightedItem(id: string | null): void {
        if (id === null) {
            this.highlightedId.set(null);
            return;
        }
        if (this.virtualScroll()) {
            if (this.virtualIndices().has(id)) this.highlightedId.set(id);
            return;
        }
        const item = this.itemRegistry.get(id);
        if (item && this.visibleIds().has(id) && !item.disabled()) {
            this.highlightedId.set(id);
        }
    }

    /**
     * Selects the first keyboard stop, skipping disabled options.
     */
    highlightFirstItem(): void {
        this.keyboardNavigation.move(this.getNavigableItems()[0]?.id ?? null);
    }

    /**
     * Picks the last enabled option when the up arrow opens the list.
     */
    highlightLastItem(): void {
        this.keyboardNavigation.move(this.getNavigableItems().at(-1)?.id ?? null);
    }

    /**
     * Move through the filtered list and reveal the current row again at a blocked edge.
     * Editable inputs keep DOM focus while trigger-based layouts can focus an option.
     *
     * @param step Forward (1) or backward (-1) navigation.
     * @param options Set focus to false when the input owns the active descendant.
     */
    moveHighlighted(step: 1 | -1, options: { focus?: boolean } = {}): void {
        const items = this.getNavigableItems();
        if (!items.length) {
            this.keyboardNavigation.move(null);
            return;
        }
        const currentId = this.highlightedId();
        const current =
            this.virtualScroll() && currentId !== null
                ? (this.virtualIndices().position(currentId) ?? -1)
                : items.findIndex((item) => item.id === currentId);
        const next = adjacentOptionIndex(current, items.length, step, this.loopFocus()) ?? current;
        const item = items[next];
        if (item) {
            this.keyboardNavigation.move(item.id);
            if (options.focus !== false) {
                this.focusHighlightedItem();
            }
        }
    }

    /**
     * Refreshes keyboard order after data or DOM changes. An `@for` with a stable `track` key can
     * move nodes without registering them again. A fallback comparison for external registrations
     * preserves order within detached subtrees and keeps unrelated trees stable. Filtering and
     * highlighting still use the reactive cache.
     *
     * @returns Enabled options in source or current document order.
     */
    private getNavigableItems(): readonly UiLogicalComboboxItem[] {
        if (this.virtualScroll()) return this.navigableItems();
        return this.navigationOrder.read(this.projectedNavigable(), this.listElement());
    }

    /**
     * Applies the pending initial focus request once after panel placement.
     */
    consumePendingOpenFocusMode(): UiComboboxOpenFocusMode {
        const mode = this.pendingFocus;
        this.pendingFocus = 'input';
        return mode;
    }

    /**
     * Supports native `required` validation by directing focus to the visible field. The hidden
     * validation input stays out of form data and the tab order.
     */
    protected onNativeInvalid(event: Event): void {
        event.preventDefault();
        this.touched.set(true);
        this.onTouched();
        this.focusTrigger();
    }

    /**
     * Marks the control touched after focus leaves both field and portal. Moving to a list item
     * keeps the interaction active.
     */
    onFocusOut(event: FocusEvent): void {
        if (this.isOpen() && this.panelTarget.dialogId()) return;
        if (
            isDomNode(event.relatedTarget) &&
            (this.hostElement.contains(event.relatedTarget) || this.panel()?.contains(event.relatedTarget))
        ) {
            return;
        }
        this.touched.set(true);
        this.onTouched();
    }
}

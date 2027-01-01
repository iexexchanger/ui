import { isUiReplay, preventUiDefault } from '../../utils/activation';
import { uiLabel } from '../../utils/locale';
import { UI_ADAPTIVE_CONTROLS, UiPanelTarget } from '../../core/overlay/adaptive';
import type { UiListDensity } from '../../utils/list-density';
import { UiNativeResetScheduler } from '../../utils/native-reset';
import { UiNativeDisabledState } from '../../utils/native-disabled';
import { UiNativeFormName } from '../../utils/native-form-name';
import { adjacentOptionIndex } from '../../utils/virtual-list';
import { adjacentSelectTabTarget } from './select-tab';
import { SelectCollection, type UiSelectRegisteredItem } from './select-collection';
import { UI_FORM_CONTROL_BRIDGE } from '../form/form.tokens';
import type { UiFormControlBridge, UiFormControlState } from '../form/form.tokens';
import { UiFormFieldComponent } from '../form/form-field.component';
import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    effect,
    afterRenderEffect,
    DestroyRef,
    ElementRef,
    inject,
    output,
    forwardRef,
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

import {
    cn,
    isDomNode,
    isUiTypeaheadKey,
    snapshotItemsInDomOrder,
    UI_TYPEAHEAD_FACTORY,
    UiIdGenerator,
    UiItemRegistry,
} from '../../utils';
import { UiSelectChangeEvent } from './select.types';
import type {
    UiSelectValue,
    UiSelectOption,
    UiSelectVirtualController,
    UiSelectVirtualOption,
} from './select.types';

/**
 * Options for closing the select.
 */
interface UiSelectCloseOptions {
    /**
     * Whether to return focus to the trigger.
     */
    readonly focusTrigger?: boolean;
}

/**
 * Checks whether an event targets a text entry field.
 *
 * @param target Event target.
 * @returns True for an input, textarea, or editable element.
 */
function isTextInputTarget(target: EventTarget | null): boolean {
    if (!isDomNode(target) || !('tagName' in target)) {
        return false;
    }

    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        return true;
    }

    return 'isContentEditable' in target && target.isContentEditable === true;
}

/**
 * Manages single and multiple selection, search, and keyboard navigation in a CDK overlay. Supports
 * Angular Forms via ControlValueAccessor and Signal Forms via FormValueControl. Virtual mode
 * validates selections against all current results, including unmounted rows. Native submission
 * reuses hidden fields by their position in the selection.
 */
@Component({
    selector: 'ui-select',
    template: `
        <ng-content />
        <!--
            Users cannot edit the proxy. Mirror the selection in defaultValue so a native reset
            preserves required validation when the CVA model stays unchanged.
        -->
        @if (required() || formControlState()?.required) {
            <input
                type="text"
                class="sr-only pointer-events-none"
                tabindex="-1"
                aria-hidden="true"
                required
                [attr.form]="formId()"
                [readOnly]="readonly()"
                [disabled]="isSelectDisabled()"
                [attr.value]="hasValue() ? 'selected' : ''"
                [value]="hasValue() ? 'selected' : ''"
                (invalid)="onNativeInvalid($event)"
            />
        }
        @if (nativeName()) {
            <!--
                Field order determines FormData order. Each field is independent of option state, so
                its value can change without replacing the node.
            -->
            @for (entry of selectedValues(); track $index) {
                <input
                    type="hidden"
                    [name]="nativeName()"
                    [attr.form]="formId()"
                    [value]="entry"
                    [disabled]="isSelectDisabled()"
                />
            }
        }
    `,
    providers: [
        UiPanelTarget,
        { provide: UI_FORM_CONTROL_BRIDGE, useExisting: forwardRef(() => UiSelectComponent) },
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UiSelectComponent),
            multi: true,
        },
    ],
    host: {
        'data-slot': 'select',
        '[class]': 'hostClasses()',
        '[attr.data-open]': 'isOpen() ? "true" : "false"',
        '[attr.data-disabled]': 'isSelectDisabled() ? "true" : null',
        '[attr.data-multiple]': 'multiple() ? "true" : null',
        '[attr.data-searchable]': 'isSearchable() ? "true" : null',
        '[attr.aria-invalid]': 'isInvalid() ? "true" : null',
        '[attr.aria-required]': 'required() ? "true" : null',
        '[attr.aria-readonly]': 'readonly() ? "true" : null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSelectComponent
    implements
        UiFormControlBridge,
        OnChanges,
        OnInit,
        ControlValueAccessor,
        FormValueControl<UiSelectValue>
{
    protected readonly panelTarget = inject(UiPanelTarget);

    /**
     * The actual button reads form metadata even when the trigger is created conditionally.
     */
    private readonly formState = signal<UiFormControlState | null>(null);
    readonly formControlState = this.formState.asReadonly();

    /**
     * Uses the interaction-aware error state from the form adapter. Standalone selects honor their
     * explicit invalid input.
     */
    readonly isInvalid = computed<boolean>(() => this.formState()?.invalid ?? this.invalid());

    /**
     * Applies adapter state. Pass null to return control to the component inputs.
     */
    public setUiFormControlState(state: UiFormControlState | null): void {
        this.formState.set(state);
    }

    /**
     * Static classes supplied by the consumer.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Native field name. An explicit empty string excludes the value from FormData.
     */
    readonly name = input<string, unknown>('', {
        transform: (value: unknown): string => {
            return typeof value === 'string' ? value : '';
        },
    });

    /**
     * Signal Forms disallows an explicit name on a formField node but retains a declared string
     * input. Read the public FieldState name after directive creation to preserve the string name
     * API, including an explicit "".
     */
    private readonly nativeFormName = new UiNativeFormName(this.name);
    protected readonly nativeName = this.nativeFormName.value;

    /**
     * Default value.
     */
    readonly defaultValue = input<UiSelectValue>(null);

    /**
     * Labels are available before the list first renders, including during SSR. Without items,
     * labels come from the registered options' text.
     */
    readonly itemLabels = input<readonly UiSelectOption[]>([], { alias: 'items' });

    /**
     * Virtualizes the full items array without projected Item components. Selection, search, and
     * keyboard navigation use the complete data set regardless of which rows are mounted.
     */
    readonly virtualScroll = input(false, { transform: booleanAttribute });

    /**
     * Associates hidden values with a native form by ID, even outside its DOM subtree. Use null to
     * inherit the surrounding form or an empty string to opt out of form ownership.
     */
    readonly formId = input<string | null>(null, { alias: 'form' });

    /**
     * Placeholder for `ui-select-value`.
     */
    readonly placeholder = input<string>($localize`:@@uiSelect.placeholder:Выберите`);
    protected readonly localizedPlaceholder = uiLabel(this.placeholder, 'uiSelect.placeholder', 'Select');

    /**
     * Enables multiple selection.
     */
    /**
     * Controls row height, outer padding, and spacing between options. Use compact for the original
     * density or comfortable for touch targets.
     */
    readonly density = input<UiListDensity>('default');
    private readonly profile = inject(UI_ADAPTIVE_CONTROLS, { optional: true });
    private readonly explicitSearch = signal(false);
    private readonly explicitDensity = signal(false);
    /**
     * Increase default touch rows and virtual pitch together. A consumer-specified density
     * always wins, including an explicit default.
     */
    readonly panelDensity = computed<UiListDensity>(() =>
        this.panelTarget.dialogId() && !this.explicitDensity() ? 'comfortable' : this.density(),
    );

    readonly multiple = input(false, { transform: booleanAttribute });
    /**
     * Defers multiple selection until Apply. Cancel, Escape and outside dismissal discard the
     * draft. Single selection and the default live mode keep their existing commit timing.
     */
    readonly staged = input(false, { transform: booleanAttribute });

    /**
     * Disabled state supplied by the consumer.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Whether the current rating is invalid.
     */
    readonly invalid = input(false, { transform: booleanAttribute });

    /**
     * Whether a rating is required.
     */
    readonly required = input(false, { transform: booleanAttribute });

    /**
     * Whether the rating is read-only.
     */
    readonly readonly = input(false, { transform: booleanAttribute });

    /**
     * Shows a search field inside the dropdown.
     */
    readonly searchable = input(false, { transform: booleanAttribute });

    /**
     * Search field placeholder.
     */
    readonly searchPlaceholder = input<string>($localize`:@@uiSelect.searchPlaceholder:Поиск`);
    protected readonly localizedSearchPlaceholder = uiLabel(this.searchPlaceholder, 'uiSelect.searchPlaceholder', 'Search');

    /**
     * Message shown when no options match the search.
     */
    readonly emptySearchText = input<string>(
        $localize`:@@uiSelect.emptySearchText:Ничего не найдено`,
    );
    protected readonly localizedEmptySearchText = uiLabel(this.emptySearchText, 'uiSelect.emptySearchText', 'No results');

    /**
     * Current select value.
     */
    readonly value = model<UiSelectValue>(null);

    /**
     * Touched state for Signal Forms.
     */
    readonly touched = model(false);

    /**
     * Whether the menu is open.
     */
    readonly open = model(false);

    /**
     * The initial open state applies only when open is unbound. Programmatic updates do not notify
     * user selection handlers.
     */
    readonly defaultOpen = input(false, { transform: booleanAttribute });
    private hasOpenBinding = false;

    /**
     * Allows keyboard navigation to wrap from the last option to the first and vice versa.
     */
    readonly loopFocus = input(true, { transform: booleanAttribute });

    /**
     * A modal list blocks interaction behind a transparent backdrop. With false, the page stays
     * interactive and an outside click closes only the list.
     */
    readonly modal = input(true, { transform: booleanAttribute });

    /**
     * Lets consumers separate pointer hover from the keyboard focus highlight.
     */
    readonly highlightItemOnHover = input(true, { transform: booleanAttribute });

    /**
     * Lets consumers cancel a selection before the model or form changes.
     */
    readonly valueChangeDetails = output<UiSelectChangeEvent>();
    private readonly destroyRef = inject(DestroyRef);
    private readonly formField = inject(UiFormFieldComponent, { optional: true });
    private readonly nativeReset = new UiNativeResetScheduler();
    private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private openingPointer: string = 'keyboard';
    /**
     * Keep the last pointer position in CSS pixels outside template state. WebKit may emit
     * pointermove after a scroll with no actual movement. This must not override recent keyboard
     * navigation.
     */
    private pointerPosition: { readonly x: number; readonly y: number } | null = null;
    private lastPointerEvent: PointerEvent | null = null;
    private pointerMoved = false;
    private keyboardNavigation = false;
    /**
     * Each select gets its own typeahead sequence. The built-in search runs without loading the
     * SDK. Use a DI provider to replace the adapter. The 500 ms interval preserves the familiar
     * cycling behavior, and reset clears the timer on close.
     */
    private readonly typeahead = inject(UI_TYPEAHEAD_FACTORY)(500);
    private typeaheadEndedWithSpace = false;

    /**
     * Registered items.
     */
    private readonly itemRegistry = new UiItemRegistry<UiSelectRegisteredItem>(
        (first, second) => first.order - second.order,
    );

    /**
     * Track the mounted viewport and focus request separately from the full logical list. Replacing
     * a portal updates the trigger's ARIA association even if its externally controlled open state
     * stays the same.
     */
    private readonly virtualController = signal<UiSelectVirtualController | null>(null);
    private pendingVirtualNavigation: { readonly id: string; readonly focus: boolean } | null =
        null;

    /**
     * Current search query.
     */
    private readonly searchQuery = signal<string>('');

    /**
     * Whether the ControlValueAccessor has received a value.
     */
    private hasWrittenValue = false;

    /**
     * Whether the component has applied defaultValue.
     */
    private defaultValueApplied = false;

    /**
     * Disabled state supplied by the forms API.
     */
    private readonly cvaDisabled = signal(false);

    /**
     * Angular Forms callback for value changes.
     */
    private onChange: ((value: UiSelectValue) => void) | null = null;

    /**
     * Angular Forms callback for marking the field as touched.
     */
    private onTouched: (() => void) | null = null;

    /**
     * Trigger button to refocus when the panel closes.
     */
    private readonly triggerElement = signal<HTMLElement | null>(null);
    private triggerId: (() => string | null) | null = null;
    private restoringTriggerFocus = false;
    private readonly nativeDisabled = new UiNativeDisabledState(
        () => this.triggerElement(),
        () => this.closeMenu({ focusTrigger: false }),
    );

    /**
     * Fallback ID for the panel content.
     */
    private readonly contentId = inject(UiIdGenerator).getId('ui-select-content-');

    /**
     * The default width fills the parent. A container can override it with a token, and `cn` gives
     * explicit `w-*` classes precedence.
     */
    protected readonly hostClasses = computed<string>(() => {
        return cn('relative block w-[var(--ui-select-width,100%)]', this.className());
    });

    /**
     * Normalizes the value for display and native form submission. In single-selection mode, both
     * an empty string and null mean no selection. This preserves the placeholder and required error
     * after a form reset.
     */
    protected readonly selectedValues = computed<string[]>(() => {
        const current = this.value();

        if (this.multiple()) {
            return Array.isArray(current) ? current : [];
        }

        return typeof current === 'string' && current.length > 0 ? [current] : [];
    });

    /**
     * Virtual and projected options share a search index. The component retains ownership of the
     * portal, focus, and form state.
     */
    private readonly collection = new SelectCollection({
        virtualScroll: this.virtualScroll,
        items: this.itemRegistry.items,
        itemLabels: this.itemLabels,
        searchQuery: this.searchQuery,
        contentId: this.contentId,
        requestVirtualNavigation: (id, focus) => this.requestVirtualNavigation(id, focus),
    });

    private readonly draft = linkedSignal(() =>
        this.multiple() && this.staged() && this.isOpen() ? this.selectedValues() : null,
    );
    readonly pendingSelection = this.draft.asReadonly();
    private readonly selectedValueSet = computed<ReadonlySet<string>>(
        () => new Set(this.draft() ?? this.selectedValues()),
    );

    /**
     * After opening, searching, or updating options, highlight the selected enabled option or the
     * first enabled option in DOM order. Keyboard navigation can override this choice. Lazy
     * evaluation batches registrations to avoid scanning the list on each insertion. Reading DOM
     * order adds no reactive dependencies.
     */
    private readonly highlightedItemId = linkedSignal<
        readonly UiSelectRegisteredItem[] | null,
        string | null
    >({
        source: () => (this.open() ? this.collection.enabledItems() : null),
        computation: (items, previous) => {
            if (items === null) {
                return null;
            }

            // Changing the selection alone must preserve manual navigation, including after another
            // item is selected in multiple-selection mode.
            const selected = untracked(this.selectedValueSet);
            const orderedItems = untracked(() => this.getNavigableItems(items));
            if (
                this.virtualScroll() &&
                previous?.source !== null &&
                previous?.value &&
                orderedItems.some((item) => item.id === previous.value)
            ) {
                return previous.value;
            }
            return (
                orderedItems.find((item) => selected.has(item.value))?.id ??
                orderedItems[0]?.id ??
                null
            );
        },
    });

    /**
     * Angular reports input bindings before ngOnInit. Distinguish a bound value from a missing
     * binding without widening the public model type to include undefined. The hasWrittenValue flag
     * separately protects values supplied by the CVA.
     */
    public ngOnChanges(changes: SimpleChanges): void {
        if (changes['searchable']) this.explicitSearch.set(true);
        if (changes['density']) this.explicitDensity.set(true);
        this.nativeFormName.onChanges(changes);
        if ('open' in changes) {
            this.hasOpenBinding = true;
        }
        if ('value' in changes) {
            this.defaultValueApplied = true;
        }
    }

    /**
     * Resolves the Signal Forms name after directive creation to avoid a DI cycle with the CVA.
     * Applies the initial value once after input binding without an effect.
     */
    public ngOnInit(): void {
        this.nativeFormName.initialize();
        if (!this.hasOpenBinding) {
            this.open.set(this.defaultOpen());
        }
        if (this.defaultValueApplied || this.hasWrittenValue) {
            return;
        }

        this.value.set(this.initialValue());
        this.defaultValueApplied = true;
    }

    /**
     * Resolves the initial value for first display and native reset. Each reset receives a fresh
     * copy of the multiple-selection array.
     */
    private initialValue(): UiSelectValue {
        const value = this.defaultValue();
        if (this.multiple()) {
            return Array.isArray(value) ? [...value] : [];
        }
        return typeof value === 'string' ? value : null;
    }

    /**
     * Closes a disabled field and handles resets from its current native form. Delegation keeps the
     * listener working across DOM moves. The shared helper waits for late cancellation and the
     * browser's default action, tracks the task for zoneless stability, and releases it on teardown
     * or reconnection.
     *
     * Closing the panel, even through a bound open state, clears pointer coordinates and the last
     * event so keyboard navigation starts without stale hover state.
     */
    public constructor() {
        this.destroyRef.onDestroy(this.typeahead.reset);
        afterRenderEffect((cleanup) => {
            const release = this.nativeReset.bind(
                () => this.getNativeForm(),
                () => {
                    if (this.hasWrittenValue) {
                        return;
                    }
                    this.value.set(this.initialValue());
                    this.touched.set(false);
                    this.closeMenu();
                },
                this.hostElement.getRootNode(),
            );
            cleanup(release);
        });

        effect(() => {
            if (!this.isSelectDisabled() && !this.readonly()) {
                return;
            }

            this.closeMenu({ focusTrigger: false });
        });

        effect(() => {
            if (!this.isOpen()) {
                this.lastPointerEvent = null;
                this.pointerPosition = null;
            }
        });
    }

    /**
     * Resolves the native form owner, honoring an external form attribute. Check again during reset
     * so the previous owner cannot change a reassigned control before Angular renders.
     *
     * An explicit empty form attribute opts out of the ancestor form. As with native `input.form`,
     * look up IDs within the current DOM tree so shadow roots and detached trees cannot match a
     * form in the document.
     *
     * @returns The owning form, or null if no valid owner exists.
     */
    private getNativeForm(): HTMLFormElement | null {
        const formId = this.formId();
        if (formId === null) return this.hostElement.closest('form');
        if (formId === '') return null;

        // An HTMLElement's root always supports ParentNode. It is a Document, a DocumentFragment
        // (including a ShadowRoot), or a detached Element.
        const root = this.hostElement.getRootNode() as Document | DocumentFragment | Element;
        let element: Element | null;
        if ('getElementById' in root) {
            element = root.getElementById(formId);
        } else if (root.id === formId) {
            element = root;
        } else {
            element =
                Array.from(root.querySelectorAll('[id]')).find(
                    (candidate) => candidate.id === formId,
                ) ?? null;
        }
        return element?.tagName === 'FORM' ? (element as HTMLFormElement) : null;
    }

    /**
     * Returns the popup content ID.
     */
    public getContentId(): string {
        return this.contentId;
    }

    /**
     * Returns the open list's ID for the trigger. Virtual data survives panel removal, so use the
     * mounted viewport registration to determine whether the list exists.
     *
     * @returns The controlled list's ID, or null before it mounts.
     */
    public getAriaControls(): string | null {
        if (!this.isOpen() || (this.virtualScroll() && !this.virtualController())) {
            return null;
        }
        return this.getContentId();
    }

    /**
     * Returns the element that opens the panel.
     */
    public getTriggerElement(): HTMLElement | null {
        return this.triggerElement();
    }

    /** ARIA reads the native button's ID signal, including updates from Form Item. */
    public getTriggerId(): string | null {
        return this.triggerElement() ? (this.triggerId?.() ?? null) : null;
    }

    /**
     * Registers the element that opens the panel.
     *
     * @param element Panel trigger.
     */
    public registerTrigger(element: HTMLElement, getId?: () => string | null): void {
        this.triggerId = getId ?? (() => element.id || null);
        // Replacing a conditional trigger must reconnect the live portal to the new DOM element.
        this.triggerElement.set(element);
    }

    /**
     * Unregisters the element that opens the panel.
     *
     * @param element Panel trigger.
     */
    public unregisterTrigger(element: HTMLElement): void {
        if (this.triggerElement() === element) {
            this.triggerElement.set(null);
            this.triggerId = null;
        }
    }

    /**
     * Focuses the control on behalf of Signal Forms.
     *
     * @param options Native focus options.
     */
    public focus(options?: FocusOptions): void {
        this.triggerElement()?.focus(options);
    }

    /**
     * Checks whether the select is open.
     */
    public isOpen(): boolean {
        return this.open();
    }

    /**
     * Combines disabled state from inputs, CVA, and Signal Forms with the native fieldset state.
     * Read the DOM synchronously in case the open portal's observer has not run yet.
     */
    public isSelectDisabled(): boolean {
        return (
            this.disabled() ||
            this.cvaDisabled() ||
            (this.formControlState()?.disabled ?? false) ||
            this.nativeDisabled.isDisabled()
        );
    }

    /**
     * Whether search is enabled.
     */
    public isSearchable(): boolean {
        if (this.explicitSearch() || !this.profile) return this.searchable();
        const threshold = this.profile.options.searchThreshold ?? 100;
        return threshold > 0 && this.optionCount() >= threshold &&
            (!!this.panelTarget.dialogId() || !!this.searchQuery());
    }

    /**
     * Counts the logical options before local filtering so search never collapses its own panel.
     */
    readonly optionCount = computed(() => this.virtualScroll()
        ? this.itemLabels().length : this.itemRegistry.items().length);

    /**
     * Reads the open panel type without coupling virtual rendering to the Drawer package.
     */
    readonly modalList = computed(() => !!this.panelTarget.dialogId());

    /**
     * Returns the placeholder for the selected value.
     */
    public getPlaceholder(): string {
        return this.localizedPlaceholder();
    }

    /**
     * Returns the search field placeholder.
     */
    public getSearchPlaceholder(): string {
        return this.localizedSearchPlaceholder();
    }

    /**
     * Returns the message shown when no options match.
     */
    public getEmptySearchText(): string {
        return this.localizedEmptySearchText();
    }

    /**
     * Returns the current search query.
     */
    public getSearchQuery(): string {
        return this.searchQuery();
    }

    /**
     * Updates the search query.
     *
     * @param value New search text.
     */
    public setSearchQuery(value: string): void {
        this.searchQuery.set(value);
    }

    /**
     * Checks a label against the shared index of filtered options.
     * @param label Display text of an option or an unregistered string.
     */
    public itemMatchesSearch(label: string): boolean {
        return this.collection.itemMatchesSearch(label);
    }

    /**
     * Whether any options remain visible after filtering.
     */
    public hasVisibleItems(): boolean {
        return this.collection.visibleItems().length > 0;
    }

    /**
     * Returns the highlighted option's ID.
     */
    public getHighlightedItemId(): string | null {
        return this.highlightedItemId();
    }

    /**
     * Provides an ARIA reference only when the option exists in the open list. Manual scrolling can
     * unmount the highlighted option without changing its logical position.
     */
    public getActiveDescendantId(): string | null {
        const id = this.highlightedItemId();
        if (!this.isOpen() || id === null) {
            return null;
        }
        return !this.virtualScroll() || this.collection.mountedById().has(id) ? id : null;
    }

    /**
     * Returns all search results, including disabled rows and their ARIA positions. The view mounts
     * only the portion it needs from this immutable collection.
     */
    public getVirtualOptions(): readonly UiSelectVirtualOption[] {
        return this.collection.filteredVirtualOptions();
    }

    /**
     * Connects the browser viewport, updates the trigger association, and replays any pending
     * navigation that is still valid.
     * @param controller Manages scrolling and stable DOM focus for the list.
     * @returns A cleanup function that leaves any newer viewport intact.
     */
    public registerVirtualController(controller: UiSelectVirtualController): () => void {
        this.virtualController.set(controller);
        const pending = this.pendingVirtualNavigation;
        this.pendingVirtualNavigation = null;
        const id = pending?.id ?? this.highlightedItemId();
        if (this.isOpen() && id !== null) {
            controller.scrollToItem(id, pending?.focus ?? false);
        }
        /**
         * Clear the trigger association only when the current list is destroyed. A retiring portal
         * must not hide a newly opened list.
         */
        return () => {
            if (this.virtualController() === controller) {
                this.virtualController.set(null);
            }
        };
    }

    /**
     * Forwards requests only to the current open session so a closed portal cannot take focus.
     * Retains the request until the controller mounts without subscribing the calling effect to
     * reconnections.
     * @param id Logical option to mount.
     * @param focus Whether to focus the viewport itself.
     */
    private requestVirtualNavigation(id: string, focus: boolean): void {
        if (!this.isOpen()) {
            return;
        }
        const controller = untracked(this.virtualController);
        if (controller) {
            controller.scrollToItem(id, focus);
            return;
        }
        this.pendingVirtualNavigation = {
            id,
            focus:
                focus ||
                (this.pendingVirtualNavigation?.id === id && this.pendingVirtualNavigation.focus),
        };
    }

    /**
     * Opens the menu.
     */
    public openMenu(): void {
        if (this.isSelectDisabled() || this.readonly()) {
            return;
        }

        if (!this.isOpen()) {
            this.searchQuery.set('');
        }
        this.open.set(true);
    }

    /**
     * Closes the menu.
     *
     * @param options Settings for closing the menu.
     */
    public closeMenu(options: UiSelectCloseOptions = {}): void {
        const wasOpen = this.open();
        if (wasOpen && options.focusTrigger) {
            this.restoringTriggerFocus = true;
        }

        this.open.set(false);
        this.pendingVirtualNavigation = null;
        this.lastPointerEvent = null;
        this.pointerPosition = null;
        this.typeahead.reset();
        this.typeaheadEndedWithSpace = false;
        this.highlightedItemId.set(null);

        if (wasOpen && options.focusTrigger) {
            this.panelTarget.restore(() => {
                try {
                    if (!this.destroyRef.destroyed && !this.isOpen()) {
                        this.focusTrigger();
                    }
                } finally {
                    this.restoringTriggerFocus = false;
                }
            });
        }
    }

    /**
     * Toggles the menu.
     */
    public toggleMenu(): void {
        if (this.isOpen()) {
            this.closeMenu({ focusTrigger: false });
            return;
        }

        this.openMenu();
    }

    /**
     * Returns the labels for the selected values.
     */
    public getSelectedLabels(): string[] {
        const labels = this.collection.labelsByValue();
        return this.selectedValues().map((value) => labels.get(value) ?? value);
    }

    /**
     * Checks whether a value is selected.
     *
     * @param value Option value.
     */
    public isSelected(value: string): boolean {
        return this.selectedValueSet().has(value);
    }

    /**
     * Selects or toggles an enabled option. Virtual mode ignores requests from a stale window after
     * the data or filter changes. Programmatic writes through Forms are independent of option
     * visibility.
     *
     * @param value Requested option value.
     * @param event Original user event, if available.
     */
    public selectValue(value: string, event: Event | null = null): void {
        if (this.isSelectDisabled() || this.readonly()) {
            return;
        }

        if (!this.collection.canSelectValue(value)) {
            return;
        }
        if (this.multiple()) {
            const current = this.draft() ?? this.selectedValues();
            const exists = current.includes(value);

            const next = exists ? current.filter((entry) => entry !== value) : [...current, value];

            if (this.draft()) this.draft.set(next);
            else this.commitValue(next, event);
            return;
        }

        if (!this.commitValue(value, event)) {
            return;
        }
        this.closeMenu({ focusTrigger: true });
    }

    /**
     * Sends one cancelable change for an edited selection. A rejected request leaves the panel
     * open. External writes replace the linked draft before it can be submitted.
     */
    public applySelection(event: Event): void {
        const draft = this.draft();
        if (!draft || this.isSelectDisabled() || this.readonly()) return;
        const saved = this.selectedValues();
        const keys = new Set(saved);
        const unchanged = draft.length === saved.length && draft.every((item) => keys.has(item));
        if (unchanged || this.commitValue(draft, event)) this.closeMenu({ focusTrigger: true });
    }

    /**
     * Registers an option.
     *
     * @param item Option to register.
     */
    public registerItem(item: UiSelectRegisteredItem): void {
        this.itemRegistry.register(item);
    }

    /**
     * Removes an option from the registry.
     *
     * @param id Option ID.
     */
    public unregisterItem(id: string): void {
        this.itemRegistry.unregister(id);
    }

    /**
     * Highlights an option.
     *
     * @param id Option ID.
     */
    public setHighlightedItem(id: string | null): void {
        // Repeated pointermove events over the same option need no further list lookup.
        if (this.highlightedItemId() === id) {
            return;
        }

        if (id === null) {
            this.highlightedItemId.set(null);
            return;
        }

        if (!this.collection.enabledById().has(id)) {
            return;
        }

        this.highlightedItemId.set(id);
    }

    /**
     * Tracks mouse movement across the entire panel, including disabled options, headings, and
     * separators. Keep the original measurement when the same event bubbles from an item to the
     * panel. Touch events leave the mouse position unchanged.
     *
     * @param event Pointer event with viewport coordinates in CSS pixels.
     */
    public trackPointerPosition(event: PointerEvent): void {
        if (event.pointerType === 'touch' || this.lastPointerEvent === event) {
            return;
        }
        const previous = this.pointerPosition;
        this.lastPointerEvent = event;
        this.pointerPosition = { x: event.clientX, y: event.clientY };
        const positionChanged =
            previous !== null && (previous.x !== event.clientX || previous.y !== event.clientY);
        this.pointerMoved = positionChanged || event.movementX !== 0 || event.movementY !== 0;
    }

    /**
     * Transfers the highlight to the mouse only after real movement. A stationary pointermove after
     * scrolling preserves keyboard selection. Until the first keypress, hover retains normal
     * browser behavior.
     *
     * @param id ID of the enabled option under the pointer.
     * @param event Pointermove event with viewport coordinates in CSS pixels.
     * @returns True if the highlight changed and DOM focus needs to move.
     */
    public highlightItemFromPointer(id: string, event: PointerEvent): boolean {
        this.trackPointerPosition(event);
        if (event.pointerType === 'touch' || (this.keyboardNavigation && !this.pointerMoved)) {
            return false;
        }
        this.keyboardNavigation = false;
        if (this.isItemHighlighted(id)) {
            return false;
        }
        this.setHighlightedItem(id);
        return this.isItemHighlighted(id);
    }

    /**
     * Checks whether keyboard navigation has highlighted an item.
     *
     * @param id Option ID.
     */
    public isItemHighlighted(id: string): boolean {
        return this.highlightedItemId() === id;
    }

    /**
     * Returns the option's tabindex. In searchable mode, DOM focus stays on the combobox input.
     * Options use `aria-activedescendant` and stay out of the tab order.
     *
     * @param id Option ID.
     */
    public getItemTabIndex(id: string): 0 | -1 {
        if (this.isSearchable()) {
            return -1;
        }

        return this.isItemHighlighted(id) ? 0 : -1;
    }

    /**
     * Handles opening and typeahead from the trigger. Ignore system shortcuts and IME commit keys,
     * including keyCode 229 when the browser has already cleared isComposing. Content sets initial
     * focus once the virtual portal is ready so a delayed row cannot steal focus from search.
     * Pressing Tab before the popup is ready cancels opening and preserves native focus on the
     * adjacent field. The server button already generates a click for Enter and Space. Use
     * that click once and handle queued arrows and typeahead independently.
     *
     * @param event Native keyboard event.
     */
    public onTriggerKeydown(event: KeyboardEvent): void {
        if (isUiReplay(event) && (event.key === 'Enter' || event.key === ' ')) return;
        if (
            event.defaultPrevented ||
            event.isComposing ||
            event.keyCode === 229 ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            this.isSelectDisabled() ||
            this.readonly()
        ) {
            return;
        }
        this.keyboardNavigation = true;
        this.openingPointer = 'keyboard';
        const wasOpen = this.isOpen();
        if (this.searchByKey(event, true)) {
            return;
        }

        switch (event.key) {
            case 'Tab':
                if (wasOpen) {
                    this.closeMenu({ focusTrigger: false });
                }

                return;

            case 'ArrowDown':
            case 'Enter':
            case ' ':
                preventUiDefault(event);
                this.openMenu();

                if (!this.virtualScroll() || wasOpen) {
                    queueMicrotask(() => this.focusHighlightedItem());
                }
                return;

            case 'ArrowUp':
                preventUiDefault(event);
                this.openMenu();
                if (!this.hasValue()) {
                    this.highlightLastItem();
                }

                if (!this.virtualScroll() || wasOpen) {
                    queueMicrotask(() => this.focusHighlightedItem());
                }
                return;

            case 'Escape':
                if (this.isOpen()) {
                    preventUiDefault(event);
                    this.closeMenu({ focusTrigger: false });
                }

                return;

            default:
                return;
        }
    }

    /**
     * Handles list navigation while preserving search and native Tab behavior. Check the reactive
     * snapshot for options and read DOM order only once per navigation action. System shortcuts and
     * both browser IME indicators leave the CVA value unchanged.
     *
     * @param event Native keyboard event.
     */
    public onContentKeydown(event: KeyboardEvent): void {
        if (this.isSelectDisabled() || this.readonly()) {
            this.closeMenu({ focusTrigger: false });
            return;
        }
        if (
            !this.isOpen() ||
            event.defaultPrevented ||
            event.isComposing ||
            event.keyCode === 229 ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey
        ) {
            return;
        }
        this.keyboardNavigation = true;

        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            this.closeMenu({ focusTrigger: true });
            return;
        }

        if (event.key === 'Tab') {
            this.handleContentTab(event);
            return;
        }

        if (isTextInputTarget(event.target)) {
            if (event.key === 'Tab') {
                this.handleContentTab(event);
                return;
            }

            if (event.key === 'ArrowDown') {
                event.preventDefault();
                this.moveHighlighted(1);
                return;
            }

            if (event.key === 'ArrowUp') {
                event.preventDefault();
                this.moveHighlighted(-1);
                return;
            }

            if (event.key === 'Enter') {
                event.preventDefault();
                this.selectHighlightedItem(event);
                return;
            }

            return;
        }

        if (this.searchByKey(event, false)) {
            return;
        }

        const enabledItems = this.collection.enabledItems();

        if (enabledItems.length === 0) {
            return;
        }

        switch (event.key) {
            case 'ArrowDown':
                event.preventDefault();
                this.moveHighlighted(1);
                this.focusHighlightedItem();
                return;

            case 'ArrowUp':
                event.preventDefault();
                this.moveHighlighted(-1);
                this.focusHighlightedItem();
                return;

            case 'Home':
                event.preventDefault();
                this.highlightFirstItem();
                this.focusHighlightedItem();
                return;

            case 'End':
                event.preventDefault();
                this.highlightLastItem();
                this.focusHighlightedItem();
                return;

            case 'Enter':
            case ' ':
                event.preventDefault();
                this.selectHighlightedItem(event);
                return;

            case 'Tab':
                this.handleContentTab(event);
                return;

            default:
                return;
        }
    }

    /**
     * Ends interaction with the composite control. The CVA relies on every onTouched call for
     * `updateOn: 'blur'`, even when Angular already marks the field as touched. Internal state must
     * not suppress the next callback after an edit or form reset.
     */
    public markAsTouched(): void {
        this.touched.set(true);
        this.onTouched?.();
    }

    /**
     * Closes the searchable popup when focus leaves the panel without Tab.
     *
     * @param event Focus event from within the panel.
     */
    public onContentFocusOut(event: FocusEvent): void {
        const content = event.currentTarget;
        const nextTarget = event.relatedTarget;

        if (isDomNode(content) && isDomNode(nextTarget) && content.contains(nextTarget)) {
            return;
        }

        // Returning from the portal to its own trigger keeps focus inside the field. Selecting an
        // option alone does not commit `updateOn: 'blur'`.
        if (nextTarget === this.triggerElement() || this.restoringTriggerFocus) {
            return;
        }

        this.markAsTouched();

        if (nextTarget !== this.triggerElement()) {
            this.closeMenu({ focusTrigger: false });
        }
    }

    /**
     * Marks a closed trigger as touched when it loses focus. Moving focus into the overlay on open
     * keeps focus within the composite control.
     */
    public onTriggerFocusOut(): void {
        if (!this.isOpen() && !this.restoringTriggerFocus) {
            this.markAsTouched();
        }
    }

    /**
     * Closes the popup on Tab and preserves the form's logical tab order. Allows native navigation
     * at the browser boundary when no adjacent tab stop exists.
     *
     * @param event Keyboard event from the overlay.
     */
    private handleContentTab(event: KeyboardEvent): void {
        const nextTarget = adjacentSelectTabTarget(
            this.triggerElement(),
            event.shiftKey ? -1 : 1,
            event.currentTarget,
        );

        // Moving focus below fires one focusout for the whole field. A separate callback would
        // duplicate that blur. At the window boundary, native Tab finishes the transition after
        // focus returns to the trigger.

        if (!nextTarget) {
            // Keep the default Tab action. Move focus from the portal back to the trigger's logical
            // position so the browser can continue across the boundary.
            this.closeMenu({ focusTrigger: false });
            this.triggerElement()?.focus({ preventScroll: true });
            return;
        }

        event.preventDefault();
        this.closeMenu({ focusTrigger: false });

        queueMicrotask(() => {
            if (nextTarget.isConnected) {
                nextTarget.focus();
            }
        });
    }

    /**
     * Accepts an external value from Angular Forms.
     *
     * @param value New form value.
     */
    public writeValue(value: unknown): void {
        this.hasWrittenValue = true;

        if (this.multiple()) {
            this.value.set(
                Array.isArray(value)
                    ? value.filter((entry): entry is string => typeof entry === 'string')
                    : [],
            );
            return;
        }

        this.value.set(typeof value === 'string' ? value : null);
    }

    /**
     * Registers the CVA change handler.
     *
     * @param fn Callback for user-initiated value changes.
     */
    public registerOnChange(fn: (value: UiSelectValue) => void): void {
        this.onChange = fn;
    }

    /**
     * Registers the CVA touch handler.
     *
     * @param fn Callback for completed interactions.
     */
    public registerOnTouched(fn: () => void): void {
        this.onTouched = fn;
    }

    /**
     * Applies the disabled state from Angular Forms.
     *
     * @param isDisabled Whether the control should be disabled.
     */
    public setDisabledState(isDisabled: boolean): void {
        this.cvaDisabled.set(isDisabled);
    }

    /**
     * Checks whether an outside pointer event should close the select.
     *
     * @param event Mouse event to inspect.
     */
    public shouldCloseFromOutsidePointer(event: MouseEvent): boolean {
        const target = event.target;

        if (!isDomNode(target)) {
            return true;
        }

        if (this.triggerElement()?.contains(target)) {
            return false;
        }

        return true;
    }

    /**
     * Highlights the first item.
     */
    private highlightFirstItem(): void {
        const first = this.getNavigableItems()[0];
        this.highlightedItemId.set(first?.id ?? null);
    }

    /**
     * Highlights the last item.
     */
    private highlightLastItem(): void {
        const items = this.getNavigableItems();
        const last = items[items.length - 1];

        this.highlightedItemId.set(last?.id ?? null);
    }

    /**
     * Move through enabled options in rendered or virtual order. At a blocked edge, reveal
     * the current option in case manual scrolling has moved it outside the visible window.
     *
     * @param step Direction of travel.
     */
    private moveHighlighted(step: 1 | -1): void {
        const enabledItems = this.getNavigableItems();

        if (enabledItems.length === 0) {
            this.highlightedItemId.set(null);
            return;
        }

        const currentId = this.highlightedItemId();
        const currentIndex =
            this.virtualScroll() && currentId !== null
                ? (this.collection.enabledById().position(currentId) ?? -1)
                : enabledItems.findIndex((item) => item.id === currentId);
        const nextIndex =
            adjacentOptionIndex(currentIndex, enabledItems.length, step, this.loopFocus()) ??
            currentIndex;
        const nextItem = enabledItems[nextIndex];

        this.highlightedItemId.set(nextItem?.id ?? null);
        nextItem?.scrollIntoView();
    }

    /**
     * Focuses the highlighted item.
     */
    public focusHighlightedItem(): void {
        const highlightedId = this.highlightedItemId();
        const target = highlightedId === null ? undefined : this.collection.enabledById().get(highlightedId);
        target?.focus();
    }

    /**
     * Selects the highlighted item.
     */
    private selectHighlightedItem(event: Event | null = null): void {
        const highlightedId = this.highlightedItemId();
        const highlighted =
            highlightedId === null ? undefined : this.collection.enabledById().get(highlightedId);

        if (!highlighted) {
            return;
        }

        this.selectValue(highlighted.value, event);
    }

    /**
     * Returns focus to the trigger.
     */
    private focusTrigger(): void {
        this.triggerElement()?.focus({ preventScroll: true });
    }

    /**
     * Forwards a native required error to the visible button. The hidden element participates in
     * checkValidity without receiving focus or being announced by screen readers.
     */
    protected onNativeInvalid(event: Event): void {
        event.preventDefault();
        this.markAsTouched();
        this.focus({ preventScroll: true });
    }

    /**
     * Checks for a selection independently of whether the list has mounted. This prevents the
     * initial label and placeholder from flickering before the first open.
     */
    public hasValue(): boolean {
        return this.selectedValues().length > 0;
    }

    /**
     * Records how the panel opened. Touch input uses the standard placement below the field.
     */
    public setOpeningPointer(event: PointerEvent): void {
        this.openingPointer = event.pointerType;
        this.lastPointerEvent = null;
        this.pointerPosition = { x: event.clientX, y: event.clientY };
        this.keyboardNavigation = false;
    }

    /**
     * Tells the panel whether a touch opened it without inferring the device type globally.
     */
    public openedWithTouch(): boolean {
        return this.openingPointer === 'touch';
    }

    /**
     * Reads mounted option order in one pass. A stable `@for` track expression can reorder nodes
     * without registering them again, so take a fresh snapshot per action.
     *
     * For custom registrations outside the standard panel, keep DOM comparison and fallback
     * ordering, reading each getElement only once. While the portal is detached, retain the order
     * within each subtree and use stable registration order across disconnected trees.
     *
     * @param items Snapshot of enabled options or the current reactive collection.
     * @returns Enabled options in current document order.
     */
    private getNavigableItems(
        items: readonly UiSelectRegisteredItem[] = this.collection.enabledItems(),
    ): readonly UiSelectRegisteredItem[] {
        if (this.virtualScroll()) {
            return items;
        }
        const entries = items.map((item) => ({ item, element: item.getElement?.() }));
        const list = this.hostElement.ownerDocument.getElementById(this.contentId);
        const ordered = snapshotItemsInDomOrder(entries, list, (entry) => entry.element);
        if (ordered) {
            return ordered.map((entry) => entry.item);
        }

        return entries
            .sort((first, second) => {
                const firstElement = first.element;
                const secondElement = second.element;
                if (firstElement && secondElement) {
                    const relation = firstElement.compareDocumentPosition(secondElement);
                    if (!(relation & 1)) {
                        if (relation & 4) {
                            return -1;
                        }
                        if (relation & 2) {
                            return 1;
                        }
                    }
                }
                return first.item.order - second.item.order;
            })
            .map((entry) => entry.item);
    }

    /**
     * Commits an accepted request without duplicating onChange calls. Programmatic CVA writes
     * bypass this user interaction handler.
     */
    private commitValue(value: UiSelectValue, event: Event | null): boolean {
        if (this.value() === value) {
            return true;
        }
        const details = new UiSelectChangeEvent(value, event);
        this.valueChangeDetails.emit(details);
        if (details.isCanceled) {
            return false;
        }
        this.value.set(value);
        this.onChange?.(value);
        // Keep the error visible until the request is accepted. CVA writeValue also leaves it
        // intact.
        this.formField?.dismissErrorAfterUserChange();
        return true;
    }

    /**
     * Matches label prefixes through a replaceable typeahead adapter that handles diacritics.
     * Repeated letters first try the full prefix, such as `ll` in Llama, then cycle through
     * single-letter matches. Spaces extend the label and repeated spaces collapse like whitespace
     * in rendered labels.
     *
     * A closed single-select updates in place like a native select. A new virtual portal chooses
     * between search and list focus, so typeahead only updates the logical highlight. A closed
     * trigger searches all options even while the previous popup retains a query for its exit
     * animation.
     *
     * A queued character can still match a label after hydration. Only a live key can
     * suppress the native action.
     *
     * @param event Printable key after checking IME and disabled state.
     * @param fromTrigger Whether the search originated on the external trigger.
     * @returns True if the key extended the typeahead sequence.
     */
    private searchByKey(event: KeyboardEvent, fromTrigger: boolean): boolean {
        if (!isUiTypeaheadKey(event)) {
            return false;
        }
        const isSpace = event.key === ' ';
        if (isSpace && !this.typeahead.active()) {
            return false;
        }
        if (isSpace && this.typeaheadEndedWithSpace) {
            preventUiDefault(event);
            return true;
        }
        this.typeaheadEndedWithSpace = isSpace;
        const availableItems =
            fromTrigger && !this.isOpen()
                ? this.collection.logicalItems().filter((item) => !item.isDisabled())
                : this.collection.enabledItems();
        const items = this.getNavigableItems(availableItems);
        const current = items.findIndex((item) =>
            fromTrigger ? this.isSelected(item.value) : this.isItemHighlighted(item.id),
        );
        const index = this.typeahead(
            event.key,
            items.map((item) => this.collection.getNormalizedItemLabel(item.label)),
            current,
        );
        const item = items[index];
        if (item) {
            if (fromTrigger && !this.multiple()) {
                this.commitValue(item.value, event);
            } else {
                const wasOpen = this.isOpen();
                this.openMenu();
                this.setHighlightedItem(item.id);
                if (!this.virtualScroll() || !fromTrigger || wasOpen) {
                    this.focusHighlightedItem();
                }
            }
        }
        preventUiDefault(event);
        return true;
    }
}

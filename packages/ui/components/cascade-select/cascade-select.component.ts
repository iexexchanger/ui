import { isUiReplay, preventUiDefault } from '../../utils/activation';
import { injectUiText, uiLabel } from '../../utils/locale';
import { UI_ADAPTIVE_CONTROLS, bindUiHostBack } from '../../core/overlay/adaptive';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    Injector,
    afterNextRender,
    booleanAttribute,
    computed,
    effect,
    inject,
    input,
    model,
    output,
    signal,
    viewChild,
} from '@angular/core';
import type { AfterRenderRef, TemplateRef } from '@angular/core';

import { cn, isDomNode } from '../../utils';
import { UiIdGenerator } from '../../utils/id-generator';
import { getUiTabStops } from '../../utils/focus';
import { UiAnchoredOverlay } from '../../core/overlay/anchored-overlay';
import { UiInputDirective } from '../input/input.directive';
import { inputSizeVariants } from '../input/input.variants';
import type { UiInputSize } from '../input/input.types';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { UiViewportService } from '../../core/viewport';
import { UiDrawerComponent, UiDrawerContentComponent } from '../drawer';

import { UiIconComponent } from '../../utils/icon.component';
import { Check, ChevronDown, ChevronLeft, ChevronRight, Search, X } from '@lucide/icons';

import type {
    UiCascadeSelectChild,
    UiCascadeSelectItem,
    UiCascadeSelectSelection,
    UiCascadeSelectValue,
} from './cascade-select.types';

import { CascadeSelectSearch, findSelection } from './cascade-select-search';

/**
 * Two-level cascade selector.
 *
 * The first screen lists parents. The second lists the selected parent's children. The final value
 * is `child.value`.
 *
 * Optional mobile mode presents both levels and search in a drawer sized to its content, up to
 * 65dvh or the space above the keyboard. Wide screens use an anchored panel. Trigger padding and
 * chevron size inherit the shared Input and Select tokens. The clear button has its own space so
 * the text and chevron stay in place.
 */
@Component({
    selector: 'ui-cascade-select',
    imports: [
        UiIconComponent,
        UiInputDirective,
        NgTemplateOutlet,
        UiDrawerComponent,
        UiDrawerContentComponent,
    ],
    templateUrl: './cascade-select.component.html',
    styleUrl: './cascade-select.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCascadeSelectComponent {
    private readonly translateUi = injectUiText();
    protected readonly uiClearAriaText = computed(() => this.translateUi('uiCascadeSelect.clearAria', $localize`:@@uiCascadeSelect.clearAria:Очистить`, 'Clear'));
    protected readonly uiCloseAriaText = computed(() => this.translateUi('uiCascadeSelect.closeAria', $localize`:@@uiCascadeSelect.closeAria:Закрыть`, 'Close'));
    protected readonly uiClearSearchAriaText = computed(() => this.translateUi('uiCascadeSelect.clearSearchAria', $localize`:@@uiCascadeSelect.clearSearchAria:Очистить поиск`, 'Clear search'));
    protected readonly uiParentLevelAriaText = computed(() => this.translateUi('uiCascadeSelect.parentLevelAria', $localize`:@@uiCascadeSelect.parentLevelAria:Первый уровень`, 'First level'));
    protected readonly uiChildLevelAriaText = computed(() => this.translateUi('uiCascadeSelect.childLevelAria', $localize`:@@uiCascadeSelect.childLevelAria:Второй уровень`, 'Second level'));
    protected readonly uiSelectedParentBadgeText = computed(() => this.translateUi('uiCascadeSelect.selectedParentBadge', $localize`:@@uiCascadeSelect.selectedParentBadge:выбрано`, 'selected'));
    /**
     * Search field density shared with Input and Input Group. Defaults to 40 px and scales the
     * icon and clear button together.
     */
    readonly searchSize = input<UiInputSize>('default');

    /**
     * Sets tokens on the panel itself so they survive the move into a portal.
     */
    protected readonly searchFieldClass = computed<string>(() => {
        return cn('relative mt-2.5', inputSizeVariants(this.searchSize()));
    });

    /**
     * Options for both levels of the selector.
     */
    readonly items = input<ReadonlyArray<UiCascadeSelectItem>>([]);

    /**
     * Selected value from the second-level child's `value` property.
     */
    readonly value = model<UiCascadeSelectValue | null>(null);

    /**
     * Emits the complete selection.
     */
    readonly selected = output<UiCascadeSelectSelection | null>();

    /**
     * Placeholder for the trigger button.
     */
    readonly placeholder = input($localize`:@@uiCascadeSelect.placeholder:Выберите значение`);
    protected readonly localizedPlaceholder = uiLabel(this.placeholder, 'uiCascadeSelect.placeholder', 'Choose a value');

    /**
     * Heading for the first level.
     */
    readonly title = input($localize`:@@uiCascadeSelect.title:Выберите раздел`);
    protected readonly localizedTitle = uiLabel(this.title, 'uiCascadeSelect.title', 'Choose a section');

    /**
     * Placeholder for the search field.
     */
    readonly searchPlaceholder = input($localize`:@@uiCascadeSelect.searchPlaceholder:Поиск`);
    protected readonly localizedSearchPlaceholder = uiLabel(this.searchPlaceholder, 'uiCascadeSelect.searchPlaceholder', 'Search');

    /**
     * Empty-state text for the first level.
     */
    readonly emptyText = input($localize`:@@uiCascadeSelect.empty:Ничего не найдено`);
    protected readonly localizedEmptyText = uiLabel(this.emptyText, 'uiCascadeSelect.empty', 'No results');

    /**
     * Empty-state text for the second level.
     */
    readonly emptyChildrenText = input($localize`:@@uiCascadeSelect.emptyChildren:Нет вариантов`);
    protected readonly localizedEmptyChildrenText = uiLabel(this.emptyChildrenText, 'uiCascadeSelect.emptyChildren', 'No options');

    /**
     * Back button label.
     */
    readonly backLabel = input($localize`:@@uiCascadeSelect.back:Назад`);
    protected readonly localizedBackLabel = uiLabel(this.backLabel, 'uiCascadeSelect.back', 'Back');

    /**
     * Disables the selector.
     */
    readonly disabled = input(false);

    /**
     * Shows the search field.
     */
    readonly searchable = input(true);

    /**
     * Shows a button for clearing the selection.
     */
    readonly clearable = input(true);

    /**
     * Closes the panel after the user selects a child.
     */
    readonly closeOnSelect = input(true);

    private readonly profile = inject(UI_ADAPTIVE_CONTROLS, { optional: true });

    /**
     * Uses a drawer below 1024 px when the adaptive profile enables it. Standalone installs
     * keep the overlay by default. An explicit binding takes priority.
     */
    readonly mobileDrawer = input(this.profile?.options.cascadeDrawer ?? !!this.profile, { transform: booleanAttribute });

    /**
     * The application injector owns the fallback panel ID counter so separate SSR requests in the
     * same process produce stable IDs.
     */
    protected readonly panelId = inject(UiIdGenerator).getId('ui-cascade-select-panel-');

    /**
     * Unique ID for the panel heading.
     */
    protected readonly titleId = `${this.panelId}-title`;

    /**
     * Whether the panel is open.
     */
    protected readonly isOpen = signal(false);

    /**
     * Current search query.
     */
    protected readonly search = signal('');

    /**
     * Active parent. A `null` value shows the first level. Selecting a parent shows its children
     * on the second level.
     */
    protected readonly activeParentValue = signal<UiCascadeSelectValue | null>(null);

    private readonly document = inject(DOCUMENT);
    private readonly hostRef = inject(ElementRef<HTMLElement>);
    private readonly destroyRef = inject(DestroyRef);
    private readonly injector = inject(Injector);
    protected readonly layer = new UiAnchoredOverlay();
    private readonly ready = signal(false);
    private readonly viewport = inject(UiViewportService);

    /**
     * Switches to the mobile layout after the initial SSR-compatible render.
     */
    protected readonly useMobileDrawer = computed<boolean>(() => (
        this.ready() && this.mobileDrawer() && !this.viewport.isLgUp()
    ));

    /**
     * Returns focus to the trigger after the modal panel finishes closing. Reads the current
     * element on demand so a destroyed view leaves no stale reference.
     */
    protected readonly drawerFinalFocus = (): HTMLElement | null => this.trigger()?.nativeElement ?? null;
    private readonly panelTemplate = viewChild.required<TemplateRef<unknown>>('panelTemplate');

    /** References belong to the current Angular view, even while the previous view animates out. */
    private readonly trigger = viewChild<ElementRef<HTMLButtonElement>>('trigger');
    private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
    private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
    private readonly parentList = viewChild<ElementRef<HTMLElement>>('parentList');
    private readonly childList = viewChild<ElementRef<HTMLElement>>('childList');
    private pendingFocus: AfterRenderRef | null = null;
    private openingFocusTarget: 'first' | 'last' | 'search' | 'selected' | null = null;
    private previousMobileDrawer = false;

    /** Keep one tab stop in the list and move it between options with the arrow keys. */
    protected readonly focusedOptionValue = signal<UiCascadeSelectValue | null>(null);

    /**
     * Full details of the current selection.
     */
    protected readonly selectedOption = computed<UiCascadeSelectSelection | null>(() => {
        return findSelection(this.items(), this.value());
    });

    /**
     * Whether to show a separate clear button.
     */
    protected readonly showClearButton = computed(() => {
        return this.clearable() && this.selectedOption() !== null && !this.disabled();
    });

    /**
     * Parent whose children appear on the second screen.
     */
    protected readonly activeParent = computed<UiCascadeSelectItem | null>(() => {
        const activeValue = this.activeParentValue();

        if (activeValue === null) {
            return null;
        }

        return this.items().find((item) => item.value === activeValue) ?? null;
    });

    /**
     * Whether the second level is active.
     */
    protected readonly isChildLevel = computed(() => this.activeParent() !== null);

    /**
     * Builds the index lazily on the first nonempty query. Changing the query or level reuses the
     * normalized strings.
     */
    private readonly searchIndex = computed(() => new CascadeSelectSearch(this.items()));
    private readonly normalizedSearch = computed(() => this.search().trim().toLowerCase());

    /**
     * Shows first-level groups that match the query themselves or contain matching children.
     */
    protected readonly visibleParents = computed<readonly UiCascadeSelectItem[]>(() => {
        const query = this.normalizedSearch();
        return query ? this.searchIndex().parents(query) : this.items();
    });

    /**
     * Returns the original second-level objects that match the search query.
     */
    protected readonly visibleChildren = computed<readonly UiCascadeSelectChild[]>(() => {
        const parent = this.activeParent();
        if (!parent) {
            return [];
        }
        const query = this.normalizedSearch();
        return query ? this.searchIndex().children(parent, query) : parent.children;
    });

    /** Keeps an available tab stop after filtering or changing levels. */
    protected readonly tabbableOptionValue = computed<UiCascadeSelectValue | null>(() => {
        const options = this.isChildLevel() ? this.visibleChildren() : this.visibleParents();
        const enabled = options.filter((option) => !option.disabled);
        const selected = this.isChildLevel() ? this.value() : this.selectedOption()?.parent.value;
        return (
            enabled.find((option) => option.value === this.focusedOptionValue())?.value ??
            enabled.find((option) => option.value === selected)?.value ??
            enabled[0]?.value ??
            null
        );
    });

    /**
     * Text displayed on the trigger.
     */
    protected readonly selectedLabel = computed(() => {
        const selected = this.selectedOption();

        if (!selected) {
            return this.localizedPlaceholder();
        }

        return `${selected.parent.label} — ${selected.child.label}`;
    });

    /**
     * Heading for the current level.
     */
    protected readonly currentTitle = computed(() => {
        return this.activeParent()?.label ?? this.localizedTitle();
    });

    /**
     * Accessible name of the trigger button.
     */
    protected readonly triggerAriaLabel = computed(() => {
        return this.translateUi('uiCascadeSelect.triggerAria', $localize`:@@uiCascadeSelect.triggerAria:Открыть выбор. Сейчас: ${this.selectedLabel()}`, 'Open selection. Current: {label}', undefined, { label: this.selectedLabel() });
    });

    protected readonly checkIcon = Check;
    protected readonly chevronDownIcon = ChevronDown;
    protected readonly chevronLeftIcon = ChevronLeft;
    protected readonly chevronRightIcon = ChevronRight;
    protected readonly searchIcon = Search;
    protected readonly closeIcon = X;

    /**
     * Coordinates the open panel and pending focus requests with the disabled state and DOM
     * lifecycle.
     *
     * @remarks
     * The shared overlay mounts after the browser renders and keeps the panel in place through its
     * exit animation. `DestroyRef` cancels pending focus requests and releases portal resources.
     */
    constructor() {
        bindUiHostBack(
            () => {
                const panel = this.panel()?.nativeElement;
                return this.useMobileDrawer() ? panel?.closest<HTMLElement>('[role="dialog"]') : panel;
            },
            (event) => {
                if (!this.isOpen() || this.disabled()) return false;
                if (this.isChildLevel()) this.backToParents(event);
                else this.close(event);
                return true;
            },
        );
        // Handlers also check `disabled` because the input changes before the effect runs.
        effect(() => {
            if (this.disabled()) {
                this.close(undefined, false);
            }
        });
        effect(() => {
            if (this.ready()) {
                this.synchronizeOverlay();
            }
        });
        this.destroyRef.onDestroy(() => this.pendingFocus?.destroy());
        afterNextRender(() => {
            this.ready.set(true);
        });
    }

    /**
     * Toggles the panel.
     */
    protected toggle(event: MouseEvent): void {
        event.stopPropagation();

        if (this.disabled()) {
            return;
        }

        if (this.isOpen()) {
            this.close();
            return;
        }

        this.open();
    }

    /**
     * Opens the panel at the selected child's parent if a selection already exists. On mobile,
     * focus the panel itself so opening it does not bring up the on-screen keyboard.
     *
     * @param focus Target to focus once the panel enters the DOM.
     */
    protected open(focus: 'first' | 'last' | 'search' | 'selected' = 'search'): void {
        if (this.disabled()) {
            return;
        }

        const opening = !this.isOpen() || (!this.useMobileDrawer() && this.layer.getPanel() === null);
        if (!this.isOpen()) {
            this.search.set('');
            this.activeParentValue.set(this.selectedOption()?.parent.value ?? null);
            this.focusedOptionValue.set(null);
        }
        if (opening && !this.useMobileDrawer()) {
            this.openingFocusTarget = focus;
        }
        this.isOpen.set(true);
        if (!opening) {
            this.focusPanelAfterRender(focus);
        }
    }

    /**
     * Returns focus to the trigger on explicit dismissal. Outside clicks keep their own focus. On
     * mobile, wait for the drawer to release its modal focus trap.
     *
     * @param event Dismissal event whose propagation should stop.
     * @param restoreFocus Whether to return focus to the trigger.
     */
    protected close(event?: Event, restoreFocus = true): void {
        event?.stopPropagation();
        this.pendingFocus?.destroy();
        this.pendingFocus = null;
        this.openingFocusTarget = null;
        this.isOpen.set(false);
        if (restoreFocus && !this.disabled() && !this.useMobileDrawer()) {
            this.trigger()?.nativeElement.focus({ preventScroll: true });
        }
    }

    /**
     * Stops events inside the panel from bubbling.
     */
    protected stopEvent(event: Event): void {
        event.stopPropagation();
    }

    /**
     * Keeps the selection model in sync when a backdrop click, Escape, or a swipe dismisses the
     * drawer. The drawer restores focus after the rest of the page becomes interactive.
     */
    protected handleDrawerOpenChange(open: boolean | null): void {
        if (!open) {
            this.close(undefined, false);
        }
    }

    /**
     * Opens the panel from the keyboard unless the caller cancels the event. Ignore IME
     * composition and its final keystroke (`keyCode` 229) to keep focus in the current field.
     *
     * During replay, Enter and Space already have a native click. Leave activation to that
     * click so a second toggle cannot immediately close the panel.
     *
     * @param event Native keyboard event on the trigger button.
     */
    protected handleTriggerKeydown(event: KeyboardEvent): void {
        if (isUiReplay(event) && (event.key === 'Enter' || event.key === ' ')) return;
        if (this.disabled() || event.defaultPrevented || event.isComposing || event.keyCode === 229) {
            return;
        }
        if (event.key === 'Escape' && this.isOpen()) {
            preventUiDefault(event);
            this.close(event);
            return;
        }
        if (!['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
            return;
        }

        preventUiDefault(event);
        event.stopPropagation();
        if (event.key === 'ArrowUp') {
            this.open('last');
        } else if (event.key === 'ArrowDown') {
            this.open('first');
        } else {
            this.open('selected');
        }
    }

    /**
     * Updates the search query.
     */
    protected updateSearch(event: Event): void {
        if (this.disabled()) {
            return;
        }
        const target = event.target;

        if (!(target instanceof HTMLInputElement)) {
            return;
        }

        this.search.set(target.value);
    }

    /**
     * Clears the search query.
     */
    protected clearSearch(event: Event): void {
        event.stopPropagation();
        if (this.disabled()) {
            return;
        }
        this.search.set('');
        this.focusPanelAfterRender('search');
    }

    /**
     * Opens the selected parent's children.
     */
    protected chooseParent(item: UiCascadeSelectItem, event: Event): void {
        event.stopPropagation();

        if (this.disabled() || !this.isOpen() || item.disabled) {
            return;
        }

        this.search.set('');
        this.focusedOptionValue.set(null);
        this.activeParentValue.set(item.value);
        this.focusPanelAfterRender('selected');
    }

    /**
     * Returns to the first level.
     */
    protected backToParents(event: Event): void {
        event.stopPropagation();
        if (this.disabled() || !this.isOpen()) {
            return;
        }
        const parentValue = this.activeParentValue();

        this.search.set('');
        this.focusedOptionValue.set(parentValue);
        this.activeParentValue.set(null);
        this.focusPanelAfterRender('selected');
    }

    /**
     * Checks whether the group contains the selected city.
     */
    protected isSelectedParent(item: UiCascadeSelectItem): boolean {
        return this.selectedOption()?.parent.value === item.value;
    }

    /**
     * Checks whether the child is selected.
     */
    protected isSelectedChild(child: UiCascadeSelectChild): boolean {
        return this.value() === child.value;
    }

    /**
     * Selects a child on the second level.
     */
    protected selectChild(
        parent: UiCascadeSelectItem,
        child: UiCascadeSelectChild,
        event: Event,
    ): void {
        event.stopPropagation();

        if (this.disabled() || !this.isOpen() || parent.disabled || child.disabled) {
            return;
        }

        this.value.set(child.value);
        this.selected.emit({
            parent,
            child,
        });

        if (this.closeOnSelect()) {
            this.close();
        }
    }

    /**
     * Clears the selected value.
     */
    protected clearSelection(event: Event): void {
        event.stopPropagation();
        if (this.disabled()) {
            return;
        }

        this.value.set(null);
        this.activeParentValue.set(null);
        this.focusedOptionValue.set(null);
        this.selected.emit(null);
        if (this.isOpen()) {
            this.focusPanelAfterRender('search');
        } else {
            this.trigger()?.nativeElement.focus({ preventScroll: true });
        }
    }

    /**
     * Handles keys inside the panel. Editing text must not navigate back to the country list. Home
     * and End keep their native caret behavior in the search field.
     *
     * @param event Key press in the current level or search field.
     * @remarks
     * Enter in the search field never submits the parent form. Option buttons retain native Enter
     * and Space activation. The mobile drawer traps Tab, while the anchored overlay returns focus
     * to the document at its boundaries. Legacy `keyCode` 229 protects the final IME keystroke
     * even after the browser clears `isComposing`.
     */
    protected handlePanelKeydown(event: KeyboardEvent): void {
        if (
            this.disabled() || !this.isOpen() || event.defaultPrevented ||
            event.isComposing || event.keyCode === 229
        ) {
            return;
        }

        if (event.key === 'Escape') {
            event.preventDefault();
            this.close(event);
            return;
        }
        if (event.key === 'Tab') {
            if (!this.useMobileDrawer()) {
                this.returnTabToDocument(event);
            }
            return;
        }

        const editable =
            event.target instanceof Element &&
            event.target.closest(
                'input, textarea, select, [contenteditable]:not([contenteditable="false"])',
            ) !== null;
        if (
            !editable &&
            this.isChildLevel() &&
            (event.key === 'ArrowLeft' || (event.key === 'Backspace' && !this.search()))
        ) {
            event.preventDefault();
            this.backToParents(event);
            return;
        }

        if (event.key === 'Enter' || event.key === ' ') {
            if (event.key === 'Enter' && event.target === this.searchInput()?.nativeElement) {
                event.preventDefault();
            }
            event.stopPropagation();
            return;
        }

        if (
            !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) ||
            (editable && (event.key === 'Home' || event.key === 'End'))
        ) {
            return;
        }
        if (editable && event.target !== this.searchInput()?.nativeElement) {
            return;
        }

        const options = this.currentOptionButtons();
        if (options.length === 0) {
            return;
        }
        const current = options.findIndex((option) => option === this.document.activeElement);
        let index: number;

        if (event.key === 'Home') {
            index = 0;
        } else if (event.key === 'End') {
            index = options.length - 1;
        } else if (event.key === 'ArrowDown') {
            index = (current + 1) % options.length;
        } else {
            index = current <= 0 ? options.length - 1 : current - 1;
        }
        event.preventDefault();
        event.stopPropagation();
        options[index]?.focus({ preventScroll: true });
    }

    /**
     * Skips disabled options and elements from a level that is animating out.
     *
     * @returns Enabled buttons on the current level in DOM order.
     */
    private currentOptionButtons(): HTMLButtonElement[] {
        const list = this.isChildLevel() ? this.childList() : this.parentList();
        return Array.from(
            list?.nativeElement.querySelectorAll<HTMLButtonElement>(
                '[role="option"]:not(:disabled)',
            ) ?? [],
        );
    }

    /**
     * Restores logical tab order at the boundary of a portal mounted under `body`. Shift+Tab on
     * the first field returns to the trigger. Tab on the last field moves to the next focusable
     * control after the trigger. Navigation within the panel stays native.
     *
     * @param event Tab key press in the open panel. Shift reverses the direction.
     */
    private returnTabToDocument(event: KeyboardEvent): void {
        const panel = this.panel()?.nativeElement;
        const trigger = this.trigger()?.nativeElement;
        if (!panel || !trigger) {
            return;
        }
        const panelStops = getUiTabStops(panel);
        const active = panel.ownerDocument.activeElement;
        const atEdge = panelStops.length === 0 || (event.shiftKey
            ? active === panelStops[0] || active === panel
            : active === panelStops.at(-1));
        if (!atEdge) {
            return;
        }
        const documentStops = getUiTabStops(panel.ownerDocument.body).filter((element) => !panel.contains(element));
        const triggerIndex = documentStops.indexOf(trigger);
        let target: HTMLElement | undefined;
        if (event.shiftKey) {
            target = trigger;
        } else if (triggerIndex >= 0) {
            target = documentStops[triggerIndex + 1];
        }
        this.close(undefined, false);
        if (target) {
            event.preventDefault();
            event.stopPropagation();
            target.focus({ preventScroll: true });
        }
    }

    /**
     * Moves focus after the new view mounts, avoiding references to removed nodes.
     *
     * @param target Preferred button, search field, or selected option.
     * @remarks
     * A new request supersedes the previous one. Closing or disabling the panel before
     * `afterNextRender` also cancels the focus change.
     */
    private focusPanelAfterRender(target: 'first' | 'last' | 'search' | 'selected'): void {
        this.pendingFocus?.destroy();
        this.pendingFocus = afterNextRender(
            () => {
                this.pendingFocus = null;
                if (!this.isOpen() || this.disabled()) {
                    return;
                }

                const options = this.currentOptionButtons();
                let option: HTMLButtonElement | undefined;

                if (target === 'last') {
                    option = options.at(-1);
                } else if (target === 'first') {
                    option = options[0];
                } else {
                    option = options.find((element) => element.tabIndex === 0) ?? options[0];
                }
                const destination =
                    target === 'search' ? (this.searchInput()?.nativeElement ?? option) : option;
                (
                    destination ??
                    this.searchInput()?.nativeElement ??
                    this.panel()?.nativeElement
                )?.focus({ preventScroll: true });
            },
            { injector: this.injector },
        );
    }

    /**
     * Places the panel outside clipping ancestors while preserving the trigger's context and
     * width.
     *
     * The top layer handles outside interactions and Escape. The trigger handles its own toggle. A
     * delayed detach must not steal focus from another field. When the layout changes, remove the
     * old portal immediately so pending focus cannot reach the new drawer or a detached node.
     */
    private synchronizeOverlay(): void {
        const mobileDrawer = this.useMobileDrawer();
        if (mobileDrawer !== this.previousMobileDrawer) {
            this.previousMobileDrawer = mobileDrawer;
            this.pendingFocus?.destroy();
            this.pendingFocus = null;
            this.openingFocusTarget = !mobileDrawer && this.isOpen() ? 'selected' : null;
            this.layer.dispose();
        }

        this.layer.synchronize({
            open: this.isOpen() && !mobileDrawer,
            acceptsKeydown: this.isOpen,
            anchor: this.trigger()?.nativeElement ?? null,
            template: this.panelTemplate(),
            side: 'bottom',
            align: 'start',
            sideOffset: 6,
            alignOffset: 0,
            collisionPadding: 8,
            exitDuration: 100,
            onOpen: (): void => {
                // Register the layer before focusin so the parent Popover recognizes
                // focus inside the child panel as an internal move.
                const target = this.openingFocusTarget;
                this.openingFocusTarget = null;
                if (target) {
                    this.focusPanelAfterRender(target);
                }
            },
            onOutside: (event: MouseEvent): void => {
                if (isDomNode(event.target) && this.hostRef.nativeElement.contains(event.target)) {
                    return;
                }
                this.close(undefined, false);
            },
            onKeydown: (event: KeyboardEvent): void => {
                if (event.key === 'Escape' && !event.isComposing && !event.defaultPrevented) {
                    event.preventDefault();
                    this.close(event);
                }
            },
            onDetach: (): void => {
                if (!this.useMobileDrawer()) {
                    this.close(undefined, false);
                }
            },
        });
    }
}

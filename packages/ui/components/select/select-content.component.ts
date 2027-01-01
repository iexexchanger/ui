import { injectUiText, uiLabel } from '../../utils/locale';
import { UiPanelTarget } from '../../core/overlay/adaptive';
import type { UiPanelPresentation } from '../../core/overlay/adaptive';
import { listDensityClasses } from '../../utils/list-density';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    afterNextRender,
    afterRenderEffect,
    booleanAttribute,
    computed,
    contentChild,
    effect,
    forwardRef,
    inject,
    input,
    signal,
    viewChild,
} from '@angular/core';
import { UiControlGlyphComponent } from '../../utils/control-glyph.component';
import {
    getConnectedOverlayCssZoom,
    getConnectedOverlayViewport,
} from '../../core/overlay/connected-viewport';
import { cn } from '../../utils';
import { revealListItem } from '../../utils/scroll-list-item';
import { UiInputDirective } from '../input/input.directive';
import { inputSizeVariants } from '../input/input.variants';
import type { UiInputSize } from '../input/input.types';
import { UI_SELECT_SEARCH_ICON } from './select.icons';
import { UiSelectComponent } from './select.component';
import type { UiSelectAlign, UiSelectSide } from './select.types';
import {
    UI_SELECT_SCROLL_CONTROLLER,
    measureSelectHeight,
    measureSelectScrollButtons,
} from './select-scroll';
import type { UiSelectScrollController } from './select-scroll';
import { UiSelectScrollUpButtonComponent } from './select-scroll-up-button.component';
import { UiSelectScrollDownButtonComponent } from './select-scroll-down-button.component';
import { UiSelectVirtualViewportComponent } from './select-virtual-viewport.component';
import { UiSelectPanelDirective } from './select-panel.directive';

/**
 * Renders a viewport-constrained portal with the trigger's theme and text direction. A shared
 * controller manages geometry, exit, and overlay resources. The first open loads the renderer and
 * viewport together. Closed controls still register their projected options for typeahead and labels.
 *
 * In short panels, a full option takes priority over the arrows. If neither side of the anchor
 * fits a virtual row, the panel uses the visible viewport height. The list stays mounted
 * through the exit transition so a quick reopen can reuse the same elements. Modal lists track
 * the available height independently of the connected overlay's placement callbacks.
 * Narrow searchable drawers use compact list padding so the prompt has room beside its icon.
 */
@Component({
    selector: 'ui-select-content',
    imports: [
        UiControlGlyphComponent,
        UiSelectPanelDirective,
        UiInputDirective,
        UiSelectScrollUpButtonComponent,
        UiSelectScrollDownButtonComponent,
        UiSelectVirtualViewportComponent,
    ],
    providers: [
        {
            provide: UI_SELECT_SCROLL_CONTROLLER,
            useExisting: forwardRef(() => UiSelectContentComponent),
        },
    ],
    template: `
        @defer (when ready() && select.isOpen()) {
            <ng-template uiSelectPanel #contentTemplate="uiSelectPanel">
                <div
                    [class]="panelClass()"
                    [attr.data-modal-panel]="target.dialogId() ? '' : null"
                    data-slot="select-content"
                    [attr.data-density]="select.panelDensity()"
                    data-ui-select-overlay="true"
                    [attr.data-ui-select-scroll-controls]="scrollControlsAvailable() ? null : 'hidden'"
                    [attr.data-state]="select.isOpen() ? 'open' : 'closed'"
                    [attr.data-open]="select.isOpen() ? '' : null"
                    [attr.data-closed]="select.isOpen() ? null : ''"
                    [attr.data-side]="aligned() ? 'none' : contentTemplate.layer.placedSide()"
                    [attr.data-align-trigger]="aligned()"
                    [attr.dir]="contentTemplate.layer.direction()"
                    tabindex="-1"
                    (keydown)="onKeydown($event)"
                    (pointermove)="select.trackPointerPosition($event)"
                    (focusout)="!target.dialogId() && select.onContentFocusOut($event)"
                >
                    @if (select.isSearchable()) {
                        <div class="shrink-0 p-[var(--ui-list-padding)]">
                            <div [class]="searchClass()">
                                <span
                                    aria-hidden="true"
                                    class="pointer-events-none absolute top-1/2 start-[var(--ui-input-padding-x)] z-10 flex size-4 -translate-y-1/2 items-center justify-center text-muted-foreground"
                                >
                                    <svg [uiControlGlyph]="searchIcon" class="size-[var(--ui-input-icon-size,0.75rem)]" />
                                </span>
                                <input
                                    uiInput
                                    [uiSize]="searchSize()"
                                    data-ui-select-search-input="true"
                                    type="text"
                                    role="combobox"
                                    autocomplete="off"
                                    spellcheck="false"
                                    class="ps-[calc(var(--ui-input-padding-x)+var(--ui-input-icon-size)+0.5rem)] shadow-none"
                                    aria-autocomplete="list"
                                    aria-haspopup="listbox"
                                    [attr.aria-expanded]="select.isOpen()"
                                    [attr.aria-controls]="select.getContentId()"
                                    [attr.aria-activedescendant]="select.getActiveDescendantId()"
                                    [attr.aria-label]="select.getSearchPlaceholder()"
                                    [value]="select.getSearchQuery()"
                                    [placeholder]="select.getSearchPlaceholder()"
                                    (input)="onSearchInput($event)"
                                />
                            </div>
                        </div>
                    }
                    <div
                        class="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[inherit]"
                    >
                        <ng-content select="ui-select-scroll-up-button" />
                        @if (!customUp()) {
                            <ui-select-scroll-up-button />
                        }
                        @if (select.virtualScroll()) {
                            <ui-select-virtual-viewport (scrolled)="updateScrollState()" />
                            @if (!select.hasVisibleItems()) {
                                <div
                                    role="status"
                                    class="px-3 py-6 text-center text-sm text-muted-foreground"
                                >
                                    {{ select.getEmptySearchText() }}
                                </div>
                            }
                        } @else {
                            <div
                                #list
                                [id]="select.getContentId()"
                                data-slot="select-list"
                                class="ui-select-list flex min-h-0 flex-col gap-[var(--ui-list-gap)] overflow-x-hidden overflow-y-auto overscroll-contain p-[var(--ui-list-padding)]"
                                role="listbox"
                                [attr.aria-labelledby]="labelledBy()"
                                [attr.aria-multiselectable]="select.multiple() ? 'true' : null"
                                (scroll)="updateScrollEdges(list)"
                            >
                                <ng-content />
                                @if (!select.hasVisibleItems()) {
                                    <div
                                        role="status"
                                        class="px-3 py-6 text-center text-sm text-muted-foreground"
                                    >
                                        {{ select.getEmptySearchText() }}
                                    </div>
                                }
                            </div>
                        }
                        <ng-content select="ui-select-scroll-down-button" />
                        @if (!customDown()) {
                            <ui-select-scroll-down-button />
                        }
                    </div>
                    @if (select.pendingSelection(); as draft) {
                        <div class="flex shrink-0 flex-wrap items-center gap-2 border-t p-2" data-slot="select-actions">
                            <output class="me-auto">{{ draft.length }}</output>
                            <button type="button" data-ui-hit-area
                                (click)="select.closeMenu({ focusTrigger: true })">{{ localizedCancelLabel() }}</button>
                            <button type="button" data-ui-hit-area
                                (click)="select.applySelection($event)">{{ localizedApplyLabel() }}</button>
                        </div>
                    }
                </div>
            </ng-template>
        } @loading {
            @if (select.isOpen()) {
                <span class="sr-only" role="status" [id]="select.getContentId()">
                    {{ loadingText() }}
                </span>
            }
        } @error {
            @if (select.isOpen()) {
                <span class="text-sm text-destructive" role="alert" [id]="select.getContentId()">
                    {{ loadErrorText() }}
                </span>
            }
        }
    `,
    styles: [
        `
            .ui-anchored-overlay.ui-select-content[data-modal-panel] {
                inline-size: 100%;
                max-block-size: 100%;
                min-inline-size: 0;
                border-radius: 0;
                box-shadow: none;
                animation: none;
            }
            @container ui-picker (max-width: 10rem) {
                .ui-select-content[data-modal-panel] {
                    --ui-list-padding: 0.25rem;
                }
            }
            @container ui-picker (max-height: 12rem) {
                .ui-select-content[data-modal-panel] {
                    --ui-list-padding: 0.125rem;
                }
            }
            :host {
                display: contents;
            }
            .ui-select-content {
                --ui-select-scroll-height: clamp(
                    1.875rem,
                    var(--ui-option-height, 2.25rem) - 0.125rem,
                    2.25rem
                );
                transform-origin: var(--transform-origin);
            }
            .ui-select-content[data-align-trigger='false'][data-state='open'] {
                animation: ui-select-enter 100ms ease-out;
            }
            .ui-select-content[data-align-trigger='false'][data-state='closed'] {
                animation: ui-select-exit 100ms ease-in forwards;
                pointer-events: none;
            }
            @keyframes ui-select-enter {
                from {
                    opacity: 0;
                    transform: translate(
                            var(--ui-select-enter-x, 0px),
                            var(--ui-select-enter-y, -8px)
                        )
                        scale(0.95);
                }
                to {
                    opacity: 1;
                    transform: translateY(0) scale(1);
                }
            }
            @keyframes ui-select-exit {
                from {
                    opacity: 1;
                    transform: scale(1);
                }
                to {
                    opacity: 0;
                    transform: scale(0.95);
                }
            }
            .ui-select-content[data-side='top'] {
                --ui-select-enter-y: 8px;
            }
            .ui-select-content[data-side='left'] {
                --ui-select-enter-x: 8px;
                --ui-select-enter-y: 0px;
            }
            .ui-select-content[data-side='right'] {
                --ui-select-enter-x: -8px;
                --ui-select-enter-y: 0px;
            }
            .ui-select-content[data-state][data-ui-no-animation] {
                animation: none;
            }
            @media (prefers-reduced-motion: reduce) {
                .ui-select-content[data-state][data-align-trigger] {
                    animation: none;
                }
            }

            .ui-select-content.ui-anchored-overlay {
                display: flex;
                flex-direction: column;
                overflow: hidden;
            }
            .ui-select-content[data-align-trigger='true'] {
                animation: none;
            }
            .ui-select-list {
                scrollbar-width: none;
                scroll-padding-block: var(--ui-select-scroll-padding, var(--ui-select-scroll-height));
            }
            .ui-select-list::-webkit-scrollbar {
                display: none;
            }
            .ui-select-content[data-ui-select-scroll-controls='hidden'] {
                --ui-select-scroll-padding: 0px;
            }
        `,
    ],
    host: { 'data-slot': 'select-content-host' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSelectContentComponent implements UiSelectScrollController {
    protected readonly select = inject(UiSelectComponent);
    protected readonly target = inject(UiPanelTarget);
    /**
     * Overrides the adaptive profile for this panel. Omit to use the nearest family policy.
     */
    readonly presentation = input<UiPanelPresentation>();
    /**
     * Accessible name for a modal presentation. Defaults to the trigger label.
     */
    readonly panelLabel = input<string>();
    /**
     * Text for the explicit commit action in staged multiple selection.
     */
    readonly applyLabel = input('Apply');
    protected readonly localizedApplyLabel = uiLabel(
        this.applyLabel, 'ui.selectContent.applyLabel', 'Apply', 'Применить',
    );
    /**
     * Text for discarding the current staged selection.
     */
    readonly cancelLabel = input('Cancel');
    protected readonly localizedCancelLabel = uiLabel(
        this.cancelLabel, 'ui.selectContent.cancelLabel', 'Cancel', 'Отмена',
    );
    private readonly destroyRef = inject(DestroyRef);
    private readonly template = viewChild<UiSelectPanelDirective>('contentTemplate');
    protected readonly ready = signal(false);
    private readonly text = injectUiText();
    protected readonly loadingText = computed(() =>
        this.text('ui.selectContent.loading', 'Loading options', 'Loading options', 'Загрузка списка'),
    );
    protected readonly loadErrorText = computed(() =>
        this.text(
            'ui.selectContent.loadError',
            'Unable to load options. Refresh the page and try again.',
            'Unable to load options. Refresh the page and try again.',
            'Не удалось загрузить список. Обновите страницу и попробуйте ещё раз.',
        ),
    );
    protected readonly customUp = contentChild(UiSelectScrollUpButtonComponent);
    protected readonly customDown = contentChild(UiSelectScrollDownButtonComponent);
    protected readonly aligned = signal(false);
    protected readonly searchIcon = UI_SELECT_SEARCH_ICON;
    protected readonly scrollControlsAvailable = signal(true);
    private panel: HTMLElement | null = null;
    private scrollFrame: number | null = null;
    private scrollDirection: -1 | 1 | null = null;
    private scrollView: Window | null = null;
    private releasePanel: (() => void) | null = null;

    /**
     * Preferred placement side. CDK chooses a fallback near the viewport edge.
     */
    readonly side = input<UiSelectSide>('bottom');
    readonly align = input<UiSelectAlign>('center');
    readonly sideOffset = input(4);
    readonly alignOffset = input(0);
    readonly collisionPadding = input(8);

    /**
     * Aligns the selected row with the trigger text when space permits. Touch and search use
     * standard positioning to keep the field visible.
     */
    readonly alignItemWithTrigger = input(true, { transform: booleanAttribute });

    /**
     * Optional search input size on the shared field scale. Defaults to 40 px.
     */
    readonly searchSize = input<UiInputSize>('default');

    /**
     * Allows search autofocus on open. When false, focus starts on the selected or first enabled
     * option so the mobile keyboard stays hidden until search is requested. Shift+Tab moves from
     * options to search and Tab returns to options. Outer boundaries preserve form tab order. With
     * `virtualScroll`, the stable listbox holds focus and `aria-activedescendant` identifies the
     * option once mounted.
     */
    readonly searchAutoFocus = input(true, { transform: booleanAttribute });
    readonly className = input<string>('', { alias: 'class' });
    readonly canScrollUp = signal(false);
    readonly canScrollDown = signal(false);
    protected readonly searchClass = computed(() =>
        cn('relative', inputSizeVariants(this.searchSize())),
    );
    protected readonly panelClass = computed(() =>
        cn(
            'ui-select-content ui-anchored-overlay relative isolate z-50 min-h-0 w-(--anchor-width) min-w-36 max-w-(--available-width) max-h-(--available-height) rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none',
            listDensityClasses(this.select.panelDensity()),
            this.className(),
        ),
    );

    /**
     * Starts the portal after the first browser open. While the renderer is loading or unavailable,
     * an outside press or focus change cancels the pending open. Once mounted, the overlay owns
     * dismissal and reads the latest open state, including changes made during loading.
     */
    constructor() {
        afterNextRender(() => this.ready.set(true));
        afterRenderEffect((cleanup) => {
            if (!this.select.isOpen() || this.template()) return;
            const host = this.target.element;
            const owner = host.ownerDocument;
            /**
             * Avoid stealing focus when the user has already moved to a different field.
             */
            const dismiss = (event: Event): void => {
                if (!this.template() && !event.composedPath().includes(host)) {
                    this.select.closeMenu({ focusTrigger: false });
                }
            };
            owner.addEventListener('pointerdown', dismiss, true);
            owner.addEventListener('focusin', dismiss, true);
            cleanup(() => {
                owner.removeEventListener('pointerdown', dismiss, true);
                owner.removeEventListener('focusin', dismiss, true);
            });
        });
        effect(() => {
            const panel = this.template();
            if (!panel) {
                return;
            }
            const anchor = this.select.getTriggerElement();
            const overlap =
                this.alignItemWithTrigger() &&
                !this.select.virtualScroll() &&
                !this.select.openedWithTouch() &&
                !this.select.isSearchable();
            this.select.getSearchQuery();
            panel.layer.synchronize({
                task: 'select',
                presentation: this.presentation(),
                label: this.panelLabel(),
                search: this.select.isSearchable(),
                itemCount: this.select.optionCount(),
                selectedCount: this.select.multiple() && !this.select.staged()
                    ? this.select.getSelectedLabels().length : undefined,
                dismiss: () => this.select.closeMenu({ focusTrigger: true }),
                open: this.select.isOpen(),
                acceptsKeydown: this.select.open,
                anchor,
                template: panel.template,
                side: this.side(),
                align: this.align(),
                sideOffset: this.sideOffset(),
                alignOffset: this.alignOffset(),
                collisionPadding: this.collisionPadding(),
                modal: this.select.modal(),
                lockScroll: !this.select.openedWithTouch(),
                overlapAnchor: (trigger) =>
                    (overlap && this.hasAlignmentSpace(trigger)) ||
                    this.needsViewportHeight(trigger),
                exitDuration: this.aligned() ? 0 : 100,
                onPosition: (trigger, pane) => this.positionSelectedItem(trigger, pane, overlap),
                onOpen: (panel) => this.activatePanel(panel),
                onPanelChange: (panel) => this.setPanel(panel),
                onOutside: (event) => {
                    if (this.select.shouldCloseFromOutsidePointer(event)) {
                        this.select.closeMenu();
                    }
                },
                onKeydown: (event) => this.onKeydown(event),
                onDetach: () => this.select.closeMenu(),
            });
        });
        this.destroyRef.onDestroy(() => this.setPanel(null));
    }

    /**
     * Returns the list label ID associated with the actual trigger.
     */
    protected labelledBy(): string | null {
        return this.select.getTriggerId();
    }

    /**
     * Records input without casting an arbitrary event target to HTMLInputElement.
     */
    protected onSearchInput(event: Event): void {
        const input = event.target;
        if (input instanceof HTMLInputElement) {
            this.select.setSearchQuery(input.value);
        }
    }

    /**
     * Routes keys only to the topmost active overlay, including nested panels. Manual search mode
     * handles internal focus transitions first. Other keys follow standard Select behavior.
     */
    protected onKeydown(event: KeyboardEvent): void {
        if (event.target instanceof Element && event.target.closest('[data-slot="select-actions"]') && event.key !== 'Escape') return;
        if (!this.template()?.layer.owns(event) || this.moveManualSearchFocus(event)) {
            return;
        }
        if (event.key === 'Tab' && (this.target.dialogId() || this.select.pendingSelection())) return;
        this.select.onContentKeydown(event);
    }

    /**
     * Keeps search keyboard-accessible when initial autofocus is off. Options form one tab stop.
     * Shift+Tab goes to search and Tab from search returns to the highlighted enabled option. With
     * no selectable options, normal handling advances to the next form field. Modified shortcuts
     * and IME input retain browser behavior, including tab switching.
     *
     * @param event Tab key event in this overlay.
     * @returns Whether focus moved within the popup without closing it.
     */
    private moveManualSearchFocus(event: KeyboardEvent): boolean {
        const panel = this.panel;
        const target = event.target;
        if (
            (this.searchAutoFocus() && !this.target.dialogId()) ||
            !this.select.isSearchable() ||
            !this.select.isOpen() ||
            event.defaultPrevented ||
            event.isComposing ||
            event.keyCode === 229 ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            event.key !== 'Tab' ||
            !panel ||
            !(target instanceof Element)
        ) {
            return false;
        }

        const search = panel.querySelector<HTMLInputElement>('[data-ui-select-search-input]');
        if (!search) {
            return false;
        }

        if (
            event.shiftKey &&
            (target === panel ||
                target.closest('[role="option"]') ||
                (this.select.virtualScroll() && target.closest('[role="listbox"]')))
        ) {
            event.preventDefault();
            event.stopPropagation();
            search.focus({ preventScroll: true });
            return true;
        }

        if (!event.shiftKey && target === search && this.select.getHighlightedItemId() !== null) {
            this.select.focusHighlightedItem();
            if (this.select.virtualScroll()) {
                event.preventDefault();
                event.stopPropagation();
                return true;
            }
            const activeElement = panel.ownerDocument.activeElement;
            if (activeElement && activeElement !== search && panel.contains(activeElement)) {
                event.preventDefault();
                event.stopPropagation();
                return true;
            }
        }

        return false;
    }

    /**
     * Focuses after positioning without scrolling the document. With autofocus, the search combobox
     * retains DOM focus and uses `aria-activedescendant`. Other modes start on options. A virtual
     * listbox keeps focus even with no enabled rows so Escape and Tab work without focusing the
     * wrapper.
     */
    private activatePanel(panel: HTMLElement): void {
        this.setPanel(panel);
        if (this.select.isSearchable() && this.searchAutoFocus() && !this.target.dialogId()) {
            panel
                .querySelector<HTMLInputElement>('[data-ui-select-search-input]')
                ?.focus({ preventScroll: true });
        } else {
            this.select.focusHighlightedItem();
            if (!panel.contains(panel.ownerDocument.activeElement)) {
                const virtualList = this.select.virtualScroll()
                    ? panel.querySelector<HTMLElement>('[data-slot="select-list"]')
                    : null;
                (virtualList ?? panel).focus({ preventScroll: true });
            }
        }
        this.updateScrollState();
    }

    /**
     * Release observers before changing presentations. The modal handles its own focus,
     * while connected panels dismiss when focus leaves their layer and any child portals.
     */
    private setPanel(panel: HTMLElement | null): void {
        if (this.panel === panel) {
            return;
        }
        this.releasePanel?.();
        this.releasePanel = null;
        this.stopScrolling();
        this.panel = panel;
        if (!panel) return;
        if (this.target.dialogId()) {
            this.releasePanel = this.observeModalList(panel);
            return;
        }
        /**
         * Leave dismissal to the top layer when a nested control temporarily takes focus.
         */
        const listener = (event: FocusEvent): void => {
            if (
                this.template()?.layer.owns(event) &&
                event.target instanceof Node &&
                !panel.contains(event.target) &&
                event.target !== this.select.getTriggerElement()
            ) {
                this.select.closeMenu();
            }
        };
        panel.ownerDocument.addEventListener('focusin', listener);
        this.releasePanel = () => panel.ownerDocument.removeEventListener('focusin', listener);
    }

    /**
     * Recalculate scroll controls when the drawer changes height. Keep a previously visible
     * highlight clear of the arrows without undoing a manual scroll to another part of the list.
     * The CDK viewport handles its own size and recycled rows.
     *
     * @returns Cleanup scoped to this modal, or null when the list owns its measurement.
     */
    private observeModalList(panel: HTMLElement): (() => void) | null {
        const view = panel.ownerDocument.defaultView;
        const list = panel.querySelector<HTMLElement>('.ui-select-list');
        if (!view?.ResizeObserver || !list) return null;
        let previousHeight = list.clientHeight;
        let frame = 0;

        /**
         * Compare against the old scrollport before revealing the same row in the new one.
         * Read the latest arrow sizes because a font change can resize both arrows and labels.
         */
        const measure = (): void => {
            frame = 0;
            const row = list.querySelector<HTMLElement>('[role="option"][data-highlighted]');
            const top = row
                ? row.getBoundingClientRect().top - list.getBoundingClientRect().top
                : 0;
            const visible = row && top < previousHeight && top + row.offsetHeight > 0;
            previousHeight = list.clientHeight;
            this.updateScrollState();
            if (visible) {
                revealListItem(
                    row,
                    'select-list',
                    this.scrollControlsAvailable()
                        ? () => measureSelectScrollButtons(panel)
                        : undefined,
                );
            }
        };
        const observer = new view.ResizeObserver(() => {
            if (!frame) frame = view.requestAnimationFrame(measure);
        });
        observer.observe(list);
        return () => {
            observer.disconnect();
            view.cancelAnimationFrame(frame);
        };
    }

    /**
     * Aligns text centers without changing the animation transform or accumulating offsets. Scrolls
     * long lists to the selected option first and constrains the panel to all viewport edges. Small
     * screens use CDK fallback positioning.
     */
    private positionSelectedItem(trigger: HTMLElement, pane: HTMLElement, overlap: boolean): void {
        const panel = pane.querySelector<HTMLElement>('[data-ui-select-overlay]');
        const list = pane.querySelector<HTMLElement>('[data-slot="select-list"]');
        const view = trigger.ownerDocument.defaultView;
        if (!panel || !list || !view) {
            return;
        }
        const viewportHeight =
            trigger.ownerDocument.documentElement.clientHeight || view.innerHeight;
        const viewportWidth = trigger.ownerDocument.documentElement.clientWidth || view.innerWidth;
        const padding = Number.isFinite(this.collisionPadding())
            ? Math.max(0, this.collisionPadding())
            : 8;
        const allowed = overlap && this.hasAlignmentSpace(trigger);
        pane.style.maxHeight = 'var(--available-height)';
        pane.style.maxWidth = 'var(--available-width)';
        this.aligned.set(allowed);
        if (!allowed) {
            this.updateScrollState();
            return;
        }
        const item =
            list.querySelector<HTMLElement>('[role="option"][aria-selected="true"]') ??
            list.querySelector<HTMLElement>('[role="option"]:not(:disabled)');
        if (!item) {
            return;
        }
        // Center the selected row only during initial portal placement. Later navigation must not
        // scroll back to the old selection.
        if (!this.panel) {
            list.scrollTop = Math.max(
                0,
                item.offsetTop - list.clientHeight / 2 + item.offsetHeight / 2,
            );
        }
        const valueRect = (
            trigger.querySelector<HTMLElement>('[data-slot="select-value"]') ?? trigger
        ).getBoundingClientRect();
        const textRect = (
            item.querySelector<HTMLElement>('[data-slot="select-item-text"]') ?? item
        ).getBoundingClientRect();
        const paneRect = pane.getBoundingClientRect();
        const rtl = view.getComputedStyle(trigger).direction === 'rtl';
        const dx = rtl ? valueRect.right - textRect.right : valueRect.left - textRect.left;
        const dy = valueRect.top + valueRect.height / 2 - textRect.top - textRect.height / 2;
        const left = Math.max(
            padding,
            Math.min(viewportWidth - paneRect.width - padding, paneRect.left + dx),
        );
        const top = Math.max(
            padding,
            Math.min(viewportHeight - paneRect.height - padding, paneRect.top + dy),
        );
        const previous = pane.style.translate
            .split(' ')
            .map((part) => Number.parseFloat(part) || 0);
        pane.style.translate = `${(previous[0] ?? 0) + left - paneRect.left}px ${(previous[1] ?? 0) + top - paneRect.top}px`;
        this.updateScrollState();
    }

    /**
     * Checks space on every placement, including after a resize. Near the top or bottom edge, uses
     * standard positioning with a fallback side.
     */
    private hasAlignmentSpace(trigger: HTMLElement): boolean {
        const view = trigger.ownerDocument.defaultView;
        const height = trigger.ownerDocument.documentElement.clientHeight || view?.innerHeight || 0;
        const rect = trigger.getBoundingClientRect();
        return height >= 180 && rect.top >= 20 && rect.bottom <= height - 20;
    }

    /**
     * Checks the available height after placement or a virtual range change. The list must
     * still fit a full row when scrolling reveals both arrows. A projected label can wrap over
     * more lines than the first item, so prefer the highlighted row when it is available.
     */
    public updateScrollState(): void {
        const panel = this.panel;
        const list = panel?.querySelector<HTMLElement>('[data-slot="select-list"]');
        if (!panel || !list) {
            return;
        }
        const buttons = measureSelectScrollButtons(panel);
        const rowHeight = this.select.virtualScroll()
            ? this.virtualRowPitch(list)
            : this.projectedRowHeight(list);
        const requiredHeight = Math.ceil(buttons.top + rowHeight + buttons.bottom);
        this.scrollControlsAvailable.set(list.clientHeight >= requiredHeight);
        this.updateScrollEdges(list);
    }

    /**
     * Measure the active option after wrapping. Before the first highlight, fall back to the
     * first visible item so a filtered list can still show scroll controls.
     *
     * @returns Layout height in CSS pixels, or zero for an empty list.
     */
    private projectedRowHeight(list: HTMLElement): number {
        const row =
            list.querySelector<HTMLElement>('[role="option"][data-highlighted]') ??
            list.querySelector<HTMLElement>('ui-select-item:not([data-hidden])');
        return row?.offsetHeight ?? 0;
    }

    /**
     * Updates only the visible edges during native and hover scrolling. The button heights
     * stay constant as the list moves, so each frame only needs the scroll position.
     *
     * @param list Current listbox inside this panel.
     */
    protected updateScrollEdges(list: HTMLElement): void {
        const available = this.scrollControlsAvailable();
        this.canScrollUp.set(available && list.scrollTop > 1);
        this.canScrollDown.set(
            available && list.scrollTop + list.clientHeight < list.scrollHeight - 1,
        );
    }

    /**
     * Allows CDK to push the panel over its anchor if neither side fits search, padding, and one
     * virtual row. Preserves standard height and custom alignment when space permits. Uses
     * `visualViewport` coordinates throughout, including with the onscreen keyboard.
     *
     * @param trigger Native anchor for the open Select.
     * @returns Whether to use the entire visible viewport height instead of one side.
     */
    private needsViewportHeight(trigger: HTMLElement): boolean {
        if (!this.select.virtualScroll()) return false;
        const panel = this.panel;
        const list = panel?.querySelector<HTMLElement>('[data-slot="select-list"]');
        const side = this.template()?.layer.placedSide();
        if (!panel || !list || (side !== 'top' && side !== 'bottom')) return false;
        const viewport = getConnectedOverlayViewport(trigger.ownerDocument);
        const padding = Number.isFinite(this.collisionPadding())
            ? Math.max(0, this.collisionPadding())
            : 8;
        const offset = Number.isFinite(this.sideOffset()) ? Math.max(0, this.sideOffset()) : 4;
        const anchor = trigger.getBoundingClientRect();
        const above = anchor.top - viewport.top - padding - offset;
        const below = viewport.top + viewport.height - anchor.bottom - padding - offset;
        const minimum =
            (panel.offsetHeight - list.clientHeight + this.virtualRowPitch(list)) *
            getConnectedOverlayCssZoom(panel);
        return Math.max(above, below) < minimum;
    }

    /**
     * Reads the virtual row stride without the panel's scale transform. A probe is available before
     * the first CDK range. Inline height provides a fallback in jsdom.
     *
     * @param list Current stable CDK viewport.
     * @returns Row height plus gap in CSS pixels.
     */
    private virtualRowPitch(list: HTMLElement): number {
        const host = list.closest('ui-select-virtual-viewport');
        const probe = host?.querySelector<HTMLElement>('.ui-select-virtual-row-probe');
        const first = list.querySelector<HTMLElement>('.ui-select-virtual-row');
        const fallback = Number.parseFloat(first?.style.height ?? '') || 38;
        return probe ? measureSelectHeight(probe, fallback) : fallback;
    }

    /**
     * Keep one animation running as the pointer moves within an arrow. Restart the clock only
     * when the user crosses to the other edge, so repeated moves cannot stall scrolling.
     */
    public startScrolling(direction: -1 | 1): void {
        if (this.scrollFrame !== null && this.scrollDirection === direction) return;
        this.stopScrolling();
        const list = this.panel?.querySelector<HTMLElement>('[data-slot="select-list"]');
        const view = list?.ownerDocument.defaultView;
        if (!list || !view) {
            return;
        }
        this.scrollView = view;
        this.scrollDirection = direction;
        let previous = view.performance.now();
        /**
         * Apply elapsed time in milliseconds with a cap for long frames or background tabs.
         */
        const advance = (time: number): void => {
            this.scrollFrame = null;
            if (!this.select.isOpen() || this.destroyRef.destroyed) {
                return;
            }
            list.scrollTop += direction * Math.min(32, time - previous) * 0.3;
            previous = time;
            this.updateScrollEdges(list);
            if (direction === -1 ? this.canScrollUp() : this.canScrollDown()) {
                this.scrollFrame = view.requestAnimationFrame(advance);
            }
        };
        this.scrollFrame = view.requestAnimationFrame(advance);
    }

    /**
     * Cancels a pending frame on pointer exit, close, or component destruction.
     */
    public stopScrolling(): void {
        if (this.scrollFrame !== null) {
            this.scrollView?.cancelAnimationFrame(this.scrollFrame);
        }
        this.scrollFrame = null;
        this.scrollDirection = null;
        this.scrollView = null;
    }
}

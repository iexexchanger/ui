import { revealListItem } from '../../utils/scroll-list-item';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterRenderEffect,
    booleanAttribute,
    computed,
    inject,
    input,
    signal,
    viewChild,
} from '@angular/core';
import type { OnDestroy } from '@angular/core';
import { UiControlGlyphComponent } from '../../utils/control-glyph.component';

import { cn, UiIdGenerator } from '../../utils';
import { observeContentChanges } from '../../utils/dom';
import { UI_SELECT_ITEM_CHECK_ICON } from './select.icons';
import { selectScrollInsets } from './select-scroll';
import { UiSelectComponent } from './select.component';

/**
 * Renders a native button with option semantics inside a listbox. Local computed signals isolate
 * each view from the shared highlight so keyboard movement updates only the previous and next
 * options. Projected labels can wrap. Virtual rows keep a fixed height and a stable logical ID
 * while the viewport keeps DOM focus.
 * @uiPart select-item-text select-item-indicator
 */
@Component({
    selector: 'ui-select-item',
    imports: [UiControlGlyphComponent],
    template: `
        <button
            #button
            type="button"
            role="option"
            [id]="itemId()"
            [attr.aria-selected]="isSelected() ? 'true' : 'false'"
            [attr.aria-posinset]="isVirtual() ? optionPosition() : null"
            [attr.aria-setsize]="isVirtual() ? optionSetSize() : null"
            [disabled]="isDisabled()"
            [attr.aria-disabled]="isDisabled() ? 'true' : null"
            data-slot="select-item"
            [attr.tabindex]="tabIndex()"
            [attr.data-highlighted]="isHighlighted() ? 'true' : null"
            [class]="buttonClass()"
            [style.height]="isVirtual() ? 'var(--ui-option-height, 2.25rem)' : null"
            [style.min-height]="isVirtual() ? '0' : null"
            [style.overflow]="isVirtual() ? 'hidden' : null"
            (mousedown)="onMouseDown($event)"
            (click)="onSelect($event)"
            (pointermove)="onPointerMove($event)"
            (focus)="onFocus()"
        >
            <span
                data-slot="select-item-indicator"
                class="pointer-events-none absolute end-2 flex size-4 items-center justify-center text-current"
                aria-hidden="true"
            >
                @if (isSelected()) {
                    <svg [uiControlGlyph]="checkIcon" class="size-3" />
                }
            </span>

            <span
                data-slot="select-item-text"
                class="min-w-0 flex-1 text-start"
                [class]="
                    isVirtual()
                        ? 'block truncate'
                        : 'flex items-center gap-2 wrap-anywhere whitespace-normal'
                "
            >
                <ng-content />
            </span>
        </button>
    `,
    styles: [
        `
            :host {
                display: block;
            }
        `,
    ],
    host: {
        'data-slot': 'select-item',
        '[class]': 'hostClasses()',
        '[attr.data-state]': 'isSelected() ? "checked" : "unchecked"',
        '[attr.data-disabled]': 'isDisabled() ? "true" : null',
        '[attr.data-hidden]': '!isVisible() ? "true" : null',
        '[style.display]': 'isVisible() ? null : "none"',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSelectItemComponent implements OnDestroy {
    /**
     * Counter for fallback IDs.
     */
    private static nextOrder = 0;

    /**
     * Parent Select.
     */
    protected readonly select = inject(UiSelectComponent);

    /**
     * Host element reference.
     */
    private readonly hostElement = inject(ElementRef<HTMLElement>).nativeElement;

    /**
     * Retains the ID actually registered until that render's cleanup. A new input ID does not imply
     * the corresponding registry entry already exists.
     */
    private registeredId: string | null = null;

    /**
     * Classes supplied by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Option text or value.
     */
    readonly value = input.required<string>();

    /**
     * Whether the item is disabled.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Explicit label text.
     */
    readonly label = input<string | null>(null);

    /**
     * Stable logical ID for a recycled virtual row. Null preserves the standalone ID of a projected
     * option.
     */
    readonly optionId = input<string | null>(null);

    /**
     * One-based position in the full virtual collection. Projected options omit `aria-posinset`.
     */
    readonly optionPosition = input<number | null>(null);

    /**
     * Total number of virtual options for `aria-setsize`. Null omits the attribute when the total
     * is unknown.
     */
    readonly optionSetSize = input<number | null>(null);

    /**
     * Reference to the option button.
     */
    private readonly buttonRef = viewChild.required<ElementRef<HTMLButtonElement>>('button');

    /**
     * Selection indicator icon.
     */
    protected readonly checkIcon = UI_SELECT_ITEM_CHECK_ICON;

    /**
     * Internal item ID.
     */
    private readonly fallbackItemId = inject(UiIdGenerator).getId('ui-select-item-');

    /**
     * Follows the logical option during recycling. Standard rows retain their fallback ID.
     */
    protected readonly itemId = computed<string>(() => this.optionId() ?? this.fallbackItemId);

    /**
     * Distinguishes a fixed virtual row from arbitrary projected content.
     */
    protected readonly isVirtual = computed<boolean>(() => this.optionId() !== null);

    /**
     * An unchanged local boolean prevents unrelated item templates from rerunning when the root
     * highlight ID changes.
     */
    protected readonly isHighlighted = computed<boolean>(() =>
        this.select.isItemHighlighted(this.itemId()),
    );

    /**
     * Search keeps focus on the combobox and virtual mode on the viewport. Standard lists have one
     * tab stop on the highlighted button. Local computed state preserves `tabindex` for unaffected
     * options.
     */
    protected readonly tabIndex = computed<0 | -1>(() => {
        if (this.isVirtual()) return -1;
        return !this.select.isSearchable() && this.isHighlighted() ? 0 : -1;
    });

    /**
     * Option order.
     */
    private readonly itemOrder = ++UiSelectItemComponent.nextOrder;

    /**
     * Normalized option label.
     */
    private readonly itemLabel = signal<string>('');

    /**
     * Host classes.
     */
    protected readonly hostClasses = computed<string>(() => {
        return cn('block');
    });

    /**
     * Whether the option passes the current filter.
     */
    protected readonly isVisible = computed<boolean>(() => {
        const label = this.itemLabel() || this.label() || '';

        return this.select.itemMatchesSearch(label);
    });

    /**
     * Whether this value is selected.
     */
    protected readonly isSelected = computed<boolean>(() => {
        return this.select.isSelected(this.value());
    });

    /**
     * Whether the item is disabled.
     */
    protected readonly isDisabled = computed<boolean>(() => {
        return this.disabled();
    });

    /**
     * Classes for the item button.
     */
    protected readonly buttonClass = computed<string>(() => {
        return cn(
            'relative flex w-full min-w-0 cursor-default items-center gap-1.5 rounded-md min-h-[var(--ui-option-height,2.25rem)] py-[var(--ui-option-padding-y,0.5rem)] pe-9 ps-[var(--ui-option-padding-x,0.625rem)] text-sm outline-none select-none',
            '[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4 [&_ui-icon]:inline-flex [&_ui-icon]:items-center [&_ui-icon]:justify-center [&_ui-icon_svg[data-provider=fontawesome]:not([class*=size-])]:size-3!',
            'transition-colors',
            // A plain virtual label only needs the checkmark, its end inset and the text gap.
            this.isVirtual() && 'pe-[1.875rem]',

            'data-[highlighted=true]:bg-accent data-[highlighted=true]:text-accent-foreground',
            'disabled:pointer-events-none disabled:opacity-50',
            this.className(),
        );
    });

    /**
     * Registers the label after rendering. Only observe items without an explicit label. Cleanup
     * removes the previous ID before a recycled row registers again. Icon changes never rewrite an
     * unchanged label.
     */
    public constructor() {
        afterRenderEffect((onCleanup) => {
            const id = this.itemId();
            const value = this.value();
            const explicitLabel = this.label()?.trim();

            // Projected text is available after render and can change without an input update.
            // Register again only when the label changes, even if the icon renders again.
            const synchronizeLabel = (force: boolean): void => {
                const resolvedLabel = explicitLabel || this.extractLabelFromContent();
                if (!force && resolvedLabel === this.itemLabel()) {
                    return;
                }
                this.itemLabel.set(resolvedLabel);

                this.select.registerItem({
                    id,
                    order: this.itemOrder,
                    value,
                    label: resolvedLabel,
                    isDisabled: () => this.isDisabled(),
                    focus: () => this.focus(),
                    scrollIntoView: () => this.scrollIntoView(),
                    getElement: () => this.buttonRef().nativeElement,
                });
                this.registeredId = id;
            };

            synchronizeLabel(true);
            const stopObserving = explicitLabel
                ? null
                : observeContentChanges(this.hostElement, () => synchronizeLabel(false));
            onCleanup(() => {
                stopObserving?.();
                if (this.registeredId === id) {
                    this.registeredId = null;
                    this.select.unregisterItem(id);
                }
            });
        });
    }

    /**
     * Unregisters only the ID this row actually registered. Repeating the `afterRenderEffect`
     * cleanup leaves a new input ID intact.
     */
    public ngOnDestroy(): void {
        const id = this.registeredId;
        this.registeredId = null;
        if (id !== null) this.select.unregisterItem(id);
    }

    /**
     * Keeps DOM focus on the virtual listbox when the user clicks a row. Projected items retain
     * native button focus.
     * @param event Pointer press before the browser moves focus.
     */
    protected onMouseDown(event: MouseEvent): void {
        if (this.isVirtual()) event.preventDefault();
    }

    /**
     * Selects this item.
     */
    protected onSelect(event: MouseEvent): void {
        if (event.defaultPrevented || this.isDisabled()) {
            return;
        }

        this.select.selectValue(this.value(), event);
    }

    /**
     * Moves the highlight and focus to the option under a moving pointer. A zero-distance event
     * after scrolling must leave keyboard navigation in control.
     */
    protected onPointerMove(event: PointerEvent): void {
        if (
            event.pointerType === 'touch' ||
            !this.select.highlightItemOnHover() ||
            this.isDisabled() ||
            !this.isVisible()
        ) {
            return;
        }

        if (!this.select.highlightItemFromPointer(this.itemId(), event)) {
            return;
        }
        if (!this.select.isSearchable() && !this.isVirtual()) {
            this.focus();
        }
    }

    /**
     * Updates the highlight when the item gains focus.
     */
    protected onFocus(): void {
        if (!this.isVisible()) {
            return;
        }

        this.select.setHighlightedItem(this.itemId());
    }

    /**
     * Focuses a projected item. In virtual mode the viewport owns focus.
     */
    private focus(): void {
        if (this.isVirtual()) {
            return;
        }
        this.buttonRef().nativeElement.focus({ preventScroll: true });
        this.scrollIntoView();
    }

    /**
     * Reveals the whole option between the scroll arrows without moving the surrounding page
     * or taking focus from a search field.
     */
    private scrollIntoView(): void {
        revealListItem(this.buttonRef().nativeElement, 'select-list', selectScrollInsets);
    }

    /**
     * Reads the item text from the DOM.
     */
    private extractLabelFromContent(): string {
        return (this.hostElement.textContent ?? '').trim().replace(/\s+/g, ' ');
    }
}

import { revealListItem } from '../../utils/scroll-list-item';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    afterRenderEffect,
    booleanAttribute,
    computed,
    inject,
    input,
    signal,
    viewChild,
} from '@angular/core';
import type { AfterViewInit, OnDestroy } from '@angular/core';
import type { ElementRef as AngularElementRef } from '@angular/core';
import { UiControlGlyphComponent } from '../../utils/control-glyph.component';
import { Check } from '@lucide/icons';

import { cn, observeContentChanges, UiIdGenerator } from '../../utils';
import { UI_COMBOBOX_CONTEXT } from './combobox.tokens';
import { UiComboboxGroupComponent } from './combobox-group.component';
import type { UiComboboxItemVariant } from './combobox.types';

/**
 * Searchable option registered with the parent combobox. Preserves focus when the application
 * removes the item. Keeps option semantics in sync with the native button's disabled state.
 * Projected names and secondary text wrap together. Only fixed-height virtual rows stay on
 * one line. `aria-selected` exposes selection independently of the decorative checkmark.
 */
@Component({
    selector: 'ui-combobox-item',
    imports: [UiControlGlyphComponent],
    template: `
        <button
            #button
            type="button"
            role="option"
            [id]="itemId()"
            [attr.aria-posinset]="optionPosition()"
            [attr.aria-setsize]="optionSetSize()"
            [disabled]="disabled()"
            [attr.aria-disabled]="disabled() ? 'true' : null"
            [attr.aria-selected]="combobox.isSelected(value()) ? 'true' : 'false'"
            tabindex="-1"
            [attr.data-highlighted]="combobox.isItemHighlighted(itemId()) ? 'true' : null"
            [attr.data-disabled]="disabled() ? 'true' : null"
            [class]="buttonClass()"
            (click)="selectSelf()"
            (focus)="onFocus()"
            (blur)="onBlur($event)"
            (pointermove)="onPointerMove($event)"
            (pointerdown)="onPointerDown($event)"
        >
            <span
                class="min-w-0"
                [class]="optionId() === null ? 'wrap-anywhere whitespace-normal' : 'truncate'"
            >
                <ng-content />
            </span>

            <span [class]="checkIconClass()">
                <svg [uiControlGlyph]="checkIcon" />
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
        'data-slot': 'combobox-item',
        '[style.display]': 'combobox.isItemVisible(itemId()) ? null : "none"',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiComboboxItemComponent implements AfterViewInit, OnDestroy {
    /**
     * Shared combobox context.
     */
    protected readonly combobox = inject(UI_COMBOBOX_CONTEXT);

    /**
     * Prevents deferred registration from adding an already destroyed option.
     */
    private readonly destroyRef = inject(DestroyRef);

    /**
     * Parent option group.
     */
    private readonly parentGroup = inject(UiComboboxGroupComponent, {
        optional: true,
    });

    /**
     * Host DOM element.
     */
    private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private focused = false;
    /**
     * Projected label changes must refresh both the search cache and the selected value's label.
     */
    private readonly contentLabel = signal<string | null>(null);

    /**
     * Value represented by this option.
     */
    readonly value = input.required<string>();

    /**
     * Explicit search label. Defaults to the option's `textContent`.
     */
    readonly label = input<string | null>(null);

    /**
     * Extra search keywords hidden from the visible row.
     */
    readonly keywords = input<readonly string[]>([]);

    /**
     * Excludes the option from selection and keyboard navigation.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Standard styling or an accent for destructive actions.
     */
    readonly variant = input<UiComboboxItemVariant>('default');

    /**
     * Extra inset to align rows with icons.
     */
    readonly inset = input(false, { transform: booleanAttribute });

    /**
     * Reference to the option button.
     */
    private readonly buttonRef = viewChild.required<AngularElementRef<HTMLButtonElement>>('button');

    /**
     * Lucide icon marking a selected option.
     */
    protected readonly checkIcon = Check;

    /**
     * Unique option ID for `aria-activedescendant`.
     */
    protected readonly fallbackId = inject(UiIdGenerator).getId('ui-combobox-item-');

    /**
     * Stable virtual row identity. Projected items use their component's local ID.
     */
    readonly optionId = input<string | null>(null);
    /**
     * One-based row position in the full filtered result set.
     */
    readonly optionPosition = input<number | null>(null);
    /**
     * Total row count, including rows temporarily outside the DOM.
     */
    readonly optionSetSize = input<number | null>(null);
    protected readonly itemId = computed(() => this.optionId() ?? this.fallbackId);

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Row size, spacing, and highlight states.
     */
    protected readonly buttonClass = computed<string>(() => {
        return cn(
            'relative flex w-full cursor-default items-center gap-2 rounded-md ps-[var(--ui-option-padding-x,0.625rem)] pe-9 py-[var(--ui-option-padding-y,0.5rem)] min-h-[var(--ui-option-height,2.25rem)] text-start text-sm outline-hidden select-none',
            '[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg]:size-4 [&_ui-icon_svg[data-provider=fontawesome]]:size-3.5',
            'data-[highlighted=true]:bg-accent data-[highlighted=true]:text-accent-foreground',
            'data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50',
            this.inset() && 'ps-8',
            this.variant() === 'destructive' &&
                'text-destructive data-[highlighted=true]:bg-destructive data-[highlighted=true]:text-destructive-foreground',
            this.className(),
        );
    });

    /**
     * Positions the selection icon independently of label length.
     */
    protected readonly checkIconClass = computed<string>(() => {
        return cn(
            'absolute end-2 inline-flex size-4 items-center justify-center leading-none [&>svg]:size-3!',
            this.combobox.isSelected(this.value()) ? 'opacity-100' : 'opacity-0',
        );
    });

    /**
     * Observes projected text only when no explicit `label` is set. Effect cleanup disconnects the
     * DOM observer.
     */
    public constructor() {
        afterRenderEffect((onCleanup) => {
            if (this.label()?.trim()) {
                return;
            }
            const synchronize = (): void => {
                this.contentLabel.set((this.hostElement.textContent ?? '').trim().replace(/\s+/g, ' '));
            };
            synchronize();
            const stop = observeContentChanges(this.hostElement, synchronize);
            if (stop) {
                onCleanup(stop);
            }
        });
    }

    /**
     * Registers the button after the entire batch of options mounts. Deferred work checks for
     * destruction before running and scrolls only within the list.
     */
    public ngAfterViewInit(): void {
        // Register the whole batch separately from reading child bindings. Filtering and indexing
        // see the complete list on Angular's next pass.
        queueMicrotask(() => {
            if (this.destroyRef.destroyed) {
                return;
            }

            this.combobox.registerItem({
                id: this.itemId(),
                element: this.buttonRef().nativeElement,
                value: () => this.value(),
                label: () => this.getResolvedLabel(),
                keywords: () => [...this.keywords()],
                disabled: () => this.disabled(),
                // Changing the group ID preserves the item instance and its position.
                getGroupId: () => this.parentGroup?.getGroupId() ?? null,
                focus: () => this.buttonRef().nativeElement.focus(),
                scrollIntoView: () => revealListItem(this.buttonRef().nativeElement, 'combobox-list'),
            });
        });
    }

    /**
     * Removes the option from the indexes and tells the parent whether it last held focus. Angular
     * may detach the node before the destroy hook, leaving `body` as `activeElement`.
     */
    public ngOnDestroy(): void {
        this.combobox.unregisterItem(this.itemId(), this.focused);
    }

    /**
     * Highlights the option on mouse movement. Touch defers highlighting until a confirmed tap.
     */
    protected onPointerMove(event?: PointerEvent): void {
        if (this.disabled() || event?.pointerType === 'touch') {
            return;
        }

        this.combobox.setHighlightedItem(this.itemId());
    }

    /**
     * Keeps the caret in the search field on mouse press while preserving native touch scrolling.
     */
    protected onPointerDown(event: PointerEvent): void {
        if (event.pointerType !== 'touch') {
            event.preventDefault();
        }
    }

    /**
     * Records native focus ownership and synchronizes the item highlight. The flag is nonreactive
     * because teardown is its only reader.
     */
    protected onFocus(): void {
        this.focused = true;
        this.combobox.setHighlightedItem(this.itemId());
    }

    /**
     * Skips restoration when focus moves explicitly. Chromium can emit `blur` without a
     * `relatedTarget` just before removing a connected node. Wait for the DOM update to finish
     * before distinguishing removal from ordinary blur.
     *
     * @param event Native blur with a known target or a temporary return to the document.
     */
    protected onBlur(event: FocusEvent): void {
        if (event.relatedTarget !== null) {
            this.focused = false;
            return;
        }

        queueMicrotask(() => {
            if (this.destroyRef.destroyed) {
                return;
            }
            const button = this.buttonRef().nativeElement;
            if (button.isConnected && button.ownerDocument.activeElement !== button) {
                this.focused = false;
            }
        });
    }

    /**
     * Commits an enabled option through the shared model.
     */
    protected selectSelf(): void {
        if (this.disabled()) {
            return;
        }

        this.combobox.selectValue(this.value());
    }

    /**
     * Resolves the search label from the explicit input or projected text.
     */
    private getResolvedLabel(): string {
        const explicitLabel = this.label();

        if (explicitLabel !== null && explicitLabel.trim().length > 0) {
            return explicitLabel.trim();
        }

        return this.contentLabel() ?? (this.hostElement.textContent ?? '').trim().replace(/\s+/g, ' ');
    }
}

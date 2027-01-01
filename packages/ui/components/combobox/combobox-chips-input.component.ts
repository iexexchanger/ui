import { UiDraftValueDirective } from '../../utils/draft-value.directive';
import { UiPanelTarget } from '../../core/overlay/adaptive';
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    input,
    ElementRef,
    viewChild,
} from '@angular/core';

import { cn } from '../../utils';
import type { AfterViewInit, OnDestroy } from '@angular/core';
import { handleComboboxKeydown } from './combobox-keyboard';
import { UI_COMBOBOX_CONTEXT } from './combobox.tokens';

/**
 * Search field inside the selected chip group. Registers only as a focus target. The outer frame
 * anchors the panel so wrapping text cannot move the open list.
 */
@Component({
    selector: 'ui-combobox-chips-input',
    imports: [UiDraftValueDirective],
    template: `
        <input
            #inputElement
            type="text"
            [id]="combobox.getRootId?.() ?? ''"
            [attr.aria-label]="ariaLabel()"
            [attr.aria-describedby]="combobox.getDescribedBy?.()"
            [attr.aria-required]="combobox.isRequired?.() ? 'true' : null"
            [attr.aria-invalid]="combobox.isInvalid?.() ? 'true' : null"
            [readOnly]="combobox.isReadonly?.() ?? false"
            role="combobox"
            autocomplete="off"
            autocorrect="off"
            spellcheck="false"
            [disabled]="combobox.isDisabled()"
            [attr.aria-expanded]="combobox.isOpen() ? 'true' : 'false'"
            [attr.aria-controls]="target?.dialogId() ?? ariaControls()"
            [attr.aria-haspopup]="target?.dialogId() ? 'dialog' : 'listbox'"
            [attr.aria-autocomplete]="'list'"
            [attr.aria-activedescendant]="combobox.isOpen() && !target?.dialogId() ? activeDescendant() : null"
            [attr.placeholder]="resolvedPlaceholder()"
            [uiDraftValue]="combobox.getSearchValue()"
            [class]="inputClass()"
            (focus)="onFocus()"
            (click)="onClick()"
            (input)="onInput($event)"
            (keydown)="onKeydown($event)"
        />
    `,
    styles: [
        `
            :host {
                display: flex;
                flex: 1 1 6rem;
                min-width: 6rem;
            }
        `,
    ],
    host: {
        'data-slot': 'combobox-chips-input',
        '[attr.aria-label]': 'null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiComboboxChipsInputComponent implements AfterViewInit, OnDestroy {
    private readonly inputElement = viewChild.required<ElementRef<HTMLInputElement>>('inputElement');
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });

    /**
     * Registers the native input for focus while keeping the chip frame as the anchor.
     */
    ngAfterViewInit(): void {
        this.combobox.registerInput?.(this.inputElement().nativeElement);
    }

    /**
     * Releases the input reference when the field is removed.
     */
    ngOnDestroy(): void {
        this.combobox.registerInput?.(null);
    }

    /**
     * Shared combobox context.
     */
    protected readonly target = inject(UiPanelTarget, { optional: true });
    protected readonly combobox = inject(UI_COMBOBOX_CONTEXT);
    protected readonly ariaControls = computed(() =>
        this.combobox.getAriaControls
            ? this.combobox.getAriaControls()
            : this.combobox.isOpen() ? this.combobox.getContentId() : null,
    );

    /**
     * Placeholder for an empty field. Inherits from the root when omitted.
     */
    readonly placeholder = input<string | null>(null);

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Resolved placeholder with any local override applied.
     */
    protected readonly resolvedPlaceholder = computed<string>(() => {
        return this.placeholder() ?? this.combobox.getPlaceholder();
    });

    /**
     * ID of the highlighted option announced by screen readers.
     */
    protected readonly activeDescendant = computed<string | null>(() => {
        if (this.combobox.getActiveDescendantId) {
            return this.combobox.getActiveDescendantId();
        }
        return this.combobox.getVisibleItems().find((item) =>
            this.combobox.isItemHighlighted(item.id),
        )?.id ?? null;
    });

    /**
     * Sizes the search field to the chip height and the shared Input type scale. Keep text at 16 px
     * on mobile to prevent Safari from zooming on focus.
     */
    protected readonly inputClass = computed<string>(() => {
        return cn(
            'h-[var(--ui-chip-height,26px)] min-w-[6rem] flex-1 bg-transparent px-1 py-0 text-base outline-hidden md:text-[length:var(--ui-input-font-size,0.875rem)]',
            'placeholder:text-muted-foreground',
            this.className(),
        );
    });

    /**
     * Opens the list on focus while keeping the input editable.
     */
    protected onFocus(): void {
        this.combobox.openCombobox({ focus: 'input' });
    }

    /**
     * Reopens the list on a second click without clearing the query.
     */
    protected onClick(): void {
        this.combobox.openCombobox({ focus: 'input' });
    }

    /**
     * Updates the search query.
     *
     * @param event Native input event carrying the current text.
     */
    protected onInput(event: Event): void {
        const target = event.target;

        if (!(target instanceof HTMLInputElement)) {
            return;
        }

        this.combobox.openCombobox({ focus: 'input' });
        this.combobox.setSearchValue(target.value);
    }

    /**
     * Handles keyboard input.
     *
     * @param event Editing or option navigation key.
     */
    protected onKeydown(event: KeyboardEvent): void {
        handleComboboxKeydown(event, this.combobox, true);
    }
}

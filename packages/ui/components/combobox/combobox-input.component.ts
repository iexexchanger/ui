import { UiDraftValueDirective } from '../../utils/draft-value.directive';
import { injectUiText } from '../../utils/locale';
import { UiPanelTarget } from '../../core/overlay/adaptive';
import { UiIdGenerator } from '../../utils';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    booleanAttribute,
    computed,
    inject,
    input,
    viewChild,
} from '@angular/core';
import type { AfterViewInit, OnDestroy } from '@angular/core';
import { UiControlGlyphComponent } from '../../utils/control-glyph.component';
import { ChevronDown, X } from '@lucide/icons';
import {
    UiInputGroupComponent,
    UiInputGroupAddonComponent,
    UiInputGroupInputDirective,
    UiInputGroupButtonDirective,
} from '../input-group';
import { UI_INPUT_DEFAULTS } from '../input/input.directive';
import type { UiInputSize } from '../input/input.types';
import { mergeIds } from '../form/form.utils';
import { UI_COMBOBOX_CONTEXT, UI_COMBOBOX_POPUP } from './combobox.tokens';
import { handleComboboxKeydown } from './combobox-keyboard';

/**
 * Search field built on Input Group primitives. A native toggle button gives way to a clear button
 * when clearing is available. Both icons follow the field size and stay out of the accessible name.
 * Custom add-ons share the frame and spacing. Mirror the current label to the native input's
 * `defaultValue` so a form reset preserves it when the CVA owner keeps the selected value.
 */
@Component({
    selector: 'ui-combobox-input',
    imports: [
        UiDraftValueDirective,
        UiControlGlyphComponent,
        UiInputGroupComponent,
        UiInputGroupAddonComponent,
        UiInputGroupInputDirective,
        UiInputGroupButtonDirective,
    ],
    template: `
        <ui-input-group #group [size]="size()" [class]="className()">
            <input
                #inputElement
                uiInputGroupInput
                type="text"
                role="combobox"
                autocomplete="off"
                spellcheck="false"
                [id]="resolvedId()"
                [attr.aria-label]="ariaLabel()"
                [attr.aria-labelledby]="ariaLabelledBy()"
                [attr.aria-describedby]="describedBy()"
                [attr.aria-invalid]="combobox.isInvalid?.() ? 'true' : null"
                [attr.aria-required]="combobox.isRequired?.() ? 'true' : null"
                [disabled]="combobox.isDisabled()"
                [readOnly]="combobox.isReadonly?.() ?? false"
                [attr.aria-expanded]="combobox.isOpen()"
                [attr.aria-controls]="modalId() ?? ariaControls()"
                aria-autocomplete="list"
                [attr.aria-haspopup]="modalId() ? 'dialog' : 'listbox'"
                [attr.aria-activedescendant]="combobox.isOpen() && !modalId() ? activeDescendant() : null"
                [placeholder]="
                    placeholder() ??
                    (insidePopup ? combobox.getSearchPlaceholder() : combobox.getPlaceholder())
                "
                [attr.value]="displayValue()"
                [uiDraftValue]="displayValue()"
                (focus)="open()"
                (click)="open()"
                (compositionstart)="beginComposition()"
                (compositionend)="finishComposition(inputElement)"
                (input)="onInput($event)"
                (keydown)="onKeydown($event)"
            />
            <ng-content />
            @if (showClearButton() || showTrigger()) {
                <ui-input-group-addon align="inline-end">
                    @if (showClearButton()) {
                        <button
                            uiInputGroupButton
                            size="icon"
                            type="button"
                            [attr.aria-label]="uiClearText()"
                            [disabled]="combobox.isDisabled() || (combobox.isReadonly?.() ?? false)"
                            (mousedown)="$event.preventDefault()"
                            (click)="clear($event)"
                        >
                            <svg [uiControlGlyph]="clearIcon" class="size-[var(--ui-input-icon-size,0.75rem)]" />
                        </button>
                    } @else if (showTrigger()) {
                        <button
                            uiInputGroupButton
                            size="icon"
                            type="button"
                            [attr.aria-label]="uiShowOptionsText()"
                            tabindex="-1"
                            [disabled]="combobox.isDisabled() || (combobox.isReadonly?.() ?? false)"
                            [attr.aria-expanded]="combobox.isOpen()"
                            [attr.aria-controls]="modalId() ?? ariaControls()"
                            (mousedown)="$event.preventDefault()"
                            (click)="toggle($event)"
                        >
                            <svg
                                [uiControlGlyph]="chevronIcon"
                                class="size-[var(--ui-input-icon-size,0.75rem)] opacity-50 transition-transform duration-150 motion-reduce:transition-none"
                                [class.rotate-180]="combobox.isOpen()"
                            />
                        </button>
                    }
                </ui-input-group-addon>
            }
        </ui-input-group>
    `,
    styles: [':host { display: block; width: 100%; min-width: 0; }'],
    host: {
        'data-slot': 'combobox-input',
        '[attr.id]': 'null',
        '[attr.aria-label]': 'null',
        '[attr.aria-labelledby]': 'null',
        '[attr.aria-describedby]': 'null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiComboboxInputComponent implements AfterViewInit, OnDestroy {
    private readonly translateUi = injectUiText();
    protected readonly uiClearText = computed(() => this.translateUi('ui.combobox.clear', $localize`:@@ui.combobox.clear:Очистить выбор`, 'Clear selection'));
    protected readonly uiShowOptionsText = computed(() => this.translateUi('ui.combobox.showOptions', $localize`:@@ui.combobox.showOptions:Показать варианты`, 'Show options'));
    private readonly target = inject(UiPanelTarget, { optional: true });
    protected readonly modalId = computed(() => this.insidePopup ? null : this.target?.dialogId());
    protected readonly combobox = inject(UI_COMBOBOX_CONTEXT);
    protected readonly insidePopup = inject(UI_COMBOBOX_POPUP, { optional: true }) ?? false;
    private readonly groupElement = viewChild.required('group', { read: ElementRef<HTMLElement> });
    private readonly inputElement = viewChild.required<ElementRef<HTMLInputElement>>('inputElement');
    private composing = false;
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-combobox-input-');
    protected readonly chevronIcon = ChevronDown;
    protected readonly clearIcon = X;
    protected readonly ariaControls = computed(() =>
        this.combobox.getAriaControls
            ? this.combobox.getAriaControls()
            : this.combobox.isOpen() ? this.combobox.getContentId() : null,
    );

    /**
     * Forward accessible labels to the native input. The shared Input size scale covers both
     * buttons and their icons.
     */
    readonly id = input<string | null>(null);
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
    readonly ariaLabelledBy = input<string | null>(null, { alias: 'aria-labelledby' });
    readonly ariaDescribedBy = input<string | null>(null, { alias: 'aria-describedby' });
    readonly placeholder = input<string | null>(null);
    /**
     * Sets the control size. Defaults to the nearest configured input size or `default`.
     */
    readonly size = input<UiInputSize>(
        inject(UI_INPUT_DEFAULTS, { optional: true })?.uiSize ?? 'default',
    );
    readonly className = input('', { alias: 'class' });
    readonly showTrigger = input(true, { transform: booleanAttribute });
    readonly showClear = input(false, { transform: booleanAttribute });
    readonly clearable = input<boolean | null>(null);
    /** Give portal search a separate ID so the external label stays associated with the trigger. */
    protected readonly resolvedId = computed(() => {
        const rootId = this.combobox.getRootId?.() || this.fallbackId;
        return this.id() ?? (this.insidePopup ? `${rootId}-search` : rootId);
    });
    protected readonly describedBy = computed(() =>
        mergeIds(this.ariaDescribedBy(), this.combobox.getDescribedBy?.()),
    );
    protected readonly showClearButton = computed(
        () =>
            (this.showClear() || (this.clearable() ?? this.combobox.isClearable())) &&
            this.combobox.hasSelection(),
    );
    protected readonly activeDescendant = computed<string | null>(() => {
        if (this.combobox.getActiveDescendantId) {
            return this.combobox.getActiveDescendantId();
        }
        return this.combobox.getVisibleItems().find((item) =>
            this.combobox.isItemHighlighted(item.id),
        )?.id ?? null;
    });
    protected readonly displayValue = computed(() =>
        this.insidePopup
            ? this.combobox.getSearchValue()
            : (this.combobox.getDisplayValue?.() ?? this.combobox.getSearchValue()),
    );

    /**
     * Separates the positioning anchor from the keyboard target. A search input inside the panel
     * never replaces the external trigger as its anchor.
     */
    ngAfterViewInit(): void {
        this.combobox.registerInput?.(this.inputElement().nativeElement, this.insidePopup);
        if (!this.insidePopup) {
            this.combobox.registerTrigger(this.groupElement().nativeElement);
        }
    }

    /**
     * Releases references to the field and its anchor on destruction.
     */
    ngOnDestroy(): void {
        this.combobox.registerInput?.(null, this.insidePopup);
        if (!this.insidePopup) {
            this.combobox.unregisterTrigger(this.groupElement().nativeElement);
        }
    }

    /**
     * Opens the list on intentional focus or another click inside the field.
     */
    protected open(): void {
        this.combobox.openCombobox({ focus: 'input' });
    }

    /**
     * A new composition can start after Escape left focus in the field. Open once at the
     * start so a late completion cannot reopen a list the application has since closed.
     */
    protected beginComposition(): void {
        this.composing = true;
        this.open();
    }

    /**
     * Some browsers omit the last input event. Commit the final text here and restore
     * the selected label if the editor was closed or disabled before completion.
     */
    protected finishComposition(field: HTMLInputElement): void {
        this.composing = false;
        if (!this.combobox.isOpen() || field.matches(':disabled') || field.readOnly) {
            field.value = this.displayValue();
            return;
        }
        this.combobox.setSearchValue(field.value);
    }

    /**
     * Do not send interim composition text to a remote loader. A trailing composition input
     * after dismissal belongs to the previous session and must leave the panel closed.
     */
    protected onInput(event: Event): void {
        const field = event.target;
        if (
            !(field instanceof HTMLInputElement) ||
            this.composing ||
            field.readOnly ||
            field.matches(':disabled') ||
            ('isComposing' in event && event.isComposing)
        ) {
            return;
        }
        if (!this.combobox.isOpen()) {
            const type = 'inputType' in event ? event.inputType : '';
            const trailingInput =
                type === 'insertFromComposition' || type === 'insertCompositionText';
            // A final input may omit its type and report the text restored on compositionend.
            if (trailingInput || (!type && field.value === this.displayValue())) {
                field.value = this.displayValue();
                return;
            }
        }
        this.open();
        this.combobox.setSearchValue(field.value);
    }

    /**
     * Keep navigation with the IME while its candidate list is active, including platforms
     * where the keyboard event itself omits the composition flag.
     */
    protected onKeydown(event: KeyboardEvent): void {
        if (!this.composing && !(event.key === 'Tab' && this.target?.dialogId())) {
            handleComboboxKeydown(event, this.combobox, true);
        }
    }

    /**
     * Toggles the list from the arrow button without reopening it on focus.
     */
    protected toggle(event: MouseEvent): void {
        event.stopPropagation();
        this.combobox.toggleCombobox({ focus: 'input' });
    }

    /**
     * Returns focus without opening a closed picker. A projected search editor remains
     * inside its existing popup when the user clears a selection.
     */
    protected clear(event: MouseEvent): void {
        event.stopPropagation();
        this.combobox.clearSelection();
        if (this.insidePopup) {
            this.inputElement().nativeElement.focus({ preventScroll: true });
        } else {
            this.combobox.focusTrigger();
        }
    }
}

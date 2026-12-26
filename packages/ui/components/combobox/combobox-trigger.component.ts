import { UiPanelTarget } from '../../core/overlay/adaptive';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    computed,
    inject,
    input,
    viewChild,
} from '@angular/core';
import type { AfterViewInit, OnDestroy } from '@angular/core';
import { UiControlGlyphComponent } from '../../utils/control-glyph.component';
import { ChevronDown } from '@lucide/icons';
import { UiButtonComponent } from '../button';
import { cn, UiIdGenerator } from '../../utils';
import { inputButtonVariants } from '../input/input.variants';
import { UI_INPUT_DEFAULTS } from '../input/input.directive';
import type { UiInputSize } from '../input/input.types';
import { UI_COMBOBOX_CONTEXT } from './combobox.tokens';

/**
 * Button for a combobox with search inside its panel. Keeps native Enter and Space behavior and
 * passes arrows to the open list. The accessible name combines the field label with visible
 * content, including projected text. The decorative arrow rotates independently.
 * @uiPart combobox-trigger-indicator
 * @uiTokens --input-control-height --ui-input-icon-size
 */
@Component({
    selector: 'ui-combobox-trigger',
    imports: [UiButtonComponent, UiControlGlyphComponent],
    template: `
        <button
            #button
            uiButton
            type="button"
            variant="outline"
            [class]="buttonClass()"
            [id]="combobox.getRootId?.() ?? ''"
            [disabled]="combobox.isDisabled()"
            [attr.aria-labelledby]="labelledBy()"
            [attr.aria-haspopup]="modalId() ? 'dialog' : 'listbox'"
            [attr.aria-expanded]="combobox.isOpen()"
            [attr.aria-controls]="modalId() ?? ariaControls()"
            [attr.aria-describedby]="combobox.getDescribedBy?.()"
            [attr.aria-invalid]="combobox.isInvalid?.() ? 'true' : null"
            (click)="toggle()"
            (keydown)="onKeydown($event)"
        >
            @if (ariaLabel()) {
                <span [id]="labelId" class="sr-only">{{ ariaLabel() }}</span>
            }
            <span [id]="valueId" class="min-w-0 flex-1 truncate text-start">
                <ng-content>{{ combobox.getSelectedLabel() ?? combobox.getPlaceholder() }}</ng-content>
            </span>
            <svg
                data-slot="combobox-trigger-indicator"
                [uiControlGlyph]="icon"
                class="size-[var(--ui-input-icon-size,0.75rem)] opacity-50 transition-transform duration-150 motion-reduce:transition-none"
                [class.rotate-180]="combobox.isOpen()"
            />
        </button>
    `,
    styles: [':host { display: block; min-width: 0; }'],
    host: { 'data-slot': 'combobox-trigger', '[attr.aria-label]': 'null' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiComboboxTriggerComponent implements AfterViewInit, OnDestroy {
    private readonly target = inject(UiPanelTarget, { optional: true });
    protected readonly modalId = computed(() => this.target?.dialogId());
    protected readonly combobox = inject(UI_COMBOBOX_CONTEXT);
    private readonly button = viewChild.required('button', { read: ElementRef<HTMLButtonElement> });
    protected readonly icon = ChevronDown;
    private readonly id = inject(UiIdGenerator).getId('ui-combobox-trigger-');
    protected readonly labelId = `${this.id}-label`;
    protected readonly valueId = `${this.id}-value`;
    /**
     * Links the explicit field label to the button text. The accessible name stays current as the
     * value or projected `ng-content` changes.
     */
    protected readonly labelledBy = computed(
        () => this.ariaLabel() ? `${this.labelId} ${this.valueId}` : null,
    );
    protected readonly ariaControls = computed(() =>
        this.combobox.getAriaControls
            ? this.combobox.getAriaControls()
            : this.combobox.isOpen() ? this.combobox.getContentId() : null,
    );
    readonly className = input('', { alias: 'class' });
    /**
     * Sets the control size. Defaults to the nearest configured input size or `default`.
     */
    readonly size = input<UiInputSize>(
        inject(UI_INPUT_DEFAULTS, { optional: true })?.uiSize ?? 'default',
    );
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
    /**
     * Styles the trigger as a field using the shared palette. The default size follows list height
     * and explicit sizes use the Input scale. Button supplies native behavior only, leaving the
     * field's background and border independent of its variant.
     */
    protected readonly buttonClass = computed<string>(() => {
        const size = this.size();

        return inputButtonVariants({
            size,
            className: cn(
                (size === 'default' || size === 'md')
                    && '[--ui-input-control-height:var(--select-container-height,var(--input-control-height,2.5rem))]',
                this.className(),
            ),
        });
    });

    /**
     * Registers the external trigger with the positioning controller once its DOM exists.
     */
    ngAfterViewInit(): void {
        this.combobox.registerTrigger(this.button().nativeElement);
    }

    /**
     * Clears the destroyed anchor from root state.
     */
    ngOnDestroy(): void {
        this.combobox.unregisterTrigger(this.button().nativeElement);
    }

    /**
     * Opens search inside the panel or ends the active interaction.
     */
    protected toggle(): void {
        this.combobox.toggleCombobox({ focus: 'input' });
    }

    /**
     * Uses arrow keys to set the initial highlight without scrolling the page.
     */
    protected onKeydown(event: KeyboardEvent): void {
        if (
            !event.isComposing &&
            !event.altKey &&
            !event.ctrlKey &&
            !event.metaKey &&
            (event.key === 'ArrowDown' || event.key === 'ArrowUp')
        ) {
            event.preventDefault();
            this.combobox.openCombobox({
                focus: event.key === 'ArrowDown' ? 'first-active-descendant' : 'last-active-descendant',
            });
        }
    }
}

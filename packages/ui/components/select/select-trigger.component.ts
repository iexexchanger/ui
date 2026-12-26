import { UiPanelTarget } from '../../core/overlay/adaptive';
import type { AfterViewInit, ElementRef as AngularElementRef, OnDestroy } from '@angular/core';
import {
    booleanAttribute,
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    input,
    viewChild,
} from '@angular/core';
import { UiControlGlyphComponent } from '../../utils/control-glyph.component';

import { cn, UiIdGenerator } from '../../utils';
import { inputSizeVariants } from '../input/input.variants';
import { UI_INPUT_DEFAULTS } from '../input/input.directive';
import type { UiInputSize } from '../input/input.types';
import { mergeIds } from '../form/form.utils';
import { UI_SELECT_TRIGGER_ICON } from './select.icons';
import { UiSelectComponent } from './select.component';

/**
 * Implements a select-only combobox on a native button with a distinct accessible name and selected
 * value. Required and read-only states belong to the combobox. Removing the virtual panel clears
 * its listbox association even if the open model stays unchanged. An explicit or form-provided ID
 * takes precedence over the fallback generated per SSR render.
 * @uiPart select-trigger-indicator
 * @uiTokens --input-control-height --ui-input-icon-size
 */
@Component({
    selector: 'ui-select-trigger',
    imports: [UiControlGlyphComponent],
    template: `
        <button
            #button
            type="button"
            role="combobox"
            [disabled]="isDisabled()"
            [attr.id]="resolvedId()"
            [attr.aria-describedby]="describedBy()"
            [attr.aria-label]="ariaLabel()"
            [attr.aria-labelledby]="ariaLabelledBy()"
            [attr.aria-readonly]="select.readonly() ? 'true' : null"
            [attr.data-slot]="'select-trigger'"
            [attr.data-size]="size()"
            [attr.data-placeholder]="select.hasValue() ? null : ''"
            [attr.aria-invalid]="select.isInvalid() ? 'true' : null"
            [attr.aria-required]="select.required() || select.formControlState()?.required ? 'true' : null"
            [class]="buttonClasses()"
            [attr.aria-haspopup]="target.dialogId() ? 'dialog' : 'listbox'"
            [attr.aria-expanded]="select.getAriaControls() !== null"
            [attr.aria-controls]="target.dialogId() ?? select.getAriaControls()"
            [attr.aria-disabled]="isDisabled() ? 'true' : null"
            [attr.data-state]="select.isOpen() ? 'open' : 'closed'"
            [attr.data-disabled]="isDisabled() ? 'true' : null"
            (pointerdown)="select.setOpeningPointer($event)"
            (click)="onTriggerClick()"
            (keydown)="onTriggerKeydown($event)"
            (focusout)="onTriggerFocusOut()"
        >
            <span class="min-w-0 flex-1 text-start">
                <ng-content />
            </span>

            <span
                data-slot="select-trigger-indicator"
                class="flex size-4 shrink-0 items-center justify-center text-muted-foreground transition-transform duration-150 motion-reduce:transition-none"
                [class.rotate-180]="select.isOpen()"
                aria-hidden="true"
            >
                <svg [uiControlGlyph]="icon" class="size-[var(--ui-input-icon-size,0.75rem)]" />
            </span>
        </button>
    `,
    host: {
        'data-slot': 'select-trigger',
        '[attr.id]': 'null',
        '[attr.aria-label]': 'null',
        '[attr.aria-labelledby]': 'null',
        '[attr.aria-describedby]': 'null',
        '[class]': 'hostClasses()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSelectTriggerComponent implements AfterViewInit, OnDestroy {
    /**
     * Parent Select.
     */
    protected readonly target = inject(UiPanelTarget);
    protected readonly select = inject(UiSelectComponent);

    /**
     * The fallback association survives hydration and does not depend on opening the list.
     */
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-select-trigger-');

    /**
     * Native trigger button.
     */
    private readonly buttonRef = viewChild.required<AngularElementRef<HTMLButtonElement>>('button');

    /**
     * Trigger size. Defaults to the scoped input size or the standard field height.
     */
    readonly size = input<UiInputSize>(
        inject(UI_INPUT_DEFAULTS, { optional: true })?.uiSize ?? 'default',
    );

    /**
     * Associates an external label with the actual trigger button. The wrapper never duplicates an
     * ID supplied by the form adapter.
     */
    readonly id = input<string | null>(null);

    /**
     * Shares one ID between the button and the list's labeling reference. Removing an external ID
     * restores the original fallback.
     */
    protected readonly resolvedId = computed<string>(() =>
        this.select.formControlState()?.id ?? this.id() ?? this.fallbackId,
    );

    /**
     * Forwards the accessible name to the focusable button. For a visible label, prefer an ID with
     * `label[for]` or `aria-labelledby`.
     */
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
    readonly ariaLabelledBy = input<string | null>(null, { alias: 'aria-labelledby' });

    /**
     * Combines the caller's description with form adapter messages, preserving existing IDs as
     * errors appear and clear.
     */
    readonly ariaDescribedBy = input<string | null>(null, { alias: 'aria-describedby' });
    protected readonly describedBy = computed(() =>
        mergeIds(this.ariaDescribedBy(), this.select.formControlState()?.describedBy),
    );

    /**
     * Whether the field is disabled.
     */
    readonly disabled = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Additional classes for the inner button.
     */
    readonly buttonClass = input<string>('');

    /**
     * Trigger icon.
     */
    protected readonly icon = UI_SELECT_TRIGGER_ICON;

    /**
     * Static classes supplied on the host.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * The trigger normally fills the select. A standalone trigger can use the width token to fit
     * its contents, with explicit `w-*` classes taking precedence.
     */
    protected readonly hostClasses = computed<string>(() => {
        return cn('block w-[var(--ui-select-trigger-width,100%)]', this.className());
    });

    /**
     * Whether the trigger is disabled.
     */
    protected readonly isDisabled = computed<boolean>(() => {
        return this.disabled() || this.select.isSelectDisabled();
    });

    /**
     * Matches the design editor's field sizing. The default select height falls back to the shared
     * input height. Explicit compact and large sizes keep their own dimensions.
     */
    protected readonly sizeClass = computed<string>(() => {
        const size = this.size();

        return cn(
            inputSizeVariants(size),
            (size === 'default' || size === 'md')
                && '[--ui-input-control-height:var(--select-container-height,var(--input-control-height,2.5rem))]',
        );
    });

    /**
     * Styles the native button as a form field. In both themes, `--input` sets the border and
     * `--input-background` sets the fill. Hover preserves the consumer's background color. Focus
     * and error states use their own semantic tokens.
     */
    protected readonly buttonClasses = computed<string>(() => {
        return cn(
            'flex h-[var(--ui-input-control-height)] w-full min-w-0 items-center justify-between gap-1.5 rounded-[var(--field-container-radius,var(--radius-lg))] border border-input bg-input-background px-[var(--ui-input-padding-x)] py-0 text-[length:var(--ui-input-font-size)] whitespace-nowrap outline-none select-none',
            'transition-colors motion-reduce:transition-none',
            'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
            'disabled:cursor-not-allowed disabled:opacity-50 data-placeholder:text-muted-foreground',
            'aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20',
            'dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40',
            '[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4',
            '[&_ui-icon]:inline-flex [&_ui-icon]:items-center [&_ui-icon]:justify-center [&_ui-icon]:leading-none [&_ui-icon_svg[data-provider=fontawesome]:not([class*=size-])]:size-[var(--ui-input-icon-size)]!',
            this.sizeClass(),
            this.buttonClass(),
        );
    });

    /**
     * Registers the rendered button for focus management and positioning.
     */
    public ngAfterViewInit(): void {
        this.select.registerTrigger(this.buttonRef().nativeElement, this.resolvedId);
    }

    /**
     * Removes only this trigger's registration when another trigger replaces it.
     */
    public ngOnDestroy(): void {
        this.select.unregisterTrigger(this.buttonRef().nativeElement);
    }

    /**
     * Handles a click on the trigger.
     */
    protected onTriggerClick(): void {
        if (this.isDisabled()) {
            return;
        }

        this.select.toggleMenu();
    }

    /**
     * Handles keyboard input on the trigger.
     *
     * @param event Native keyboard event.
     */
    protected onTriggerKeydown(event: KeyboardEvent): void {
        this.select.onTriggerKeydown(event);
    }

    /**
     * Forwards trigger blur to the parent ControlValueAccessor.
     */
    protected onTriggerFocusOut(): void {
        this.select.onTriggerFocusOut();
    }
}

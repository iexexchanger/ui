import {NgTemplateOutlet} from '@angular/common';
import type {AfterViewInit, ElementRef as AngularElementRef, OnDestroy,} from '@angular/core';
import {booleanAttribute, ChangeDetectionStrategy, Component, computed, inject, input, viewChild,} from '@angular/core';
import { UiIconComponent } from '../../utils/icon.component';
import type { UiIcon } from '../../utils/icon';

import {cn, ownsContainerNavigation, UiIdGenerator} from '../../utils';
import {UI_ACCORDION_TRIGGER_ICON} from './accordion.icons';
import {UiAccordionItemComponent} from './accordion-item.component';
import type {
    UiAccordionIconMode,
    UiAccordionIconPosition,
    UiAccordionSize,
    UiAccordionTriggerVariant,
} from './accordion.types';

/**
 * Toggles an accordion item in the standard and FAQ layouts.
 *
 * The trigger renders the indicator automatically. Choose `chevron`, `plus-minus`, or `custom`, or
 * select `none` to hide it.
 */
@Component({
    selector: 'ui-accordion-trigger',
    imports: [
        NgTemplateOutlet,
        UiIconComponent,
    ],
    template: `
        <h3 [class]="headerClass()">
            <button
                #button
                type="button"
                [id]="triggerId()"
                [class]="buttonClass()"
                [disabled]="isDisabled()"
                [attr.aria-expanded]="isOpen() ? 'true' : 'false'"
                [attr.aria-controls]="contentId()"
                [attr.data-state]="isOpen() ? 'open' : 'closed'"
                [attr.data-disabled]="isDisabled() ? 'true' : null"
                (click)="onToggle()"
                (keydown)="onKeydown($event)"
            >
                @if (showIcon() && resolvedIconPosition() === 'left') {
                    <span [class]="iconShellClass()">
                        <ng-container [ngTemplateOutlet]="iconTemplate" />
                    </span>
                }

                <span [class]="contentClass()">
                    <ng-content />
                </span>

                @if (showIcon() && resolvedIconPosition() === 'right') {
                    <span [class]="iconShellClass()">
                        <ng-container [ngTemplateOutlet]="iconTemplate" />
                    </span>
                }
            </button>
        </h3>

        <ng-template #iconTemplate>
            @switch (resolvedIconMode()) {
                @case ('plus-minus') {
                    <span
                        [class]="plusMinusIconClass()"
                        [attr.data-state]="isOpen() ? 'open' : 'closed'"
                        aria-hidden="true"
                    ></span>
                }

                @case ('custom') {
                    @if (customIcon(); as currentIcon) {
                        <ui-icon
                            [icon]="currentIcon"
                            [class]="customIconClass()"
                        />
                    }
                }

                @case ('chevron') {
                    <ui-icon
                        [icon]="chevronIcon"
                        [class]="chevronIconClass()"
                    />
                }
            }
        </ng-template>
    `,
    styles: [`
        :host {
            display: block;
        }

        .ui-accordion-plus-minus::before,
        .ui-accordion-plus-minus::after {
            position: absolute;
            left: 50%;
            top: 50%;
            width: 0.875rem;
            height: 0.125rem;
            border-radius: 999px;
            background: currentColor;
            content: '';
            transform-origin: center;
            transform: translate(-50%, -50%);
            will-change: opacity, transform;
            transition:
                opacity 260ms ease,
                transform 360ms cubic-bezier(0.16, 1, 0.3, 1);
        }

        .ui-accordion-plus-minus::after {
            transform: translate(-50%, -50%) rotate(90deg);
        }

        .ui-accordion-plus-minus[data-state='open']::before {
            transform: translate(-50%, -50%) rotate(180deg) scaleX(0.92);
        }

        .ui-accordion-plus-minus[data-state='open']::after {
            opacity: 0;
            transform: translate(-50%, -50%) rotate(180deg) scaleX(0.18);
        }

        @media (prefers-reduced-motion: reduce) {
            .ui-accordion-plus-minus::before,
            .ui-accordion-plus-minus::after {
                transition: none !important;
            }
        }
    `],
    host: {
        'data-slot': 'accordion-trigger',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAccordionTriggerComponent implements AfterViewInit, OnDestroy {

    /**
     * The accordion item that owns this panel.
     */
    private readonly item = inject(UiAccordionItemComponent);

    /**
     * Stable ID used to register the trigger with the root accordion.
     */
    private readonly registrationId = inject(UiIdGenerator).getId('ui-accordion-trigger-registration-');

    /**
     * Controls icon visibility. Retained for compatibility with the original API.
     */
    readonly showChevron = input(true, {
        transform: booleanAttribute,
    });

    /**
     * Visual style of the trigger.
     */
    readonly variant = input<UiAccordionTriggerVariant>('inherit');

    /**
     * Size of the trigger.
     */
    readonly size = input<UiAccordionSize | null>(null);

    /**
     * Type of indicator to display.
     */
    readonly iconMode = input<UiAccordionIconMode | null>(null);

    /**
     * Custom Lucide icon or compatible Font Awesome definition.
     */
    readonly icon = input<UiIcon | null>(null);

    /**
     * Placement of the icon relative to the label.
     */
    readonly iconPosition = input<UiAccordionIconPosition | null>(null);

    /**
     * Additional classes for the button.
     */
    readonly buttonClassName = input<string>('');

    /**
     * Additional classes for the icon.
     */
    readonly iconClassName = input<string>('');

    /**
     * Reference to the native button.
     */
    private readonly buttonRef = viewChild.required<AngularElementRef<HTMLButtonElement>>('button');

    /**
     * Chevron used as the expansion indicator.
     */
    protected readonly chevronIcon = UI_ACCORDION_TRIGGER_ICON;

    /**
     * Classes supplied by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Whether the item is expanded.
     */
    protected readonly isOpen = computed<boolean>(() => {
        return this.item.getAccordion().isItemOpen(this.item.getItemValue());
    });

    /**
     * Whether the item is disabled.
     */
    protected readonly isDisabled = computed<boolean>(() => {
        return this.item.isItemDisabled();
    });

    /**
     * ID of the button that toggles this panel.
     */
    protected readonly triggerId = computed<string>(() => {
        return this.item.getTriggerId();
    });

    /**
     * ID of the panel.
     */
    protected readonly contentId = computed<string>(() => {
        return this.item.getContentId();
    });

    /**
     * Effective trigger style.
     */
    protected readonly resolvedVariant = computed<UiAccordionTriggerVariant>(() => {
        if (this.variant() !== 'inherit') {
            return this.variant();
        }

        const itemVariant = this.item.getResolvedVariant();

        if (itemVariant === 'faq' || itemVariant === 'separated') {
            return 'surface';
        }

        return 'default';
    });

    /**
     * Effective trigger size.
     */
    protected readonly resolvedSize = computed<UiAccordionSize>(() => {
        return this.size() ?? this.item.getAccordion().getSize();
    });

    /**
     * Effective icon mode.
     */
    protected readonly resolvedIconMode = computed<UiAccordionIconMode>(() => {
        if (!this.showChevron()) {
            return 'none';
        }

        const mode = this.iconMode() ?? this.item.getAccordion().getIconMode();

        if (mode === 'custom' && !this.icon()) {
            return 'chevron';
        }

        return mode;
    });

    /**
     * Effective icon position.
     */
    protected readonly resolvedIconPosition = computed<UiAccordionIconPosition>(() => {
        return this.iconPosition() ?? this.item.getAccordion().getIconPosition();
    });

    /**
     * Whether to render the indicator.
     */
    protected readonly showIcon = computed<boolean>(() => {
        return this.resolvedIconMode() !== 'none';
    });

    /**
     * Icon supplied by the caller.
     */
    protected readonly customIcon = computed<UiIcon | null>(() => {
        return this.icon();
    });

    /**
     * CSS classes for the heading.
     */
    protected readonly headerClass = computed<string>(() => {
        return cn('flex');
    });

    /**
     * CSS classes for the trigger button.
     */
    protected readonly buttonClass = computed<string>(() => {
        return cn(
            'group/ui-accordion-trigger',
            'flex flex-1 items-center justify-between gap-4 text-left outline-none',
            'focus-visible:ring-[3px] focus-visible:ring-ring/50',
            'transition-[background-color,color]',
            this.sizeClass(),
            this.variantClass(),
            'disabled:pointer-events-none disabled:opacity-50',
            this.buttonClassName(),
            this.className(),
        );
    });

    /**
     * CSS classes for the trigger content.
     */
    protected readonly contentClass = computed<string>(() => {
        return cn(
            'min-w-0 flex-1',
            'transition-colors duration-200',
        );
    });

    /**
     * Wrapper shared by all indicator types.
     */
    protected readonly iconShellClass = computed<string>(() => {
        return cn(
            'inline-flex size-6 shrink-0 items-center justify-center',
            'text-muted-foreground transition-colors duration-200',
            'group-hover/ui-accordion-trigger:text-foreground',
            this.isOpen() && 'text-foreground',
            this.iconClassName(),
        );
    });

    /**
     * Classes for the CSS plus/minus indicator.
     *
     * Two strokes form a plus when the panel is closed. On expansion, the vertical stroke fades
     * out and the other rotates into a horizontal minus.
     */
    protected readonly plusMinusIconClass = computed<string>(() => {
        return cn(
            'ui-accordion-plus-minus relative block size-6 shrink-0 transform-gpu',
        );
    });

    /**
     * Classes for the chevron.
     */
    protected readonly chevronIconClass = computed<string>(() => {
        return cn(
            'text-[14px] transform-gpu transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
            this.isOpen() ? 'rotate-180' : 'rotate-0',
        );
    });

    /**
     * Classes for the custom icon.
     */
    protected readonly customIconClass = computed<string>(() => {
        return cn(
            'text-[14px] transform-gpu transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
            this.isOpen() ? 'rotate-180' : 'rotate-0',
        );
    });

    public ngAfterViewInit(): void {
        this.item.getAccordion().registerTrigger({
            id: this.registrationId,
            value: () => this.item.getItemValue(),
            isDisabled: () => this.isDisabled(),
            focus: () => this.buttonRef().nativeElement.focus(),
            element: this.buttonRef().nativeElement,
        });
    }

    public ngOnDestroy(): void {
        this.item.getAccordion().unregisterTrigger(this.registrationId);
    }

    /**
     * Toggles the associated item.
     */
    protected onToggle(): void {
        this.item.toggle();
    }

    /**
     * Moves focus between headers on unmodified navigation keys. Leaves shortcuts and the
     * keystroke that completes IME composition to the browser.
     *
     * @param event Key press on the native header button.
     */
    protected onKeydown(event: KeyboardEvent): void {
        if (!ownsContainerNavigation(event, this.buttonRef().nativeElement)) {
            return;
        }
        switch (event.key) {
            case 'ArrowDown':
                event.preventDefault();
                this.item.getAccordion().moveFocus(this.item.getItemValue(), 'next');
                break;

            case 'ArrowUp':
                event.preventDefault();
                this.item.getAccordion().moveFocus(this.item.getItemValue(), 'prev');
                break;

            case 'Home':
                event.preventDefault();
                this.item.getAccordion().moveFocus(this.item.getItemValue(), 'first');
                break;

            case 'End':
                event.preventDefault();
                this.item.getAccordion().moveFocus(this.item.getItemValue(), 'last');
                break;
        }
    }

    /**
     * Classes for the selected size.
     */
    private sizeClass(): string {
        switch (this.resolvedSize()) {
            case 'sm':
                return 'px-4 py-3 text-sm';

            case 'lg':
                return 'px-6 py-5 text-base';

            case 'default':
            default:
                return 'px-4 py-4 text-sm';
        }
    }

    /**
     * Classes for the active variant.
     */
    private variantClass(): string {
        switch (this.resolvedVariant()) {
            case 'plain':
                return 'bg-transparent text-foreground';

            case 'ghost':
                return 'bg-transparent text-foreground hover:bg-muted/30';

            case 'surface':
            case 'faq':
                return 'w-full bg-transparent text-foreground hover:bg-muted/15';

            case 'default':
            default:
                return cn(
                    'w-full font-medium text-foreground',
                    'hover:underline hover:underline-offset-4',
                );
        }
    }
}

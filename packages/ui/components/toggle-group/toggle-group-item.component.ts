import { preventUiDefault } from '../../utils/activation';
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
import type { OnInit, OnDestroy } from '@angular/core';
import { toggleVariants } from '../toggle';
import type { UiToggleVariant } from '../toggle';
import { cn, ownsContainerNavigation } from '../../utils';
import { UiToggleGroupComponent } from './toggle-group.component';
import type { UiToggleGroupRegisteredItem } from './toggle-group.component';
import type { UiToggleGroupSize } from './toggle-group.types';

/**
 * Group buttons use the compact standalone button geometry at different sizes. Font Awesome
 * artwork stays optically smaller than its container, leaving room around the edges.
 */
const SIZE_CLASSES: Readonly<Record<UiToggleGroupSize, string>> = {
    xs: 'h-7 min-w-7 gap-1 px-2 text-xs [--ui-toggle-fa-icon-size:0.75rem]',
    sm: 'h-8 min-w-8 gap-1.5 px-3 text-sm [--ui-toggle-fa-icon-size:0.75rem]',
    default: 'h-10 min-w-10 gap-2 px-3.5 text-sm [--ui-toggle-fa-icon-size:0.875rem]',
    lg: 'h-12 min-w-12 gap-2 px-4 text-base [--ui-toggle-fa-icon-size:1rem]',
};

/**
 * Native button within a Toggle Group. The group owns selection and the tab stop. The button owns
 * its keyboard handlers and DOM reference. The browser handles Enter and Space once. Previously
 * canceled events and controls disabled by a fieldset leave focus and value unchanged, even for
 * synthetic `click` or `keydown` events.
 */
@Component({
    selector: 'ui-toggle-group-item',
    template: `
        <button
            #button
            type="button"
            [class]="buttonClass()"
            [disabled]="isDisabled()"
            [tabIndex]="group.tabIndex(value())"
            [attr.aria-label]="ariaLabelAttribute()"
            [attr.aria-pressed]="isPressed()"
            [attr.data-state]="isPressed() ? 'on' : 'off'"
            [attr.data-size]="resolvedSize()"
            [attr.data-disabled]="isDisabled() ? '' : null"
            (click)="onToggle($event)"
            (focus)="group.rememberFocus(value())"
            (keydown)="onKeydown($event)"
        >
            <ng-content />
        </button>
    `,
    styles: `
        :host {
            display: contents;
        }

        /*
         * At zero spacing, adjacent borders form a single line. Logical corners keep the join
         * intact in RTL and vertical layouts.
         */
        :host([data-connected]) button {
            border-radius: 0;
        }
        :host([data-connected][data-orientation='horizontal']:not(:first-of-type)) button {
            border-inline-start-width: 0;
        }
        :host([data-connected][data-orientation='horizontal']:first-of-type) button {
            border-start-start-radius: var(--radius-lg);
            border-end-start-radius: var(--radius-lg);
        }
        :host([data-connected][data-orientation='horizontal']:last-of-type) button {
            border-start-end-radius: var(--radius-lg);
            border-end-end-radius: var(--radius-lg);
        }
        :host([data-connected][data-orientation='vertical']:not(:first-of-type)) button {
            border-block-start-width: 0;
        }
        :host([data-connected][data-orientation='vertical']:first-of-type) button {
            border-start-start-radius: var(--radius-lg);
            border-start-end-radius: var(--radius-lg);
        }
        :host([data-connected][data-orientation='vertical']:last-of-type) button {
            border-end-start-radius: var(--radius-lg);
            border-end-end-radius: var(--radius-lg);
        }
    `,
    host: {
        'data-slot': 'toggle-group-item',
        '[attr.data-connected]': 'group.resolvedSpacing() === 0 ? "" : null',
        '[attr.data-orientation]': 'group.orientation()',
        '[attr.aria-label]': 'null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiToggleGroupItemComponent implements OnInit, OnDestroy {
    protected readonly group = inject(UiToggleGroupComponent);
    private readonly buttonRef = viewChild.required<ElementRef<HTMLButtonElement>>('button');

    /**
     * The value must be unique within the group. Reading it through a signal keeps navigation
     * current when an existing item's value changes.
     */
    readonly value = input.required<string>();
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly ariaLabelAttribute = input<string | null>(null, { alias: 'aria-label' });
    readonly variant = input<UiToggleVariant | null>(null);
    readonly size = input<UiToggleGroupSize | null>(null);
    readonly className = input('', { alias: 'class' });

    protected readonly isDisabled = computed(() => this.disabled() || this.group.isDisabled());
    protected readonly isPressed = computed(() => this.group.isPressed(this.value()));
    protected readonly resolvedSize = computed(() => this.size() ?? this.group.size());
    protected readonly buttonClass = computed(() =>
        toggleVariants({
            variant: this.variant() ?? this.group.variant(),
            size: this.resolvedSize() === 'xs' ? 'sm' : this.resolvedSize() === 'lg' ? 'lg' : 'default',
            pressed: this.isPressed(),
            className: cn(SIZE_CLASSES[this.resolvedSize()], 'relative focus-visible:z-10', this.className()),
        }),
    );
    private readonly registration: UiToggleGroupRegisteredItem = {
        value: () => this.value(),
        isDisabled: () => this.isDisabled(),
        element: () => this.buttonRef().nativeElement,
    };

    /**
     * Registers the item after input binding. Reads the button reference only during navigation,
     * after the view has mounted.
     */
    ngOnInit(): void {
        this.group.registerItem(this.registration);
    }

    /**
     * Removes the registration regardless of the latest `value` input. The group retains no
     * reference to the removed button or component.
     */
    ngOnDestroy(): void {
        this.group.unregisterItem(this.registration);
    }

    /**
     * Delegates changes to the group to keep the model and Angular Forms in sync. Native disabled
     * state accounts for an enclosing fieldset even when the component input is unchanged. A
     * previously canceled event causes no new write.
     *
     * @param event Original press on the inner button.
     */
    protected onToggle(event: MouseEvent): void {
        if (
            event.defaultPrevented ||
            this.isDisabled() ||
            this.buttonRef().nativeElement.matches(':disabled')
        ) {
            return;
        }
        this.group.toggleValue(this.value());
    }

    /**
     * Maps arrow keys to logical directions using orientation and RTL. Leaves the other axis
     * available for page scrolling and preserves browser shortcuts and the final IME keystroke. An
     * outer handler can call `preventDefault()` to keep focus in place. Synthetic events on a
     * natively disabled button never start navigation. Only a live key can cancel scrolling.
     *
     * @param event Key press on the inner button, including its current cancellation state.
     */
    protected onKeydown(event: KeyboardEvent): void {
        if (
            !ownsContainerNavigation(event, this.buttonRef().nativeElement) ||
            this.isDisabled() ||
            this.buttonRef().nativeElement.matches(':disabled')
        ) {
            return;
        }
        const vertical = this.group.orientation() === 'vertical';
        let direction: 'prev' | 'next' | 'first' | 'last';
        if (event.key === 'Home' || event.key === 'End') {
            direction = event.key === 'Home' ? 'first' : 'last';
        } else if (vertical && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            direction = event.key === 'ArrowDown' ? 'next' : 'prev';
        } else if (!vertical && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
            const forwards = (event.key === 'ArrowRight') !== this.group.isRtl();
            direction = forwards ? 'next' : 'prev';
        } else {
            return;
        }
        preventUiDefault(event);
        this.group.moveFocus(this.value(), direction);
    }
}

import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    computed,
    inject,
    input,
    model,
} from '@angular/core';
import { Info } from '@lucide/icons';

import { UiButtonComponent } from '@ui/components/button';
import { preventUiDefault } from '../../utils/activation';
import { UiIconComponent } from '../../utils/icon.component';
import { ownsContainerNavigation } from '../../utils/keyboard';
import { uiLabel } from '../../utils/locale';
import type {
    UiSegmentedControlOption,
    UiSegmentedControlValue,
} from './segmented-control.types';

/**
 * Group of mutually exclusive options with a shared selection indicator.
 *
 * Use this control for two or more choices, such as fixed or floating mode, active or archived
 * records, buying or selling, or selecting a plan.
 *
 * Each option exposes its selection through `data-state`. When space is limited, the optional
 * help icon can wrap below its label. With reduced motion enabled, the indicator moves to the
 * selected option immediately. The grid sizes its row to the wrapped content so that
 * resizing the parent also updates the button height in WebKit.
 * Canceled events, system shortcuts, and IME input retain native behavior.
 */
@Component({
    selector: 'ui-segmented-control',
    imports: [
        UiIconComponent,
        UiButtonComponent,
    ],
    template: `
        <div
            class="relative grid auto-rows-min gap-1 overflow-hidden rounded-2xl border border-border bg-muted/50 p-1"
            [style.grid-template-columns]="gridTemplateColumns()"
            role="radiogroup"
            [attr.aria-label]="localizedAriaLabel()"
        >
            @if (options().length > 0) {
                <span
                    class="pointer-events-none absolute bottom-1 start-1 top-1 z-0 rounded-xl bg-primary shadow-xs transition-[transform,opacity] duration-300 motion-reduce:duration-0 ease-[cubic-bezier(0.16,1,0.3,1)] [--ui-segment-direction:1] [&:dir(rtl)]:[--ui-segment-direction:-1]"
                    [style.width]="indicatorWidth()"
                    [style.transform]="indicatorTransform()"
                    [style.opacity]="selectedIndex() >= 0 ? 1 : 0">
                </span>
            }

            @for (option of options(); track option.value) {
                <button
                    uiButton
                    type="button"
                    variant="ghost"
                    class="relative z-10 min-h-11 flex-1 cursor-pointer rounded-xl border border-transparent px-[min(0.75rem,5%)] py-1.5 text-sm text-muted-foreground shadow-none transition-colors duration-200 hover:bg-transparent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 data-[state=checked]:text-primary-foreground"
                    [attr.data-state]="isSelected(option) ? 'checked' : 'unchecked'"
                    role="radio"
                    [attr.aria-checked]="isSelected(option)"
                    [disabled]="option.disabled ?? false"
                    [attr.tabindex]="tabIndex(option)"
                    [attr.aria-description]="option.tooltip || null"
                    [attr.title]="option.tooltip || null"
                    (keydown)="onKeydown($event, option)"
                    (click)="selectOption(option)"
                >
                    <span class="inline-flex max-w-full flex-wrap items-center justify-center gap-x-1.5 gap-y-1 font-medium leading-none">
                        <span>{{ option.label }}</span>

                        @if (option.tooltip) {
                            <ui-icon [icon]="infoIcon" aria-hidden="true" class="text-sm" />
                        }
                    </span>
                </button>
            }
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSegmentedControlComponent {
    private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    /**
     * List of options.
     */
    readonly options = input<ReadonlyArray<UiSegmentedControlOption>>([]);

    /**
     * Selected value, or `null` if nothing is selected.
     */
    readonly value = model<UiSegmentedControlValue | null>(null);

    /**
     * Localized accessible name for the group. Callers can supply a more specific label that
     * explains the choice.
     */
    readonly ariaLabel = input<string>($localize`:@@ui.segmentedControl.ariaLabel:Выбор варианта`);
    protected readonly localizedAriaLabel = uiLabel(this.ariaLabel, 'ui.segmentedControl.ariaLabel', 'Choose an option');

    /**
     * One equal-width column per option.
     */
    protected readonly gridTemplateColumns = computed(() => {
        const count = Math.max(this.options().length, 1);

        return `repeat(${count}, minmax(0, 1fr))`;
    });

    /**
     * Index of the selected option.
     */
    protected readonly selectedIndex = computed(() => {
        const currentValue = this.value();

        return this.options().findIndex((option) => option.value === currentValue);
    });

    /**
     * Width of the active indicator.
     *
     * The calculation accounts for `p-1` on the container (0.25rem on each side) and `gap-1`
     * between columns (0.25rem).
     */
    protected readonly indicatorWidth = computed(() => {
        const count = Math.max(this.options().length, 1);
        const gaps = Math.max(count - 1, 0);

        return `calc((100% - 0.5rem - ${gaps} * 0.25rem) / ${count})`;
    });

    /**
     * Offset from the logical start of the group. Match the resolved direction of the
     * indicator so a local language change overrides the surrounding page direction.
     */
    protected readonly indicatorTransform = computed(() => {
        const index = Math.max(this.selectedIndex(), 0);

        return `translateX(calc(var(--ui-segment-direction) * ${index} * (100% + 0.25rem)))`;
    });

    /**
     * Checks whether the option is selected.
     */
    protected isSelected(option: UiSegmentedControlOption): boolean {
        return this.value() === option.value;
    }

    /** Computes enabled options once per list change. */
    private readonly enabledOptions = computed(() => this.options().filter((option) => !option.disabled));
    private readonly tabStopOption = computed(() => {
        const enabled = this.enabledOptions();
        return enabled.find((option) => option.value === this.value()) ?? enabled[0] ?? null;
    });

    /** Maintains a single tab stop even before the user makes a selection. */
    protected tabIndex(option: UiSegmentedControlOption): 0 | -1 {
        return this.tabStopOption() === option ? 0 : -1;
    }

    /**
     * Reads direction from the typed root element without casting `currentTarget` to
     * `HTMLButtonElement`. Horizontal arrows follow text direction. Vertical arrows retain
     * their usual order. Canceled events and modified shortcuts preserve both selection and
     * focus. Arrow navigation updates the selected segment even when Angular delivers the
     * key after the browser has finished dispatching it.
     */
    protected onKeydown(
        event: KeyboardEvent,
        option: UiSegmentedControlOption,
    ): void {
        if (!ownsContainerNavigation(event, this.hostElement)) {
            return;
        }
        const enabled = this.enabledOptions();
        if (option.disabled || enabled.length === 0) {
            return;
        }

        const currentIndex = enabled.indexOf(option);
        const view = this.hostElement.ownerDocument.defaultView;
        const rtl = view?.getComputedStyle(this.hostElement).direction === 'rtl';
        let nextIndex: number;
        switch (event.key) {
            case 'Home':
                nextIndex = 0;
                break;
            case 'End':
                nextIndex = enabled.length - 1;
                break;
            case 'ArrowUp':
                nextIndex = currentIndex - 1;
                break;
            case 'ArrowDown':
                nextIndex = currentIndex + 1;
                break;
            case 'ArrowLeft':
                nextIndex = currentIndex + (rtl ? 1 : -1);
                break;
            case 'ArrowRight':
                nextIndex = currentIndex + (rtl ? -1 : 1);
                break;
            default:
                return;
        }

        const next = enabled[(nextIndex + enabled.length) % enabled.length];
        if (!next) {
            return;
        }

        preventUiDefault(event);
        this.selectOption(next);
        const buttons = this.hostElement.querySelectorAll<HTMLButtonElement>('button[role="radio"]');
        buttons[this.options().indexOf(next)]?.focus();
    }

    protected selectOption(option: UiSegmentedControlOption): void {
        if (option.disabled) {
            return;
        }

        if (this.value() === option.value) {
            return;
        }

        this.value.set(option.value);
    }

    /**
     * Tooltip icon.
     */
    protected readonly infoIcon = Info;
}

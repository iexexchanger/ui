import { isUiReplay, preventUiDefault } from '../../utils/activation';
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

import { cn, ownsContainerNavigation } from '../../utils';
import { UiStepperComponent } from './stepper.component';
import { UiStepperItemComponent } from './stepper-item.component';

/**
 * Step button with an accessible tab stop and keyboard navigation. Its parent item owns the focus
 * callback, so renumbering preserves it. Horizontal arrows follow the container's current text
 * direction. IME composition, modified keystrokes, and canceled events leave the step unchanged.
 *
 * The indicator has its own slot. The title and description can share the text area without a
 * wrapper. External labels remain associated through `aria-labelledby` and `aria-describedby` on
 * the native button.
 */
@Component({
    selector: 'ui-stepper-trigger',
    template: `
        <button
            #button
            type="button"
            [disabled]="isDisabled()"
            [attr.data-state]="state()"
            [attr.data-orientation]="stepper.orientation()"
            [attr.aria-labelledby]="item.title()?.labelId ?? null"
            [attr.aria-describedby]="item.description()?.labelId ?? null"
            [attr.aria-current]="state() === 'active' ? 'step' : null"
            [attr.aria-disabled]="isDisabled() ? 'true' : null"
            [attr.tabindex]="stepper.getStepTabIndex(itemStep())"
            [class]="buttonClass()"
            (focus)="stepper.onStepFocus(itemStep())"
            (click)="onClick()"
            (keydown)="onKeydown($event)"
        >
            <ng-content select="ui-stepper-indicator" />
            <span
                [class.sr-only]="stepper.compact() && state() !== 'active' && !!item.title()"
                class="min-w-0 self-center [overflow-wrap:anywhere] empty:hidden"
            >
                <ng-content />
            </span>
        </button>
    `,
    styles: [
        `
            :host {
                display: inline-flex;
                min-width: 0;
                max-width: 100%;
            }
        `,
    ],
    host: {
        'data-slot': 'stepper-trigger',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiStepperTriggerComponent implements AfterViewInit, OnDestroy {
    private releaseFocusCallback: (() => void) | null = null;
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    /**
     * Uses the shared rules for changing steps and moving between available buttons.
     */
    protected readonly stepper = inject(UiStepperComponent);

    /**
     * The parent item.
     */
    protected readonly item = inject(UiStepperItemComponent);
    protected readonly itemStep = this.item.step;

    /**
     * The button becomes available once the view initializes.
     */
    private readonly buttonRef = viewChild.required<ElementRef<HTMLButtonElement>>('button');

    /**
     * Reads state from the owning step so keyboard access and visual availability stay consistent
     * as the model or registration order changes.
     */
    protected readonly state = this.item.state;
    protected readonly isDisabled = this.item.unavailable;

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Places labels below or beside the indicator. The indicator's starting position stays fixed
     * even for multiline descriptions.
     */
    protected readonly buttonClass = computed<string>(() => {
        return cn(
            'inline-flex min-h-(--stepper-size) min-w-0 max-w-full rounded-lg whitespace-normal outline-hidden',
            this.stepper.orientation() === 'horizontal'
                ? 'flex-col items-center gap-2 px-1 text-center'
                : 'items-start gap-3 text-start',
            'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
            'cursor-pointer disabled:pointer-events-none disabled:opacity-60',
            this.className(),
        );
    });

    /**
     * Registers the mounted button with its item without tying the callback to the step number.
     */
    public ngAfterViewInit(): void {
        const button = this.buttonRef().nativeElement;
        this.releaseFocusCallback = this.item.registerTriggerFocus(() => button.focus());
    }

    /**
     * Releases the destroyed button while keeping the step registered.
     */
    public ngOnDestroy(): void {
        this.releaseFocusCallback?.();
    }

    /**
     * Navigates to the step.
     */
    protected onClick(): void {
        this.stepper.goToStep(this.item.step());
    }

    /**
     * Handles focus movement and activation only for unmodified, uncanceled keystrokes. Horizontal
     * navigation follows RTL. Shortcuts and the final IME keystroke preserve the selection and
     * focus. Let the native click activate a step when a browser has already processed Enter
     * or Space before hydration.
     *
     * @param event Key press on the native step button.
     */
    protected onKeydown(event: KeyboardEvent): void {
        if (this.isDisabled() || !ownsContainerNavigation(event, this.buttonRef().nativeElement)) {
            return;
        }
        const orientation = this.stepper.orientation();

        switch (event.key) {
            case 'ArrowRight':
            case 'ArrowLeft':
                if (orientation === 'horizontal') {
                    preventUiDefault(event);
                    const forward = event.key === (this.isRtl() ? 'ArrowLeft' : 'ArrowRight');
                    this.stepper.focusRelativeStep(this.item.step(), forward ? 'next' : 'prev');
                }
                return;

            case 'ArrowDown':
                if (orientation === 'vertical') {
                    preventUiDefault(event);
                    this.stepper.focusRelativeStep(this.item.step(), 'next');
                }
                return;

            case 'ArrowUp':
                if (orientation === 'vertical') {
                    preventUiDefault(event);
                    this.stepper.focusRelativeStep(this.item.step(), 'prev');
                }
                return;

            case 'Home':
                preventUiDefault(event);
                this.stepper.focusRelativeStep(this.item.step(), 'first');
                return;

            case 'End':
                preventUiDefault(event);
                this.stepper.focusRelativeStep(this.item.step(), 'last');
                return;

            case 'Enter':
            case ' ':
                if (isUiReplay(event)) return;
                preventUiDefault(event);
                this.stepper.goToStep(this.item.step());
                return;

            default:
                return;
        }
    }

    /**
     * Reads the effective direction only for a browser key press. CSS takes precedence. When
     * computed inheritance is unavailable, the closest `dir` provides a fallback that tracks
     * container direction changes.
     *
     * @returns Whether the text runs right to left.
     */
    private isRtl(): boolean {
        const computedDirection = this.element.ownerDocument.defaultView?.getComputedStyle(
            this.element,
        ).direction;
        const direction = computedDirection || this.element.closest('[dir]')?.getAttribute('dir');
        return direction === 'rtl';
    }
}

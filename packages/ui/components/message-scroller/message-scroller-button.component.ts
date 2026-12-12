import { NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    booleanAttribute,
    computed,
    inject,
    input,
} from '@angular/core';
import { UiIconComponent } from '../../utils/icon.component';
import { ArrowDown } from '@lucide/icons';
import { buttonVariants, type UiButtonSize, type UiButtonVariant } from '../button';
import { cn } from '../../utils';
import { UiMessageScrollerController } from './message-scroller-controller.service';
import type { UiMessageScrollerDirection } from './message-scroller.types';

/**
 * Floating button that jumps to either end of message history. Hidden buttons leave the tab order
 * and accessibility tree. The native selector uses the host button and the legacy wrapper contains
 * a single button. Only opacity and transforms animate, keeping the message layout stable.
 */
@Component({
    selector: 'ui-message-scroller-button, button[uiMessageScrollerButton]',
    imports: [NgTemplateOutlet, UiIconComponent],
    template: `
        @if (nativeButton) {
            <ng-container [ngTemplateOutlet]="content" />
        } @else {
            <button
                type="button"
                [class]="buttonClasses()"
                [disabled]="disabled()"
                [attr.tabindex]="active() ? 0 : -1"
                [attr.aria-label]="label()"
                (click)="activate()"
            >
                <ng-container [ngTemplateOutlet]="content" />
            </button>
        }
        <ng-template #content>
            <ng-content>
                <ui-icon [icon]="arrowIcon" aria-hidden="true" [class.rotate-180]="direction() === 'start'" />
            </ng-content>
        </ng-template>
    `,
    host: {
        'data-slot': 'message-scroller-button',
        '[attr.data-direction]': 'direction()',
        '[attr.data-active]': 'active() ? "true" : "false"',
        '[attr.data-variant]': 'variant()',
        '[attr.data-size]': 'size()',
        '[attr.aria-hidden]': 'active() ? null : "true"',
        '[attr.inert]': 'active() ? null : ""',
        '[attr.type]': 'nativeButton ? "button" : null',
        '[attr.disabled]': 'nativeButton && disabled() ? "" : null',
        '[attr.tabindex]': 'nativeButton ? (active() ? 0 : -1) : null',
        '[attr.aria-label]': 'nativeButton ? label() : null',
        '[class]': 'hostClasses()',
        '(click)': 'onHostClick()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMessageScrollerButtonComponent {
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly controller = inject(UiMessageScrollerController);
    protected readonly nativeButton = this.element.tagName === 'BUTTON';
    protected readonly arrowIcon = ArrowDown;

    /**
     * Determines the button's position and accessible label.
     */
    readonly direction = input<UiMessageScrollerDirection>('end');

    /**
     * The controller disables smooth scrolling when the system requests reduced motion.
     */
    readonly behavior = input<ScrollBehavior>('smooth');

    /**
     * Uses the library's shared button variants for color and size.
     */
    readonly variant = input<UiButtonVariant>('secondary');
    readonly size = input<UiButtonSize>('icon-sm');

    /**
     * Explicitly disables the button independently of whether the history edge is visible.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Overrides the default localized label, including for custom icons.
     */
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Derives visibility from direction without subscribing to messages or their text.
     */
    protected readonly active = computed(() => this.controller.scrollable()[this.direction()]);
    protected readonly label = computed(
        () =>
            this.ariaLabel() ?? (this.direction() === 'end' ? $localize`:@@ui.messageScroller.end:К последнему сообщению` : $localize`:@@ui.messageScroller.start:К началу истории`),
    );
    protected readonly buttonClasses = computed(() => {
        return cn(
            buttonVariants({ variant: this.variant(), size: this.size() }),
            'border-border bg-background text-foreground hover:bg-muted',
        );
    });
    protected readonly hostClasses = computed(() => {
        return cn(
            this.nativeButton ? this.buttonClasses() : 'inline-flex',
            'absolute start-1/2 -translate-x-1/2 rtl:translate-x-1/2',
            'transition-[translate,scale,opacity] duration-200 motion-reduce:transition-none',
            'data-[active=false]:pointer-events-none data-[active=false]:scale-95 data-[active=false]:opacity-0 data-[active=false]:duration-400 data-[active=false]:ease-[cubic-bezier(0.7,0,0.84,0)]',
            'data-[active=true]:translate-y-0 data-[active=true]:scale-100 data-[active=true]:opacity-100 data-[active=true]:ease-[cubic-bezier(0.23,1,0.32,1)]',
            'data-[direction=end]:bottom-4 data-[direction=end]:data-[active=false]:translate-y-full',
            'data-[direction=start]:top-4 data-[direction=start]:data-[active=false]:-translate-y-full',
            this.className(),
        );
    });

    /**
     * Handles clicks only on a native button host. The wrapper's inner button already handles its
     * own click, so bubbling must not trigger a second jump.
     */
    protected onHostClick(): void {
        if (this.nativeButton) {
            this.activate();
        }
    }

    /**
     * Scrolls to the chosen edge and keeps focus accessible when the button disappears.
     */
    protected activate(): void {
        if (this.disabled() || !this.active()) {
            return;
        }
        if (this.direction() === 'start') {
            this.controller.scrollToStart({ behavior: this.behavior() });
        } else {
            this.controller.scrollToEnd({ behavior: this.behavior() });
        }
        this.controller.focusViewport();
    }
}

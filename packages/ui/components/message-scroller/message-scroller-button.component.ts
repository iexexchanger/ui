import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    Renderer2,
    booleanAttribute,
    computed,
    inject,
    input,
} from '@angular/core';
import type { AfterViewInit } from '@angular/core';
import { EventPhase } from '@angular/core/primitives/event-dispatch';
import { bindUiAction } from '../../utils/activation';
import { UiIconComponent } from '../../utils/icon.component';
import { ArrowDown } from '@lucide/icons';
import { buttonVariants, type UiButtonSize, type UiButtonVariant } from '../button';
import { cn } from '../../utils';
import { UiMessageScrollerController } from './message-scroller-controller.service';
import type { UiMessageScrollerDirection } from './message-scroller.types';

/**
 * Floating button that jumps to either end of message history. Hidden buttons leave the tab order
 * and accessibility tree. Only opacity and transforms animate, keeping the message layout stable.
 */
@Component({
    selector: 'button[uiMessageScrollerButton]',
    imports: [UiIconComponent],
    template: `
        <ng-content>
            <ui-icon [icon]="arrowIcon" aria-hidden="true" [class.rotate-180]="direction() === 'start'" />
        </ng-content>
    `,
    host: {
        'data-slot': 'message-scroller-button',
        '[attr.data-direction]': 'direction()',
        '[attr.data-active]': 'active() ? "true" : "false"',
        '[attr.data-variant]': 'variant()',
        '[attr.data-size]': 'size()',
        '[attr.aria-hidden]': 'active() ? null : "true"',
        '[attr.inert]': 'active() ? null : ""',
        '[attr.type]': '"button"',
        '[attr.disabled]': 'disabled() ? "" : null',
        '[attr.tabindex]': 'active() ? 0 : -1',
        '[attr.aria-label]': 'label()',
        '[class]': 'hostClasses()',
        '(click)': 'onReplayClick($event)',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMessageScrollerButtonComponent implements AfterViewInit {
    private readonly controller = inject(UiMessageScrollerController);
    private readonly element = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
    private readonly renderer = inject(Renderer2);
    private readonly destroyRef = inject(DestroyRef);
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
            this.buttonClasses(),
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
     * Installs the native listener after Angular template listeners so a consumer can
     * cancel a click before it changes the reading position.
     */
    ngAfterViewInit(): void {
        bindUiAction(
            this.element,
            this.renderer,
            this.destroyRef,
            false,
            () => this.activationBlocked(),
            () => this.activate(),
        );
    }

    /**
     * Angular only replays declarative events. Allow template listeners to cancel the
     * replay before applying it, and leave ordinary clicks to the native listener.
     */
    protected onReplayClick(event: MouseEvent): void {
        if (event.eventPhase !== EventPhase.REPLAY || this.activationBlocked()) {
            return;
        }
        queueMicrotask(() => {
            if (!this.destroyRef.destroyed && !event.defaultPrevented && !this.activationBlocked()) {
                this.activate();
            }
        });
    }

    /**
     * Includes inherited fieldset restrictions, even for synthetic and replayed clicks.
     */
    private activationBlocked(): boolean {
        return this.disabled() || !this.active() || this.element.matches(':disabled');
    }

    /**
     * Scrolls to the chosen edge and moves focus into the reading area before the button hides.
     */
    private activate(): void {
        if (this.direction() === 'start') {
            this.controller.scrollToStart({ behavior: this.behavior() });
        } else {
            this.controller.scrollToEnd({ behavior: this.behavior() });
        }
        this.controller.focusViewport();
    }
}

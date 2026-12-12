import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
    DestroyRef,
    ElementRef,
    afterNextRender,
    booleanAttribute,
    effect,
    inject,
} from '@angular/core';
import { UiMessageScrollerController } from './message-scroller-controller.service';
import { cn } from '../../utils';

/**
 * Creates the conversation's single native scroll container. Preserves browser keyboard, selection,
 * and touch behavior. Reserving scrollbar space prevents horizontal text shifts as messages arrive.
 * The viewport accepts focus for keyboard reading.
 */
@Component({
    selector: 'ui-message-scroller-viewport, [uiMessageScrollerViewport]',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                scrollbar-width: thin;
                scrollbar-gutter: stable;
            }
            :host[data-autoscrolling] {
                scrollbar-color: transparent transparent;
            }
            /**
             * A bottom fade hints at more messages. In browsers with scroll timelines, it recedes
             * over the last 96 px of scrolling. Otherwise the fade disappears at the actual end of
             * history.
             */
            @property --ui-message-scroller-fade {
                syntax: '<length-percentage>';
                inherits: false;
                initial-value: 0px;
            }
            :host[data-scrollable~='end'] {
                --ui-message-scroller-fade: var(--ui-message-scroller-fade-size, min(12%, 40px));
                mask-image: linear-gradient(
                    to bottom,
                    #000 0,
                    #000 calc(100% - var(--ui-message-scroller-fade)),
                    transparent 100%
                );
            }
            @supports (animation-timeline: scroll()) {
                :host[data-scrollable~='end'] {
                    animation: ui-message-scroller-fade-out 1ms ease-in-out both;
                    animation-timeline: scroll(self y);
                    animation-range: calc(100% - 96px) 100%;
                }
                @keyframes ui-message-scroller-fade-out {
                    from {
                        --ui-message-scroller-fade: var(--ui-message-scroller-fade-size, min(12%, 40px));
                    }
                    to {
                        --ui-message-scroller-fade: 0px;
                    }
                }
            }
            @media (prefers-reduced-motion: reduce) {
                :host[data-scrollable~='end'] {
                    animation: none;
                    mask-image: none;
                }
            }
            :host:focus-visible {
                outline: 2px solid var(--ring);
                outline-offset: -2px;
            }
        `,
    ],
    host: {
        'data-slot': 'message-scroller-viewport',
        '[class]': 'hostClasses()',
        tabindex: '0',
        '[attr.data-scrollable]': 'controller.scrollableAttribute()',
        '[attr.data-autoscrolling]': 'controller.autoscrolling() ? "" : null',
        '[attr.data-pending-scroll]': 'controller.pendingScroll() ? "" : null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMessageScrollerViewportComponent {
    /**
     * Applies custom classes after the defaults so callers can override spacing and sizing.
     */
    readonly className = input<string>('', { alias: 'class' });
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly destroyRef = inject(DestroyRef);
    protected readonly controller = inject(UiMessageScrollerController);

    /**
     * Preserves the visible row when older messages are prepended. Disable when the application
     * deliberately replaces the entire conversation.
     */
    readonly preserveScrollOnPrepend = input(true, { transform: booleanAttribute });

    /**
     * Connects the DOM after browser rendering and releases it on destruction. SSR preserves the
     * markup without measuring height.
     */
    constructor() {
        effect(() => this.controller.setPreserveScrollOnPrepend(this.preserveScrollOnPrepend()));
        afterNextRender(() => {
            this.destroyRef.onDestroy(this.controller.attachViewport(this.element));
        });
    }
    /**
     * Recomputes classes when inputs change and resolves utility conflicts in favor of the
     * application's explicit styles.
     */
    protected readonly hostClasses = computed(() => {
        return cn(
            'block size-full min-h-0 min-w-0 overflow-y-auto overscroll-contain [contain:content] data-pending-scroll:invisible',
            this.className(),
        );
    });
}

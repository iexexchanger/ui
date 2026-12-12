import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
    DestroyRef,
    ElementRef,
    afterNextRender,
    inject,
    viewChild,
} from '@angular/core';
import { UiMessageScrollerController } from './message-scroller-controller.service';
import { cn } from '../../utils';

/**
 * Groups messages in an accessible log and adds a spacer to anchor a short new exchange. The spacer
 * is hidden from screen readers. `aria-relevant="additions"` avoids announcing every streamed
 * fragment. Applications may override the role and ARIA attributes.
 */
@Component({
    selector: 'ui-message-scroller-content, [uiMessageScrollerContent]',
    template: `
        <ng-content />
        <div
            #spacer
            data-slot="message-scroller-spacer"
            aria-hidden="true"
            hidden
            class="pointer-events-none shrink-0 [overflow-anchor:none]"
            [class]="spacerClassName()"
        ></div>
    `,
    styles: [``],
    host: {
        'data-slot': 'message-scroller-content',
        '[class]': 'hostClasses()',
        role: 'log',
        'aria-relevant': 'additions',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMessageScrollerContentComponent {
    /**
     * Applies custom classes after the defaults so callers can override spacing and sizing.
     */
    readonly className = input<string>('', { alias: 'class' });
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly controller = inject(UiMessageScrollerController);
    private readonly destroyRef = inject(DestroyRef);
    private readonly spacer = viewChild.required<ElementRef<HTMLElement>>('spacer');

    /**
     * Styles the spacer, for example its background. The controller owns its height to keep
     * anchoring accurate.
     */
    readonly spacerClassName = input<string>('');

    /**
     * Registers the internal spacer after view creation and stops observing it when content
     * disappears, even if the provider stays mounted.
     */
    constructor() {
        afterNextRender(() => {
            this.destroyRef.onDestroy(
                this.controller.attachContent(this.element, this.spacer().nativeElement),
            );
        });
    }
    /**
     * Recomputes classes when inputs change and resolves utility conflicts in favor of the
     * application's explicit styles.
     */
    protected readonly hostClasses = computed(() => {
        return cn('flex h-max min-h-full min-w-0 flex-col gap-8', this.className());
    });
}

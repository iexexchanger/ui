import { isPlatformBrowser } from '@angular/common';
import {
    DestroyRef,
    Directive,
    ElementRef,
    PLATFORM_ID,
    Renderer2,
    booleanAttribute,
    computed,
    inject,
    input,
} from '@angular/core';
import { cn } from '../../utils';
import { optionalTabIndex } from '../../utils/focus';
import { UiAttachmentComponent } from './attachment.component';

/**
 * Normalizes `tabIndex` using native coercion rules. An absent binding preserves the static
 * attribute. Explicit `null` restores the browser's default tab order.
 *
 * @param value Static attribute or bound input value.
 * @returns The resolved index or a marker for static or native ordering.
 */
function optionalAttachmentTabIndex(value: unknown): number | null | undefined {
    return value === undefined ? undefined : optionalTabIndex(value);
}

/**
 * Extends a native link or button across the card while keeping nested actions independent. The
 * application controls `href`, `download`, `target`, and click handling. Buttons never submit
 * forms. Disabling blocks navigation and focus. Reenabling restores the latest bound `tabIndex` or
 * the original static attribute.
 */
@Directive({
    selector: 'a[uiAttachmentTrigger], button[uiAttachmentTrigger]',
    host: {
        'data-slot': 'attachment-trigger',
        '[attr.type]': 'isButton ? "button" : type()',
        '[attr.disabled]': 'isButton && isDisabled() ? "" : null',
        '[attr.aria-disabled]': 'isDisabled() ? "true" : null',
        '[attr.tabindex]': 'resolvedTabIndex()',
        '[class]': 'hostClass()',
    },
})
export class UiAttachmentTriggerDirective {
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly attachment = inject(UiAttachmentComponent, { optional: true });
    protected readonly isButton = this.element.tagName.toLowerCase() === 'button';
    protected readonly initialTabIndex = this.element.getAttribute('tabindex');
    /** Adds a local disabled state to the card's disabled state. */
    readonly disabled = input(false, { transform: booleanAttribute });
    /** MIME type for links. Buttons always use `type="button"`. */
    readonly type = input<string | null>(null);
    /**
     * Preserves native focus order, including roving `tabIndex=-1`. Disabled controls leave the tab
     * order temporarily and use the latest binding when reenabled. Explicit `null` restores native
     * order.
     */
    readonly tabIndex = input<number | null | undefined, unknown>(undefined, {
        transform: optionalAttachmentTabIndex,
    });
    /** Extra classes that preserve native navigation and a visible focus ring. */
    readonly className = input('', { alias: 'class' });
    protected readonly isDisabled = computed(
        () => this.disabled() || this.attachment?.disabled() === true,
    );
    protected readonly resolvedTabIndex = computed<number | string | null>(() => {
        if (this.isDisabled()) {
            return -1;
        }
        const tabIndex = this.tabIndex();
        return tabIndex === undefined ? this.initialTabIndex : tabIndex;
    });
    protected readonly hostClass = computed(() =>
        cn(
            'absolute inset-0 z-0 rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-ring',
            this.className(),
        ),
    );

    /**
     * Intercepts disabled click and auxclick events before RouterLink or application handlers run.
     * `preventDefault` alone cannot block programmatic routing. Enabled links retain normal browser
     * behavior.
     */
    constructor() {
        const browser = isPlatformBrowser(inject(PLATFORM_ID));
        if (!browser) return;
        const renderer = inject(Renderer2);
        const releases = ['click', 'auxclick'].map((eventName) =>
            renderer.listen(
                this.element,
                eventName,
                (event: Event): void => {
                    if (this.isDisabled()) {
                        event.preventDefault();
                        event.stopImmediatePropagation();
                    }
                },
                { capture: true },
            ),
        );
        inject(DestroyRef).onDestroy(() => {
            for (const release of releases) release();
        });
    }
}

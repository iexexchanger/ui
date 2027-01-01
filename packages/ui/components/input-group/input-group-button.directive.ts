import {
    DestroyRef,
    Directive,
    ElementRef,
    HostAttributeToken,
    Renderer2,
    booleanAttribute,
    computed,
    inject,
    input,
} from '@angular/core';

import { optionalTabIndex } from '../../utils/focus';
import type { UiButtonVariant } from '../button';
import type { UiInputGroupButtonSize } from './input-group.types';
import { inputGroupButtonVariants } from './input-group.variants';

/**
 * Compact native button or styled link within an input group.
 *
 * Defaults to `ghost`, the group size, and `type="button"`. The browser handles Enter, Space, form
 * submission, and navigation. Disabled controls intercept events before caller handlers, including
 * programmatic `click` and `auxclick` events.
 */
@Directive({
    selector: 'button[uiInputGroupButton], a[uiInputGroupButton]',
    host: {
        'data-input-group-button': '',
        '[attr.data-variant]': 'variant()',
        '[attr.data-size]': 'size()',
        '[attr.data-disabled]': 'disabled() ? "" : null',
        '[attr.type]': 'isNativeButton ? type() : null',
        '[attr.disabled]': 'isNativeButton && disabled() ? "" : null',
        '[attr.aria-disabled]': '!isNativeButton && disabled() ? "true" : null',
        '[attr.tabindex]': 'resolvedTabIndex()',
        '[class]': 'hostClasses()',
    },
})
export class UiInputGroupButtonDirective {
    private readonly element =
        inject<ElementRef<HTMLButtonElement | HTMLAnchorElement>>(ElementRef).nativeElement;
    private readonly renderer = inject(Renderer2);
    private readonly destroyRef = inject(DestroyRef);
    private readonly declaredTabIndex = optionalTabIndex(
        inject(new HostAttributeToken('tabindex'), { optional: true }),
    );
    protected readonly isNativeButton = this.element.tagName.toLowerCase() === 'button';

    /**
     * Caller classes can override the compact dimensions. Color states come from the shared Button
     * style factory.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Native button type. Form submission requires an explicit `type="submit"`. Links omit the
     * `type` attribute.
     */
    readonly type = input<'button' | 'submit' | 'reset'>('button');

    /**
     * One of the six shared Button color variants. Defaults to `ghost`. The variant leaves size
     * and focus order unchanged.
     */
    readonly variant = input<UiButtonVariant>('ghost');

    /**
     * `default` and `icon` inherit the group size. `xs` and `sm` set minimum heights of 24 and 32 px.
     * A larger Button density token takes precedence. Text actions grow to fit wrapped labels.
     * Give square buttons an accessible name with `aria-label` or visually hidden text.
     */
    readonly size = input<UiInputGroupButtonSize>('default');

    /**
     * Blocks activation and removes the element from the tab order. A native button also respects
     * a disabled parent fieldset.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Optional tab order restored when the button is enabled again. Omitting the binding preserves
     * the static `tabindex` from the template.
     */
    readonly tabIndex = input<number | null | undefined, unknown>(undefined, { transform: optionalTabIndex });

    /**
     * Excludes the control from the tab order only while disabled. Enabling it restores the
     * original native order.
     */
    protected readonly resolvedTabIndex = computed<number | null>(() => {
        if (this.disabled()) {
            return -1;
        }
        return this.tabIndex() === undefined ? this.declaredTabIndex : (this.tabIndex() ?? null);
    });

    /**
     * Recomputes classes only on input changes without measuring the DOM. Font Awesome icons use
     * the same compact optical size as a standard Button.
     */
    protected readonly hostClasses = computed<string>(() => {
        return inputGroupButtonVariants({
            variant: this.variant(),
            size: this.size(),
            disabled: this.disabled(),
            className: this.className(),
        });
    });

    /**
     * Intercepts disabled actions before Angular's shared bubbling handlers run. Destroying the
     * directive removes all listeners. No timers are needed.
     */
    constructor() {
        for (const eventName of ['click', 'auxclick'] as const) {
            this.destroyRef.onDestroy(
                this.renderer.listen(
                    this.element,
                    eventName,
                    (event: Event): void => {
                        if (this.disabled() || this.element.matches(':disabled')) {
                            event.preventDefault();
                            event.stopImmediatePropagation();
                        }
                    },
                    { capture: true },
                ),
            );
        }
    }
}

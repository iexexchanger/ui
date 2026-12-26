import { inspectSetting } from '../../utils/inspection';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    HostAttributeToken,
    Renderer2,
    booleanAttribute,
    computed,
    inject,
    input,
    linkedSignal,
} from '@angular/core';
import type { AfterViewInit } from '@angular/core';

import { optionalTabIndex } from '../../utils/focus';
import { UI_BUTTON_DEFAULTS } from './button.defaults';
import { buttonVariants } from './button.variants';
import type { UiButtonSize, UiButtonVariant } from './button.types';

/**
 * Styles a native button, a link, or an accessible button on a `div` or `span`. Buttons default to
 * non-submitting behavior. Links keep their native role. Custom elements get the button role and
 * support Enter and Space.
 * @uiTokens --control-height --control-height-sm --control-height-lg
 * @uiTokens --primary-button-bg-color --primary-button-text-color --primary-button-hover-bg-color
 */
@Component({
    selector: 'button[uiButton], a[uiButton], div[uiButton], span[uiButton]',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'button',
        '[attr.data-variant]': 'variant()',
        '[attr.data-size]': 'size()',
        '[attr.data-disabled]': 'disabled() ? "" : null',
        '[attr.data-active]': 'keyboardPressed() && !disabled() ? "" : null',
        '[attr.type]': 'isNativeButton ? type() : null',
        '[attr.disabled]': 'isNativeButton && disabled() && !focusableWhenDisabled() ? "" : null',
        '[attr.aria-disabled]': 'disabled() && (!isNativeButton || focusableWhenDisabled()) ? "true" : null',
        '[attr.tabindex]': 'resolvedTabIndex()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiButtonComponent implements AfterViewInit {
    private readonly defaults = inject(UI_BUTTON_DEFAULTS, { optional: true });
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly renderer = inject(Renderer2);
    private readonly destroyRef = inject(DestroyRef);
    protected readonly isNativeButton = this.element.tagName.toLowerCase() === 'button';
    private readonly isAnchor = this.element.tagName.toLowerCase() === 'a';
    private readonly isCustomButton = !this.isNativeButton && !this.isAnchor;
    /**
     * Read the static attribute from the Angular template so DOM changes after hydration cannot
     * alter it.
     */
    private readonly declaredTabIndex = optionalTabIndex(
        inject(new HostAttributeToken('tabindex'), { optional: true }),
    );

    /**
     * Applies classes, including sizing and corner radius, directly to the host element.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Only an explicit `type="submit"` submits the form.
     */
    readonly type = input<'button' | 'submit' | 'reset'>('button');

    /**
     * Color variant. A scoped button default applies before the built-in default variant.
     */
    readonly variant = input<UiButtonVariant>(this.defaults?.variant ?? 'default');

    /**
     * Height of a text button or side length of a square icon button. Inherits the scoped size.
     */
    readonly size = input<UiButtonSize>(this.defaults?.size ?? 'default');

    /**
     * Blocks activation on every supported host element.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Keeps the disabled button focusable and in the tab order, for example while loading.
     * Defaults to false unless configured for the current scope.
     */
    readonly focusableWhenDisabled = input(this.defaults?.focusableWhenDisabled ?? false, {
        transform: booleanAttribute,
    });

    /**
     * A binding overrides the static `tabindex`. An explicit `null` restores native tab order.
     */
    readonly tabIndex = input<number | null | undefined, unknown>(undefined, { transform: optionalTabIndex });

    /**
     * A change to the disabled state cancels a pending Space press, even if the button is enabled
     * again before keyup.
     */
    protected readonly keyboardPressed = linkedSignal<boolean, boolean>({
        source: this.disabled,
        computation: () => false,
    });

    /**
     * Removes disabled elements from the tab order unless the caller requests focus retention.
     */
    protected readonly resolvedTabIndex = computed<number | null>(() => {
        if (this.disabled() && !this.focusableWhenDisabled()) {
            return -1;
        }
        const boundTabIndex = this.tabIndex();
        const tabIndex = boundTabIndex === undefined ? this.declaredTabIndex : boundTabIndex;
        return tabIndex ?? (this.isCustomButton ? 0 : null);
    });

    /**
     * Uses the same state and class options as `buttonVariants`.
     */
    protected readonly hostClass = computed<string>(() =>
        buttonVariants({
            variant: this.variant(),
            size: this.size(),
            disabled: this.disabled(),
            className: this.className(),
        }),
    );

    /**
     * Capture clicks before they bubble to the caller's handler. Angular can combine multiple
     * click handlers into a single listener, so calling `stopImmediatePropagation` in a host
     * listener alone is insufficient. `Renderer2` also works on the server and returns a cleanup
     * function.
     */
    constructor() {
        inspectSetting(UI_BUTTON_DEFAULTS, 'variant', 'default', this.variant);
        inspectSetting(UI_BUTTON_DEFAULTS, 'size', 'default', this.size);
        if (this.isCustomButton && !this.element.hasAttribute('role')) {
            this.renderer.setAttribute(this.element, 'role', 'button');
        }
        for (const eventName of ['click', 'auxclick'] as const) {
            const removeListener = this.renderer.listen(
                this.element,
                eventName,
                (event: Event): void => {
                    if (this.disabled()) {
                        event.preventDefault();
                        event.stopImmediatePropagation();
                    }
                },
                { capture: true },
            );
            this.destroyRef.onDestroy(removeListener);
        }
    }

    /**
     * Attach keyboard handlers for custom buttons after the caller's bindings so
     * `preventDefault()` can cancel activation as it would on a native button. The browser handles
     * keyboard input on native buttons and links.
     */
    ngAfterViewInit(): void {
        if (!this.isCustomButton) {
            return;
        }

        this.destroyRef.onDestroy(
            this.renderer.listen(this.element, 'keydown', (event: Event): void => this.onKeydown(event)),
        );
        this.destroyRef.onDestroy(
            this.renderer.listen(this.element, 'keyup', (event: Event): void => this.onKeyup(event)),
        );
        this.destroyRef.onDestroy(
            this.renderer.listen(this.element, 'blur', (): void => this.keyboardPressed.set(false)),
        );
    }

    /**
     * Handles keydown for a button on a nonstandard host.
     *
     * Enter activates immediately. Space records the press and prevents scrolling. Ignores
     * canceled events and events from nested fields.
     *
     * @param event Original event to check for a `KeyboardEvent`.
     */
    protected onKeydown(event: Event): void {
        if (
            !(event instanceof KeyboardEvent) ||
            !this.isCustomButton ||
            event.target !== this.element ||
            event.defaultPrevented ||
            event.isComposing
        ) {
            return;
        }
        if (this.disabled()) {
            if (event.key === ' ') {
                event.preventDefault();
            }
            return;
        }
        if (event.key === 'Enter') {
            event.preventDefault();
            this.dispatchKeyboardClick(event);
        } else if (event.key === ' ') {
            event.preventDefault();
            this.keyboardPressed.set(true);
        }
    }

    /**
     * Completes Space activation on keyup.
     *
     * Clears the pressed state first. Losing focus, disabling the button, or calling
     * `preventDefault` cancels activation.
     *
     * @param event Key release on the custom button.
     */
    protected onKeyup(event: Event): void {
        if (
            !(event instanceof KeyboardEvent) ||
            !this.isCustomButton ||
            event.key !== ' ' ||
            event.isComposing
        ) {
            return;
        }
        const wasPressed = this.keyboardPressed();
        this.keyboardPressed.set(false);
        if (wasPressed && event.target === this.element && !event.defaultPrevented && !this.disabled()) {
            event.preventDefault();
            this.dispatchKeyboardClick(event);
        }
    }

    /**
     * Dispatches a bubbling click for keyboard activation.
     *
     * Preserves Ctrl, Alt, Shift, and Meta. A `detail` of zero indicates activation without a
     * pointer. The event constructor comes from the element's own document.
     *
     * @param event Keystroke that triggered activation.
     */
    private dispatchKeyboardClick(event: KeyboardEvent): void {
        const view = this.element.ownerDocument.defaultView;
        if (!view) {
            return;
        }

        this.element.dispatchEvent(
            new view.MouseEvent('click', {
                bubbles: true,
                cancelable: true,
                composed: true,
                view: event.view,
                detail: 0,
                ctrlKey: event.ctrlKey,
                altKey: event.altKey,
                shiftKey: event.shiftKey,
                metaKey: event.metaKey,
            }),
        );
    }
}

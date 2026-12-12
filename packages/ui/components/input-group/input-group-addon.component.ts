import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    Renderer2,
    computed,
    inject,
    input,
} from '@angular/core';
import type { AfterViewInit } from '@angular/core';

import type { UiInputGroupAddonAlign } from './input-group.types';
import { inputGroupAddonVariants } from './input-group.variants';

/**
 * Interactive descendants manage their own focus and default actions. In particular, clicking a
 * label must activate its associated control.
 */
const INTERACTIVE_SELECTOR =
    'button, a, input, textarea, select, label, summary, [role="button"], [role="link"], [tabindex], [contenteditable]:not([contenteditable="false"])';

/**
 * Places an icon, label, or action in one of four positions around the group.
 *
 * Clicking empty space in the add-on focuses the field. Buttons, links, and other interactive
 * descendants keep their default behavior. Canceling the click also cancels the focus change.
 */
@Component({
    selector: 'ui-input-group-addon, [uiInputGroupAddon]',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'input-group-addon',
        role: 'group',
        '[attr.data-align]': 'align()',
        '[class]': 'hostClasses()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiInputGroupAddonComponent implements AfterViewInit {
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly renderer = inject(Renderer2);
    private readonly destroyRef = inject(DestroyRef);

    /**
     * Logical placement, defaulting to `inline-start`. The caller's DOM order stays intact.
     */
    readonly align = input<UiInputGroupAddonAlign>('inline-start');

    /**
     * Local utilities for dividers, wrapping, and spacing. The add-on leaves button sizing to its
     * children.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Recomputes styles only when placement or classes change. CSS handles layout and mirroring.
     */
    protected readonly hostClasses = computed<string>(() => {
        return inputGroupAddonVariants({ align: this.align(), className: this.className() });
    });

    /**
     * Registers the action after the caller's template handlers. `Renderer2` supplies cleanup
     * without direct access to the global DOM.
     */
    ngAfterViewInit(): void {
        this.destroyRef.onDestroy(
            this.renderer.listen(this.element, 'click', (event: Event): void => {
                this.focusControl(event);
            }),
        );
    }

    /**
     * Focuses an available control in the closest group.
     *
     * Nested groups cannot steal each other's focus. Search runs only on user interaction.
     * Read-only controls can receive focus, while disabled, hidden, and inert fields are skipped.
     * The same rules apply to textareas.
     *
     * @param event Original event whose default action the caller may have canceled.
     */
    private focusControl(event: Event): void {
        const view = this.element.ownerDocument.defaultView;
        const target = event.target;
        if (
            event.defaultPrevented ||
            !view ||
            !(target instanceof view.Element) ||
            target.closest('[data-slot="input-group-addon"]') !== this.element ||
            target.closest(INTERACTIVE_SELECTOR)
        ) {
            return;
        }

        const group = this.element.closest('[data-slot="input-group"]');
        const controls = group?.querySelectorAll<HTMLElement>(
            '[data-input-group-control], [data-slot="input-group-control"], input, textarea',
        );
        if (!group || !controls) {
            return;
        }

        for (const control of controls) {
            if (
                control.closest('[data-slot="input-group"]') === group &&
                !control.matches(':disabled, [aria-disabled="true"], input[type="hidden"]') &&
                !control.closest('[hidden], [inert]') &&
                this.isControlVisible(control, view)
            ) {
                control.focus({ preventScroll: true });
                return;
            }
        }
    }

    /**
     * Excludes CSS-hidden fields without measuring geometry or forcing layout. Check `visibility`
     * on the field itself because a visible descendant can override a hidden ancestor. Any
     * ancestor with `display: none` hides its entire subtree.
     *
     * @param control Candidate field in the nearest group.
     * @param view Window of the document where the interaction occurred.
     * @returns Whether the field can be displayed and receive native focus.
     */
    private isControlVisible(control: HTMLElement, view: Window): boolean {
        const visibility = view.getComputedStyle(control).visibility;
        if (visibility === 'hidden' || visibility === 'collapse') {
            return false;
        }
        let current: Element | null = control;
        while (current) {
            if (view.getComputedStyle(current).display === 'none') {
                return false;
            }
            current = current.parentElement;
        }
        return true;
    }
}

import { isPlatformBrowser } from '@angular/common';
import {
    DestroyRef,
    PLATFORM_ID,
    afterRenderEffect,
    inject,
    signal,
    untracked,
} from '@angular/core';

/**
 * Checks only disabled state inherited from fieldsets. Reading the control's own disabled
 * attribute would keep it disabled after the fieldset was enabled again. Apply the first legend
 * exception to each ancestor and confirm native behavior with matches.
 * @param control Native button or input associated with the portal.
 * @returns Whether any enclosing fieldset disables this control.
 */
export function uiDisabledByFieldset(control: HTMLElement | null | undefined): boolean {
    if (!control?.matches(':disabled')) {
        return false;
    }
    for (let parent = control.parentElement; parent; parent = parent.parentElement) {
        if (parent.tagName !== 'FIELDSET' || !parent.hasAttribute('disabled')) {
            continue;
        }
        const firstLegend = Array.from(parent.children).find((child) => child.tagName === 'LEGEND');
        if (!firstLegend?.contains(control)) {
            return true;
        }
    }
    return false;
}

/**
 * Connects a composite control to its native fieldset state. Read the DOM before each action so a
 * portal cannot accept input while observer delivery is pending. Watch only the ancestor chain,
 * tracking moves, the first legend, and re-enabling. Skip observation on the server and disconnect
 * when the owner is destroyed.
 */
export class UiNativeDisabledState {
    private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
    private readonly destroyRef = inject(DestroyRef);
    private readonly revision = signal(false);
    private observer: MutationObserver | null = null;
    private targets: readonly Node[] = [];

    /**
     * Starts observing after the native view is available.
     * @param resolveControl Finds the current button or input.
     * @param onBlocked Closes the active session if a fieldset disables the control.
     */
    constructor(
        private readonly resolveControl: () => HTMLElement | null | undefined,
        private readonly onBlocked: () => void,
    ) {
        afterRenderEffect((onCleanup) => {
            const control = this.resolveControl();
            const view = control?.ownerDocument.defaultView;
            if (!this.browser || !control || !view) {
                return;
            }
            this.observer = new view.MutationObserver(() => this.synchronize());
            untracked(() => this.synchronize());
            onCleanup(() => {
                this.observer?.disconnect();
                this.observer = null;
                this.targets = [];
            });
        });
    }

    /**
     * Tracks the signal for zoneless rendering and checks the DOM before observer delivery.
     * @returns Inherited disabled state. The owner combines it with input and form state.
     */
    isDisabled(): boolean {
        if (!this.browser || this.destroyRef.destroyed) {
            return false;
        }
        this.revision();
        return uiDisabledByFieldset(this.resolveControl());
    }

    /**
     * Reconnects only changed ancestors and reports the new state to Angular. Watch each
     * ancestor's child list to detect reparenting without scanning the document, measuring layout,
     * or reading styles.
     */
    private synchronize(): void {
        if (this.destroyRef.destroyed) {
            return;
        }
        const control = this.resolveControl();
        const nextTargets: Node[] = [];
        for (let node: Node | null = control ?? null; node; node = node.parentNode) {
            nextTargets.push(node);
        }
        const changed =
            nextTargets.length !== this.targets.length ||
            nextTargets.some((node, index) => node !== this.targets[index]);
        if (changed && this.observer) {
            this.observer.disconnect();
            this.targets = nextTargets;
            for (const target of nextTargets) {
                this.observer.observe(target, {
                    attributes: true,
                    attributeFilter: ['disabled'],
                    childList: true,
                });
            }
        }
        const disabled = uiDisabledByFieldset(control);
        this.revision.set(disabled);
        if (disabled) {
            untracked(this.onBlocked);
        }
    }
}

import { Directive, ElementRef, computed, inject, input } from '@angular/core';
import { uiShortcutOwner } from '../overlay/layer.directive';
import type { UiActionSet } from './actions';
import { UI_SHORTCUTS, shortcutAction, shortcutIndex } from './shortcuts';

/**
 * Scope shortcuts to the current subtree. Native bubbling gives the nearest host the first
 * chance to invoke an action. A portaled modal never triggers commands behind it.
 */
@Directive({
    selector: '[uiShortcuts]',
    exportAs: 'uiShortcuts',
    host: { '(keydown)': 'dispatch($event)' },
})
export class UiShortcutsDirective {
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
    private readonly options = inject(UI_SHORTCUTS);
    /**
     * Reuse the live action set passed to the menu or command palette.
     */
    readonly uiShortcuts = input.required<UiActionSet<string>>();
    /**
     * A scope can suspend dispatch without changing the application keymap.
     */
    readonly shortcutsEnabled = input(true);
    private readonly index = computed(() => shortcutIndex(this.uiShortcuts(), this.options()));
    readonly enabled = computed(() => this.shortcutsEnabled() && this.options().enabled !== false);

    /**
     * Only suppress a browser command after a current, enabled action has handled it.
     */
    protected dispatch(event: KeyboardEvent): void {
        if (!this.enabled() || !uiShortcutOwner(event, this.host.nativeElement)) return;
        const actions = this.uiShortcuts();
        const id = shortcutAction(event, this.index(), this.options());
        if (id && actions.invoke(id)) event.preventDefault();
    }
}

import type { DestroyRef, Renderer2 } from '@angular/core';
import { bindUiAction } from '../../utils/activation';

/**
 * Adds button semantics without toggling twice. Native buttons and `UiButton` already emit keyboard
 * clicks. Other elements activate on Enter down or Space up. Ignore repeats, events from
 * descendants, and canceled keystrokes. Preserve IME composition and Alt, Control, or Meta
 * shortcuts. Starting either before releasing Space cancels the pending action.
 */
export function bindCollapsibleTrigger(
    element: HTMLElement,
    renderer: Renderer2,
    destroyRef: DestroyRef,
    hasButton: boolean,
    disabled: () => boolean,
    activate: (event: MouseEvent) => void,
): void {
    bindUiAction(element, renderer, destroyRef, hasButton, disabled, activate, 'activate');
}

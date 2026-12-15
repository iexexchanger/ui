import { uiLayerContainsNode } from '../../core/overlay';
import { focusFirstUiTabStopOrPanel } from '../../utils/focus';

/**
 * Applies the opening focus default only while the original control still owns focus or
 * the browser has returned it to the document. A user or a child portal may have already
 * selected a control by the time the first animation frame runs.
 *
 * @param panel Mounted panel for this opening.
 * @param previousFocus Active element when the opening frame was scheduled.
 */
export function focusDialogOnOpen(
    panel: HTMLElement | undefined,
    previousFocus: Element | null,
): void {
    if (!panel?.isConnected || panel.inert) {
        return;
    }

    const documentRef = panel.ownerDocument;
    const active = documentRef.activeElement;
    if (uiLayerContainsNode(panel, active)) {
        return;
    }

    const focusReset =
        !active || active === documentRef.body || active === documentRef.documentElement;
    if (focusReset || active === previousFocus) {
        focusFirstUiTabStopOrPanel(panel);
    }
}

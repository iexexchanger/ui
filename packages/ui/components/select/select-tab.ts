import { isDomNode } from '../../utils';
import { getUiOrderedTabStops } from '../../utils/focus';

/**
 * Finds the next tab stop relative to the trigger, skipping the current CDK overlay. The popup
 * lives at the end of the body, so native Tab from its search field would bypass the select's
 * position in the form.
 *
 * @param trigger Registered trigger button, if present in the DOM.
 * @param direction Use 1 to move forward or -1 to move backward.
 * @param popupTarget Current overlay panel.
 */
export function adjacentSelectTabTarget(
    trigger: HTMLElement | null,
    direction: 1 | -1,
    popupTarget: EventTarget | null,
): HTMLElement | null {
    if (!trigger) {
        return null;
    }

    const ownerDocument = trigger.ownerDocument;
    const popupElement =
        isDomNode(popupTarget) &&
        'closest' in popupTarget &&
        typeof popupTarget.closest === 'function'
            ? (popupTarget.closest('.cdk-overlay-pane') ?? popupTarget)
            : null;
    const view = ownerDocument.defaultView;
    const styles = new Map<HTMLElement, CSSStyleDeclaration | undefined>();
    /**
     * Reads computed styles at most once per node per Tab press. Each new press takes a fresh
     * snapshot to reflect DOM changes.
     * @param element Candidate tab stop or one of its ancestors.
     * @returns The computed styles if the document has a window.
     */
    const getStyles = (element: HTMLElement): CSSStyleDeclaration | undefined => {
        if (!styles.has(element)) styles.set(element, view?.getComputedStyle(element));
        return styles.get(element);
    };
    const displayedAncestors = new Map<HTMLElement, boolean>();
    /**
     * Caches the display check across the ancestor chain. Descendants cannot override `display:
     * none`, but they can override an ancestor's hidden visibility, so check visibility on the
     * target itself.
     * @param element Node to check, including ancestors shared by multiple candidates.
     * @returns True if neither the node nor any ancestor has `display: none`.
     */
    const isDisplayed = (element: HTMLElement): boolean => {
        const cached = displayedAncestors.get(element);
        if (cached !== undefined) return cached;
        const displayed =
            getStyles(element)?.display !== 'none' &&
            (!element.parentElement || isDisplayed(element.parentElement));
        displayedAncestors.set(element, displayed);
        return displayed;
    };
    const candidates = getUiOrderedTabStops(ownerDocument, (element) => {
        if (element.matches(':disabled, input[type="hidden"]') || popupElement?.contains(element)) {
            return false;
        }
        if (element.closest('[hidden], [inert], [aria-hidden="true"]')) {
            return false;
        }
        if (!view) {
            return true;
        }
        const visibility = getStyles(element)?.visibility;
        return visibility !== 'hidden' && visibility !== 'collapse' && isDisplayed(element);
    });
    const triggerIndex = candidates.indexOf(trigger);

    if (triggerIndex < 0) {
        return null;
    }

    return candidates[triggerIndex + direction] ?? null;
}

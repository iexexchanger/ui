import type { UiToolbarAction } from './toolbar-overflow.types';

/**
 * Reserves the menu trigger only when the complete row does not fit. Handles oversized labels
 * independently so one long action cannot hide every shorter action.
 *
 * @param actions Commands in source order, with unique IDs.
 * @param widths Intrinsic button widths in the same order, in layout CSS pixels.
 * @param space Available content width in CSS pixels.
 * @param trigger Intrinsic width of the overflow button in CSS pixels.
 * @param gap Space between adjacent controls in CSS pixels.
 * @returns The action IDs that belong to the menu.
 */
export function overflowIds(
    actions: readonly UiToolbarAction[],
    widths: readonly number[],
    space: number,
    trigger: number,
    gap: number,
): ReadonlySet<string> {
    const hidden = new Set<string>();
    const total = widths.reduce((sum, width) => sum + width, 0);
    if (total + (widths.length - 1) * gap <= space) return hidden;
    const ranked = actions.map((action, index) => ({
        id: action.id,
        priority: action.priority ?? 0,
        width: widths[index] + gap,
    }));
    ranked.sort((left, right) => right.priority - left.priority);
    let free = space - trigger;
    for (const action of ranked) {
        if (action.width <= free) {
            free -= action.width;
        } else {
            hidden.add(action.id);
        }
    }
    return hidden;
}

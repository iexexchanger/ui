import type {
    UiAdaptiveOptions,
    UiPanelPresentation,
    UiPanelTask,
} from '../../core/overlay/adaptive';

/**
 * Dimensions measured together before placing a panel. The available space includes
 * the larger side of the trigger, after subtracting the connection gap and padding.
 */
export interface PanelSpace {
    readonly width: number;
    readonly height: number;
    readonly available: number;
    readonly search: boolean;
    readonly task: UiPanelTask;
    readonly presentation?: UiPanelPresentation | undefined;
}

/**
 * Leaves enough room for three touch rows, panel padding and an optional editor.
 * A short landscape window uses the entire visible area. The caller freezes this decision
 * during keyboard-only changes to the visual viewport.
 */
export function resolvePanelLayout(
    space: PanelSpace,
    options: UiAdaptiveOptions,
): Exclude<UiPanelPresentation, 'auto'> {
    const mode =
        space.presentation ?? options.families?.[space.task] ?? options.presentation ?? 'auto';
    if (mode !== 'auto') return mode;
    const minimum = space.task === 'calendar' ? 348 : 3 * 48 + 16 + (space.search ? 52 : 0);
    if (space.width >= (options.breakpoint ?? 768) && space.available >= minimum) return 'anchored';
    if (space.height < 480 || (space.task === 'combobox' && space.search)) return 'fullscreen';
    return 'drawer';
}

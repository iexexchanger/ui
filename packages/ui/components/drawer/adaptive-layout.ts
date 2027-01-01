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
    return panelDecision(space, options).mode;
}

/**
 * Report exactly the branch used to place a panel so the developer tools never
 * have to reverse engineer thresholds from rendered geometry.
 */
export function panelDecision(
    space: PanelSpace,
    options: UiAdaptiveOptions,
): {
    mode: Exclude<UiPanelPresentation, 'auto'>;
    reason: string;
} {
    const mode =
        space.presentation ?? options.families?.[space.task] ?? options.presentation ?? 'auto';
    if (mode !== 'auto') {
        if (space.presentation) return { mode, reason: 'explicit input' };
        if (options.families?.[space.task]) return { mode, reason: 'family provider' };
        return { mode, reason: 'panel provider' };
    }
    const minimum = space.task === 'calendar' ? 348 : 3 * 48 + 16 + (space.search ? 52 : 0);
    const narrow = space.width < (options.breakpoint ?? 768);
    if (!narrow && space.available >= minimum) return { mode: 'anchored', reason: 'enough space' };
    if (space.height < 480) return { mode: 'fullscreen', reason: 'short viewport' };
    if (space.task === 'combobox' && space.search)
        return { mode: 'fullscreen', reason: 'search keyboard' };
    return { mode: 'drawer', reason: narrow ? 'below breakpoint' : 'insufficient space' };
}

/**
 * Retains the normal drawer stops whenever a result fits. Leave space between all three
 * positions, even on a short screen where the header may need to scroll independently.
 *
 * @param minimum Fraction of the layout viewport needed for the header and one result.
 * @returns Collapsed, initial and expanded heights as fractions of the viewport.
 */
export function pickerSnapPoints(minimum: number): readonly [number, number, number] {
    const collapsed = Math.max(0.3, Math.min(minimum, 0.91));
    const initial = Math.max(0.6, Math.min(collapsed + 0.12, (collapsed + 0.95) / 2));
    return [collapsed, initial, 0.95];
}

import type { UiAction } from '../../utils/action';

/**
 * Adds a display priority to a shared command. Higher values stay in the row longer.
 * A tie favors the earlier item without changing the reading order of either group.
 */
export interface UiToolbarAction extends UiAction {
    /**
     * Higher numbers receive space first. Omitted priorities count as zero.
     */
    readonly priority?: number;
}

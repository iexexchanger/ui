import type { UiToggleVariant } from '../toggle';

/**
 * Toggle group selection mode.
 *
 * - `single` allows at most one selected item.
 * - `multiple` allows several selected items.
 */
export type UiToggleGroupType = 'single' | 'multiple';

/**
 * Orientation of the toggle group.
 */
export type UiToggleGroupOrientation = 'horizontal' | 'vertical';

/**
 * Group value in single selection mode.
 */
export type UiToggleGroupSingleValue = string | null;

/**
 * Group value in multiple selection mode.
 */
export type UiToggleGroupMultipleValue = string[];

/**
 * Group value for either selection mode.
 */
export type UiToggleGroupValue = UiToggleGroupSingleValue | UiToggleGroupMultipleValue;

/**
 * Shared settings passed from the group to its buttons.
 */
export interface UiToggleGroupAppearance {
    variant: UiToggleVariant;
    size: UiToggleGroupSize;
}

/**
 * Button heights are 28 px for `xs`, 32 px for `sm`, 40 px for `default`, and 48 px for `lg`.
 * Colors and states match Toggle. The default size works well in forms.
 */
export type UiToggleGroupSize = 'xs' | 'sm' | 'default' | 'lg';

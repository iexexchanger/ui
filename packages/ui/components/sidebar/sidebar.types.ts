/**
 * Logical edges follow the writing direction. Physical `left` and `right` stay fixed to their
 * respective screen edges.
 */
export type UiSidebarSide = 'start' | 'end' | 'left' | 'right';

/**
 * Standard navigation, a floating panel, or a shared surface with an inset main content area.
 */
export type UiSidebarVariant = 'sidebar' | 'floating' | 'inset';

/**
 * On collapse, keep the icons or hide navigation entirely. The fixed mode prevents all layout
 * changes, including automatic switching to the mobile dialog.
 */
export type UiSidebarCollapsible = 'icon' | 'offcanvas' | 'none';

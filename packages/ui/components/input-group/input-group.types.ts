/**
 * Logical add-on position. `inline-start` and `inline-end` swap sides in RTL. `block-start` and
 * `block-end` create a row above or below the field.
 */
export type UiInputGroupAddonAlign = 'inline-start' | 'inline-end' | 'block-start' | 'block-end';

/**
 * Inline action sizes have their own scale. `default` and `icon` inherit the group's density.
 * Explicit `xs` and `sm` sizes stay at 24 and 32 px.
 */
export type UiInputGroupButtonSize = 'default' | 'icon' | 'xs' | 'sm' | 'icon-xs' | 'icon-sm';

/**
 * Bubble variants use color tokens from the active theme.
 */
export type UiBubbleVariant =
    | 'default'
    | 'secondary'
    | 'muted'
    | 'tinted'
    | 'outline'
    | 'ghost'
    | 'destructive';

/**
 * Logical edge. `start` and `end` follow the writing direction.
 */
export type UiBubbleAlign = 'start' | 'end';

/**
 * Edge of the bubble where reactions attach.
 */
export type UiBubbleReactionsSide = 'top' | 'bottom';

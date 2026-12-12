/**
 * Tree node with a nonempty ID unique across the hierarchy. Keep the ID stable when sorting,
 * renaming, or loading children.
 */
export interface UiTreeNode {
    readonly id: string;
    readonly label: string;
    readonly disabled?: boolean;
    readonly children?: readonly UiTreeNode[];
}

/**
 * Selection mode. Navigation and expansion remain available with selection disabled.
 */
export type UiTreeSelectionMode = 'none' | 'single' | 'multiple';

import { cn, listDensityClasses, type UiListDensity } from '../../utils';

/**
 * Matches existing list densities. Highlight the active row during navigation only while the tree
 * retains focus.
 *
 * @param density Row height and padding.
 * @param className Additional root classes.
 */
export function treeClasses(density: UiListDensity, className: string): string {
    return cn(
        'group/tree block min-w-0 overflow-auto rounded-lg border border-border bg-background',
        'p-(--ui-list-padding) text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring',
        listDensityClasses(density),
        className,
    );
}

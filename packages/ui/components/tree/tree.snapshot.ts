import type { UiTreeNode } from './tree.types';

/**
 * Visible row with an explicit position among its siblings. The parent reference also supports
 * externally triggered collapse.
 */
export interface TreeRow {
    readonly node: UiTreeNode;
    readonly parent: TreeRow | null;
    readonly level: number;
    readonly position: number;
    readonly size: number;
    readonly expanded: boolean | null;
    readonly domId: string;
}

/**
 * Separates display order from keyboard traversal. Disabled nodes count toward screen reader
 * positions but are skipped during navigation.
 */
export interface TreeSnapshot {
    readonly rows: readonly TreeRow[];
    readonly enabled: readonly TreeRow[];
    readonly indices: ReadonlyMap<string, number>;
    readonly labels: string[];
}

/**
 * Traverses visible branches depth-first without recursive calls on long chains. Compute positions
 * before rendering without using the DOM.
 *
 * @param nodes Root nodes in display order.
 * @param expandedIds IDs of expanded branches.
 * @param prefix Instance-specific prefix for ARIA references.
 * @returns Consistent snapshot of visible rows and navigation order.
 * @throws Error If an empty or duplicate ID makes node identity ambiguous.
 */
export function buildTreeSnapshot(
    nodes: readonly UiTreeNode[],
    expandedIds: readonly string[],
    prefix: string,
): TreeSnapshot {
    const expanded = new Set(expandedIds);
    const known = new Set<string>();
    const rows: TreeRow[] = [];
    const enabled: TreeRow[] = [];
    const labels: string[] = [];
    const indices = new Map<string, number>();
    const stack: { siblings: readonly UiTreeNode[]; parent: TreeRow | null; index: number }[] = [
        { siblings: nodes, parent: null, index: 0 },
    ];

    while (stack.length > 0) {
        const frame = stack.at(-1);
        if (!frame || frame.index >= frame.siblings.length) {
            stack.pop();
            continue;
        }

        const { siblings, parent, index } = frame;
        const node = siblings[index];
        frame.index++;
        if (!node.id || known.has(node.id)) {
            throw new Error(
                'UiTree: expected a unique, nonempty node id but received "' + node.id + '".',
            );
        }
        known.add(node.id);

        const row: TreeRow = {
            node,
            parent,
            level: (parent?.level ?? 0) + 1,
            position: index + 1,
            size: siblings.length,
            expanded: node.children?.length ? expanded.has(node.id) : null,
            domId: prefix + '-' + encodeURIComponent(node.id),
        };
        rows.push(row);
        if (!node.disabled) {
            indices.set(node.id, enabled.length);
            enabled.push(row);
            labels.push(node.label);
        }
        if (node.children && row.expanded) {
            stack.push({ siblings: node.children, parent: row, index: 0 });
        }
    }
    return { rows, enabled, indices, labels };
}

/**
 * Keeps the same node active or falls back to its nearest available ancestor. Initial entry
 * considers selection, but moving focus leaves selected nodes unchanged.
 *
 * @param snapshot Updated row order.
 * @param previous Previous row with its ancestor chain.
 * @param selected Initial selection used to choose an entry point.
 */
export function restoreTreeFocus(
    snapshot: TreeSnapshot,
    previous: TreeRow | null,
    selected: ReadonlySet<string>,
): TreeRow | null {
    let current = previous;
    while (current) {
        const index = snapshot.indices.get(current.node.id);
        if (index !== undefined) {
            return snapshot.enabled[index];
        }
        current = current.parent;
    }

    return snapshot.enabled.find((row) => selected.has(row.node.id)) ?? snapshot.enabled[0] ?? null;
}

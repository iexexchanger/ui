import type { IexUiRegistryItem } from '@iexexchanger/iex-ui-schema';

/**
 * Finds circular dependencies without flagging items shared by independent branches.
 * @param items Catalog entries or the dependency tree selected for installation.
 * @returns Each cycle in traversal order, ending with the item that closes the loop.
 */
export function registryCycles(items: readonly IexUiRegistryItem[]): string[][] {
    const graph = new Map(items.map((item) => [item.name, item.registryDependencies]));
    const visited = new Set<string>();
    const active = new Map<string, number>();
    const path: string[] = [];
    const cycles: string[][] = [];

    /**
     * Visit each node once. Track completed branches separately from the active call stack.
     */
    function visit(name: string): void {
        const index = active.get(name);
        if (index !== undefined) {
            cycles.push([...path.slice(index), name]);
            return;
        }
        if (visited.has(name)) {
            return;
        }
        visited.add(name);
        active.set(name, path.length);
        path.push(name);
        for (const dependency of graph.get(name) ?? []) {
            visit(dependency);
        }
        path.pop();
        active.delete(name);
    }

    for (const item of items) {
        visit(item.name);
    }
    return cycles;
}

/**
 * Reject a cyclic dependency graph before planning file writes. An installation checks only
 * its selected items and their dependencies. A catalog export checks the entire graph.
 * @param items The complete set of items participating in the operation.
 * @throws If a dependency points back to an item on the current path.
 */
export function assertAcyclicRegistry(items: readonly IexUiRegistryItem[]): void {
    const [cycle] = registryCycles(items);
    if (cycle) throw new Error('Registry dependency cycle: ' + cycle.join(' → '));
}

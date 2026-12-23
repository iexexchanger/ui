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

/**
 * Describes a shortest dependency chain from a consumer to the selected item, or from that item
 * to the registry entry that imports an external library.
 */
interface DependencyRoute {
    readonly name: string;
    readonly path: readonly string[];
}

/**
 * Walks both directions breadth-first. Every catalog item enters each queue once, including
 * shared foundations, so cycles cannot keep the report running indefinitely.
 *
 * @param items Validated catalog in publication order, used to break ties.
 * @param name Short registry name to inspect.
 * @returns Reverse dependencies and one shortest explanation per external package.
 */
export function dependencyImpact(
    items: readonly IexUiRegistryItem[],
    name: string,
): {
    affected: DependencyRoute[];
    packages: DependencyRoute[];
} {
    const entries = new Map(items.map((item) => [item.name, item]));
    if (!entries.has(name)) throw new Error('Unknown registry item: ' + name);
    const reverse = new Map<string, string[]>();
    for (const item of items) {
        for (const dependency of item.registryDependencies) {
            const parents = reverse.get(dependency) ?? [];
            parents.push(item.name);
            reverse.set(dependency, parents);
        }
    }
    const affected = new Map<string, string[]>([[name, [name]]]);
    for (const [item, path] of affected) {
        for (const parent of reverse.get(item) ?? []) {
            if (!affected.has(parent)) affected.set(parent, [parent, ...path]);
        }
    }
    affected.delete(name);
    const dependencies = new Map<string, string[]>([[name, [name]]]);
    const packages = new Map<string, string[]>();
    for (const [item, path] of dependencies) {
        const entry = entries.get(item);
        if (!entry) throw new Error('Unknown registry dependency: ' + item);
        for (const pkg of entry.dependencies) {
            if (!packages.has(pkg)) packages.set(pkg, path);
        }
        for (const child of entry.registryDependencies) {
            if (!dependencies.has(child)) dependencies.set(child, [...path, child]);
        }
    }
    return {
        affected: Array.from(affected, ([name, path]) => ({ name, path })),
        packages: Array.from(packages, ([name, path]) => ({ name, path })),
    };
}

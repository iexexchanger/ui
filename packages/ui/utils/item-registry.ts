import { computed, signal } from '@angular/core';
import type { Signal } from '@angular/core';

/** Registry entries keep the same ID until they are removed. */
interface UiRegistryItem {
    readonly id: string;
}

/**
 * Indexes items in a map and signals changes through a revision counter. A batch of registrations
 * needs only one snapshot and sort on the next read. New entries are visible immediately, without
 * waiting for a microtask.
 */
export class UiItemRegistry<T extends UiRegistryItem> {
    private readonly entries = new Map<string, T>();
    private readonly revision = signal(0);

    /** Read-only snapshot unaffected by later registrations. */
    readonly items: Signal<readonly T[]> = computed(() => {
        this.revision();
        const items = [...this.entries.values()];
        return this.compare ? items.sort(this.compare) : items;
    });

    /** Optional ordering for lists that define their own item order. */
    constructor(private readonly compare?: (first: T, second: T) => number) {}

    /**
     * Adds or replaces an item. Registering an item again moves it to the end, as Command and
     * Combobox expect. An explicit sort takes precedence.
     */
    register(item: T): void {
        const id = item.id;
        this.entries.delete(id);
        this.entries.set(id, item);
        this.revision.update((revision) => revision + 1);
    }

    /** Removing an unknown item leaves computed lists valid. */
    unregister(id: string): void {
        if (this.entries.delete(id)) {
            this.revision.update((revision) => revision + 1);
        }
    }

    /** Looks up an item without building an array. Angular tracks the read. */
    get(id: string): T | undefined {
        this.revision();
        return this.entries.get(id);
    }
}

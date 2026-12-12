import type { UiToastId } from './toast.types';

/**
 * Tracks scheduling order so toasts with identical deadlines close deterministically.
 */
interface ToastDeadline {
    readonly id: UiToastId;
    readonly at: number;
    readonly sequence: number;
}

/**
 * Tracks the next dismissal without a separate timer per toast. A min-heap and position index
 * support insertion, updates, and removal in O(log N) time. Removed entries release their
 * callbacks immediately instead of waiting for the original deadline.
 */
export class ToastDeadlineQueue {
    private readonly heap: ToastDeadline[] = [];
    private readonly positions = new Map<UiToastId, number>();
    private sequence = 0;

    /**
     * Returns the earliest entry without changing the heap order or the public toast queue.
     */
    peek(): Readonly<ToastDeadline> | undefined {
        return this.heap[0];
    }

    /**
     * Sets an absolute deadline in `Date.now()` milliseconds, replacing any prior deadline for the
     * ID. Ties follow the order in which the timers were most recently scheduled.
     */
    set(id: UiToastId, at: number): void {
        this.delete(id);
        const index = this.heap.length;
        this.heap.push({ id, at, sequence: ++this.sequence });
        this.positions.set(id, index);
        this.moveUp(index);
    }

    /**
     * Removes a deadline in logarithmic time. Repeated removal is safe.
     */
    delete(id: UiToastId): void {
        const index = this.positions.get(id);
        if (index === undefined) return;
        const last = this.heap.pop();
        this.positions.delete(id);
        if (!last || index >= this.heap.length) return;
        this.heap[index] = last;
        this.positions.set(last.id, index);
        this.moveDown(this.moveUp(index));
    }

    /**
     * Clears all deadlines on a service reset without traversing user entries.
     */
    clear(): void {
        this.heap.length = 0;
        this.positions.clear();
    }

    /**
     * Compares deadlines, breaking ties by scheduling order.
     */
    private precedes(first: ToastDeadline, second: ToastDeadline): boolean {
        return first.at < second.at || (first.at === second.at && first.sequence < second.sequence);
    }

    /**
     * Swaps two entries and updates the position index together so ID lookups stay valid.
     */
    private swap(first: number, second: number): void {
        const left = this.heap[first];
        const right = this.heap[second];
        if (!left || !right) return;
        this.heap[first] = right;
        this.heap[second] = left;
        this.positions.set(right.id, first);
        this.positions.set(left.id, second);
    }

    /**
     * Restores heap order toward the root after insertion or removal and returns the new position.
     */
    private moveUp(initial: number): number {
        let index = initial;
        while (index > 0) {
            const parent = (index - 1) >>> 1;
            const item = this.heap[index];
            const previous = this.heap[parent];
            if (!item || !previous || !this.precedes(item, previous)) break;
            this.swap(index, parent);
            index = parent;
        }
        return index;
    }

    /**
     * Restores heap order toward the leaves by following the child with the earlier deadline.
     */
    private moveDown(initial: number): void {
        let index = initial;
        while (true) {
            const left = index * 2 + 1;
            const right = left + 1;
            let earliest = index;
            const current = this.heap[earliest];
            const first = this.heap[left];
            if (current && first && this.precedes(first, current)) earliest = left;
            const selected = this.heap[earliest];
            const second = this.heap[right];
            if (selected && second && this.precedes(second, selected)) earliest = right;
            if (earliest === index) return;
            this.swap(index, earliest);
            index = earliest;
        }
    }
}

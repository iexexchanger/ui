import type { UiToastId, UiToastPosition } from './toast.types';

/**
 * Preserves global creation order when a toast moves between channels or positions. References
 * link internal index entries only, never DOM nodes or public toast models.
 */
interface ProgressEntry {
    readonly id: UiToastId;
    readonly sequence: number;
    readonly channel: string;
    readonly position: UiToastPosition;
    previous: ProgressEntry | null;
    next: ProgressEntry | null;
}

/**
 * A doubly linked queue per position lets the reader visit only the visible tail.
 */
interface ProgressBucket {
    first: ProgressEntry | null;
    last: ProgressEntry | null;
}

/**
 * Tracks progress candidates separately from the public queue. Insertion and removal normally take
 * O(1) time. Reading k visible cards takes O(k) time, regardless of how many are hidden. Moving an
 * existing entry preserves its original order and may require scanning the destination position.
 * Regular insertion never rescans the queue.
 */
export class ToastProgressIndex {
    private readonly entries = new Map<UiToastId, ProgressEntry>();
    private readonly channels = new Map<string, Map<UiToastPosition, ProgressBucket>>();
    private sequence = 0;

    /**
     * Records an insertion or move while preserving the original global position of an existing
     * ID.
     */
    set(id: UiToastId, channel: string, position: UiToastPosition): void {
        const current = this.entries.get(id);
        if (current?.channel === channel && current.position === position) return;
        const sequence = current?.sequence ?? ++this.sequence;
        this.delete(id);
        const positions = this.channels.get(channel) ?? new Map<UiToastPosition, ProgressBucket>();
        const bucket = positions.get(position) ?? { first: null, last: null };
        const entry: ProgressEntry = {
            id,
            sequence,
            channel,
            position,
            previous: null,
            next: null,
        };
        let before = bucket.last;
        while (before && before.sequence > sequence) before = before.previous;
        entry.previous = before;
        entry.next = before ? before.next : bucket.first;
        if (entry.next) entry.next.previous = entry;
        else bucket.last = entry;
        if (before) before.next = entry;
        else bucket.first = entry;
        positions.set(position, bucket);
        this.channels.set(channel, positions);
        this.entries.set(id, entry);
    }

    /**
     * Removes an entry without searching hidden cards and releases the position when it becomes
     * empty.
     */
    delete(id: UiToastId): void {
        const entry = this.entries.get(id);
        if (!entry) return;
        const positions = this.channels.get(entry.channel);
        const bucket = positions?.get(entry.position);
        if (!bucket) return;
        if (entry.previous) entry.previous.next = entry.next;
        else bucket.first = entry.next;
        if (entry.next) entry.next.previous = entry.previous;
        else bucket.last = entry.previous;
        if (!bucket.first) positions?.delete(entry.position);
        if (positions?.size === 0) this.channels.delete(entry.channel);
        this.entries.delete(id);
        entry.previous = null;
        entry.next = null;
    }

    /**
     * Returns visible candidates per position when only the service is in use. A mounted Toaster
     * also reports which cards fit on screen.
     */
    visible(channel: string, limit: number): readonly UiToastId[] {
        const ids: UiToastId[] = [];
        for (const bucket of this.channels.get(channel)?.values() ?? []) {
            let current = bucket.last;
            for (let count = 0; current && count < limit; count += 1) {
                ids.push(current.id);
                current = current.previous;
            }
        }
        return ids;
    }

    /**
     * Releases all internal links when the public queue is cleared.
     */
    clear(): void {
        this.entries.clear();
        this.channels.clear();
    }
}

/**
 * Browser storage and application-owned memory stores can both back the same draft. Callers
 * decide when to access storage and how to handle denied access, quota errors and consent.
 */
export interface UiDraftStore {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
}

/**
 * Only unchanged, approved fields are offered for recovery. Conflicting fields need explicit
 * user approval or should be kept as entered.
 */
export interface UiDraftRecovery<Key extends string> {
    readonly values: Partial<Record<Key, string>>;
    readonly conflicts: readonly Key[];
}

/**
 * Persists only the explicitly listed text fields. Use a distinct storage key per form and
 * account. Never include credentials, secrets or sensitive fields in the list.
 */
export class UiFormDraft<Key extends string> {
    /**
     * @param store Storage chosen by the host after hydration.
     * @param key Namespaced identifier for this draft.
     * @param fields Approved field names.
     * @param version Schema version. Older documents are discarded instead of being merged.
     * @param lifetimeMs Time to live in milliseconds after the latest save.
     */
    constructor(
        private readonly store: UiDraftStore,
        private readonly key: string,
        private readonly fields: readonly Key[],
        private readonly version: number,
        private readonly lifetimeMs: number,
    ) {
        if (
            !key ||
            !Number.isSafeInteger(version) ||
            !Number.isSafeInteger(lifetimeMs) ||
            lifetimeMs <= 0
        ) {
            throw new Error('A draft requires a key, integer version and positive lifetime.');
        }
        this.fields = [...new Set(fields)];
    }

    /**
     * Copies an explicit allowlist rather than serializing the full application model.
     */
    save(values: Readonly<Record<Key, string>>, now = Date.now()): void {
        const entries = this.fields.map((field) => [field, values[field]]);
        this.store.setItem(
            this.key,
            JSON.stringify({
                version: this.version,
                expires: now + this.lifetimeMs,
                entries,
            }),
        );
    }

    /**
     * Compares the live form with the initial snapshot so typing before recovery wins. Returns
     * only a proposed patch and never mutates the model, DOM or dirty flags. A narrower
     * permission list invalidates a snapshot that retained previously approved fields.
     */
    recover(
        initial: Readonly<Record<Key, string>>,
        live: Readonly<Record<Key, string>>,
        now = Date.now(),
    ): UiDraftRecovery<Key> | null {
        const raw = this.store.getItem(this.key);
        if (raw === null) return null;
        let snapshot: unknown;
        try {
            snapshot = JSON.parse(raw);
        } catch {
            this.discard();
            return null;
        }
        if (
            !snapshot ||
            typeof snapshot !== 'object' ||
            !('version' in snapshot) ||
            snapshot.version !== this.version ||
            !('expires' in snapshot) ||
            typeof snapshot.expires !== 'number' ||
            !Number.isSafeInteger(snapshot.expires) ||
            snapshot.expires <= now ||
            !('entries' in snapshot) ||
            !Array.isArray(snapshot.entries)
        ) {
            this.discard();
            return null;
        }
        const approved = new Set<string>(this.fields);
        const saved = new Map<string, string>();
        for (const entry of snapshot.entries) {
            if (
                !Array.isArray(entry) ||
                entry.length !== 2 ||
                typeof entry[0] !== 'string' ||
                typeof entry[1] !== 'string' ||
                !approved.has(entry[0]) ||
                saved.has(entry[0])
            ) {
                this.discard();
                return null;
            }
            saved.set(entry[0], entry[1]);
        }
        const values: Partial<Record<Key, string>> = Object.create(null);
        const conflicts: Key[] = [];
        for (const field of this.fields) {
            const value = saved.get(field);
            if (value === undefined || live[field] === value) continue;
            if (live[field] === initial[field]) values[field] = value;
            else conflicts.push(field);
        }
        return { values, conflicts };
    }

    /**
     * Deletes just this form's draft, for example after a successful submission or explicit discard.
     */
    discard(): void {
        this.store.removeItem(this.key);
    }
}

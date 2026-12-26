import { DOCUMENT } from '@angular/common';
import {
    DestroyRef,
    InjectionToken,
    afterRenderEffect,
    computed,
    inject,
    signal,
    untracked,
    type Provider,
    type Signal,
} from '@angular/core';
import type { UiPreferences } from './preferences';

/**
 * Application adapter for approved preferences. Async methods can use a server or
 * IndexedDB. Treat the key as an opaque namespace, never as proof of user identity.
 */
export interface UiPreferenceStorage {
    /**
     * Read an envelope or return null for a new user.
     */
    read(key: string): string | null | Promise<string | null>;
    /**
     * Replace a single namespaced setting. Writes are ordered per key.
     */
    write(key: string, value: string): void | Promise<void>;
    /**
     * Forget just this setting after reset or logout.
     */
    remove(key: string): void | Promise<void>;
}

/**
 * Personal settings are independent from text drafts and never enabled implicitly.
 * Use a non-secret account identifier, scoped to the tenant, or null after logout.
 */
export interface UiProfileOptions {
    /**
     * Namespace shared by one application.
     * @defaultValue Required
     */
    readonly application: string;
    /**
     * Stable tenant and account key. Supply null on logout.
     * @defaultValue Required
     */
    readonly account: Signal<string | null>;
    /**
     * Browser store or application-owned adapter.
     * @defaultValue Required
     */
    readonly storage: 'local' | 'session' | 'memory' | UiPreferenceStorage;
    /**
     * Positive integer used by migrations.
     * @defaultValue 1
     */
    readonly version?: number;
    /**
     * Expire preferences after the specified duration in milliseconds.
     * @defaultValue No expiry
     */
    readonly lifetimeMs?: number;
    /**
     * Remove active saved settings when the account becomes null.
     * @defaultValue true
     */
    readonly clearOnLogout?: boolean;
}

/**
 * Keep writes ordered through fast edits, reset and remount. Each injector owns
 * its own queue and memory store, including independent server requests.
 */
class Profile {
    private readonly doc = inject(DOCUMENT);
    private readonly pending = new Map<string, Promise<void>>();
    private readonly readers = new Map<string, Set<symbol>>();
    private readonly memory = new Map<string, string>();
    /**
     * Validate configuration before constructing a storage key.
     */
    constructor(readonly options: UiProfileOptions) {
        if (
            !options.application.trim() ||
            !Number.isSafeInteger(options.version ?? 1) ||
            (options.version ?? 1) < 1 ||
            (options.lifetimeMs !== undefined &&
                (!Number.isSafeInteger(options.lifetimeMs) || options.lifetimeMs <= 0))
        ) {
            throw new Error('Invalid UI profile settings.');
        }
    }
    /**
     * Resolve browser storage only after rendering. Access itself can throw in private mode.
     */
    private storage(): UiPreferenceStorage {
        const storage = this.options.storage;
        if (typeof storage === 'object') return storage;
        if (storage === 'memory')
            return {
                read: (key) => this.memory.get(key) ?? null,
                write: (key, value) => {
                    this.memory.set(key, value);
                },
                remove: (key) => {
                    this.memory.delete(key);
                },
            };
        const view = this.doc.defaultView;
        const store = storage === 'local' ? view?.localStorage : view?.sessionStorage;
        if (!store) throw new Error('Browser storage unavailable.');
        return {
            read: (key) => store.getItem(key),
            write: (key, value) => store.setItem(key, value),
            remove: (key) => store.removeItem(key),
        };
    }

    /**
     * Track only live restorations. A write invalidates every reader of the same key,
     * including handles whose own revision has not changed.
     * @returns A one-shot release that reports whether the result is still current.
     */
    beginRead(key: string): () => boolean {
        const group = this.readers.get(key) ?? new Set<symbol>();
        const ticket = Symbol();
        group.add(ticket);
        this.readers.set(key, group);
        return (): boolean => {
            if (!group.delete(ticket) || this.readers.get(key) !== group) return false;
            if (group.size === 0) this.readers.delete(key);
            return true;
        };
    }

    /**
     * Wait for a previous editor's final write before restoring the same key.
     */
    async read(key: string): Promise<string | null> {
        const pending = this.pending.get(key);
        if (pending) await pending;
        return this.storage().read(key);
    }

    /**
     * A failed write does not poison a subsequent explicit retry or removal.
     */
    async commit(key: string, value: string | null): Promise<void> {
        this.readers.delete(key);
        const prior = this.pending.get(key) ?? Promise.resolve();
        const next = prior
            .catch(() => undefined)
            .then(() => {
                const store = this.storage();
                return value === null ? store.remove(key) : store.write(key, value);
            });
        this.pending.set(key, next);
        try {
            await next;
        } finally {
            if (this.pending.get(key) === next) this.pending.delete(key);
        }
    }
}

/**
 * Internal identity shared with read sessions. Scoping includes the application
 * even when two injectors independently use the same account label.
 * @internal
 */
export const UI_PROFILE = new InjectionToken<Profile>('UI_PROFILE');

/**
 * Enable personal settings for one application or tenant. No form values are captured.
 * @example provideUiProfile({application:'console',account:userId,storage:'session'})
 */
export function provideUiProfile(options: UiProfileOptions): Provider {
    return { provide: UI_PROFILE, useFactory: (): Profile => new Profile(options) };
}

/**
 * Storage failures leave the in-memory value usable. A consumer owns one handle
 * and may share it between views that edit the same preference.
 */
export interface UiPreference<T> {
    readonly value: Signal<T>;
    readonly failed: Signal<boolean>;
    readonly ready: Signal<boolean>;
    /**
     * Validate, apply and queue a replacement for the active account.
     */
    set(value: T): void;
    /**
     * Restore the supplied default and delete the saved copy.
     */
    reset(): void;
}

/**
 * Store only decoded values. The decoder receives the saved version for migrations
 * and must return undefined for invalid data. The same allowlist applies to writes.
 * Early input takes precedence over hydration and delayed storage responses.
 */
export function injectUiPreference<T>(
    feature: string,
    initial: T,
    decode: (raw: unknown, version: number) => T | undefined,
): UiPreference<T> {
    if (!feature.trim()) throw new Error('A preference needs a stable feature key.');
    const profile = inject(UI_PROFILE, { optional: true });
    const owner = inject(DestroyRef);
    const config = profile?.options;
    const version = config?.version ?? 1;
    const key = computed(() => {
        const account = config?.account();
        return account ? JSON.stringify(['iex.ui', config?.application, account, feature]) : null;
    });
    const current = signal({ key: key(), value: initial, ready: !profile });
    const failed = signal(false);
    let revision = 0;
    let active: string | null | undefined;
    let mounted = false;
    let early: { key: string; data: string | null } | undefined;
    let releaseRead: (() => boolean) | undefined;
    owner.onDestroy(() => releaseRead?.());

    /**
     * Recheck account and generation after every storage operation. A failed background
     * write for the previous account must never affect the next session.
     */
    function commit(id: string, value: string | null): void {
        const attempt = revision;
        void profile?.commit(id, value).catch(() => {
            if (!owner.destroyed && key() === id && revision === attempt) failed.set(true);
        });
    }

    /**
     * Discard corrupt or expired documents. A newer client may still need a future
     * format, so return the default without removing its storage entry.
     */
    function restore(raw: string): { value: T } | undefined {
        if (raw.length > 65536) return undefined;
        const data: unknown = JSON.parse(raw);
        if (
            !data ||
            typeof data !== 'object' ||
            !('version' in data) ||
            typeof data.version !== 'number' ||
            !Number.isSafeInteger(data.version) ||
            data.version < 1
        )
            return undefined;
        if (data.version > version) return { value: initial };
        if (!('value' in data)) return undefined;
        if (
            'expires' in data &&
            (typeof data.expires !== 'number' ||
                !Number.isSafeInteger(data.expires) ||
                data.expires <= Date.now())
        )
            return undefined;
        const value = decode(data.value, data.version);
        return value === undefined ? undefined : { value };
    }

    /**
     * Ignore stale reads on edits, destruction and user or feature changes.
     */
    async function read(id: string, attempt: number): Promise<void> {
        if (!profile) return;
        const release = profile.beginRead(id);
        releaseRead = release;
        let raw: string | null = null;
        let denied = false;
        try {
            raw = await profile.read(id);
        } catch {
            denied = true;
        }
        const fresh = release();
        if (releaseRead === release) releaseRead = undefined;
        if (owner.destroyed || key() !== id || revision !== attempt) return;
        let value = initial;
        if (fresh && denied) failed.set(true);
        if (fresh && raw !== null) {
            let restored: { value: T } | undefined;
            try {
                restored = restore(raw);
            } catch {
                restored = undefined;
            }
            if (restored) value = restored.value;
            else commit(id, null);
        }
        current.set({ key: id, value, ready: true });
    }

    /**
     * Never restore an old account between the signal update and the next render.
     */
    function activate(id: string | null): void {
        if (mounted && id === active) return;
        releaseRead?.();
        releaseRead = undefined;
        const previous = active;
        active = id;
        mounted = true;
        revision++;
        if (previous && id === null && config?.clearOnLogout !== false) commit(previous, null);
        const pending = early;
        early = undefined;
        if (current().key === id && current().ready) {
            if (id && pending?.key === id) commit(id, pending.data);
            return;
        }
        failed.set(false);
        current.set({ key: id, value: initial, ready: !id });
        if (id) void read(id, revision);
    }

    afterRenderEffect(() => {
        const id = key();
        untracked(() => activate(id));
    });

    /**
     * Preserve local edits even when persistence is disabled, denied or over quota.
     */
    function update(value: T, remove: boolean): void {
        if (owner.destroyed) return;
        const id = key();
        if (mounted && active !== id) activate(id);
        early = undefined;
        revision++;
        current.set({ key: id, value, ready: true });
        failed.set(false);
        if (!id) return;
        try {
            const expires = config?.lifetimeMs ? Date.now() + config.lifetimeMs : undefined;
            const data = remove ? null : JSON.stringify({ version, expires, value });
            if (data && data.length > 65536) throw new Error('Preference too large.');
            if (!mounted) early = { key: id, data };
            else commit(id, data);
        } catch {
            failed.set(true);
        }
    }
    return {
        value: computed(() => (current().key === key() ? current().value : initial)),
        failed: failed.asReadonly(),
        ready: computed(() => current().key === key() && current().ready),
        /**
         * Refuse a value that would not pass the next restore.
         */
        set(value): void {
            const next = decode(value, version);
            if (next === undefined) throw new Error('Invalid UI preference.');
            update(next, false);
        },
        reset: () => update(initial, true),
    };
}

/**
 * Approved portable UI settings. Search queries, row data and credentials are excluded.
 */
export interface UiWorkspace extends UiPreferences {
    readonly theme?: 'light' | 'dark' | 'system';
    readonly sidebar?: boolean;
    readonly pageSize?: number;
    readonly tab?: string;
    readonly expanded?: readonly string[];
    readonly panels?: readonly number[];
}

/**
 * Restore only recognized keys and bounded collections. Stale fields never reach a
 * component even when a previous version stored a larger workspace.
 */
export function injectUiWorkspace(feature = 'workspace'): UiPreference<UiWorkspace> {
    return injectUiPreference<UiWorkspace>(feature, {}, (raw) => {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
        const data: Record<string, unknown> = {};
        const allowed: Record<string, readonly string[]> = {
            density: ['default', 'compact', 'comfortable'],
            direction: ['ltr', 'rtl'],
            motion: ['system', 'reduced'],
            theme: ['light', 'dark', 'system'],
            task: ['operator', 'account', 'touch'],
        };
        for (const [key, value] of Object.entries(raw)) {
            if (
                Object.hasOwn(allowed, key) &&
                typeof value === 'string' &&
                allowed[key].includes(value)
            )
                data[key] = value;
            if (key === 'language' && typeof value === 'string' && value.length < 64) {
                try {
                    data[key] = Intl.getCanonicalLocales(value)[0];
                } catch {
                    continue;
                }
            }
            if (key === 'tab' && typeof value === 'string' && value.length <= 150)
                data[key] = value;
            if (key === 'sidebar' && typeof value === 'boolean') data[key] = value;
            if (
                key === 'pageSize' &&
                typeof value === 'number' &&
                Number.isSafeInteger(value) &&
                value >= 0 &&
                value <= 10000
            )
                data[key] = value;
            if (
                key === 'expanded' &&
                Array.isArray(value) &&
                value.length <= 500 &&
                value.every((id) => typeof id === 'string' && id.length <= 150)
            )
                data[key] = [...value];
            if (
                key === 'panels' &&
                Array.isArray(value) &&
                value.length <= 50 &&
                value.every(
                    (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100000,
                )
            )
                data[key] = [...value];
        }
        return data;
    });
}

import { DOCUMENT, Location, isPlatformBrowser } from '@angular/common';
import { DestroyRef, PLATFORM_ID, computed, inject, signal } from '@angular/core';

/**
 * Allowed values for each editor field. For string literal unions, TypeScript checks each
 * option against its field's type.
 */
export type DesignerChoices<S> = {
    readonly [K in keyof S]: readonly S[K][];
};

/**
 * Creates an independent history in the current Angular component's context. A single call that
 * changes several settings creates one undo step.
 *
 * @typeParam S Flat page settings with string values.
 * @param defaults Initial settings when the URL has no parameters.
 * @param choices Allowed options for controls and imports.
 * @param random Source of numbers in the interval [0, 1).
 * @param initial Optional settings from another editor. Explicit links take precedence.
 */
export function createDesignerState<S extends { readonly [K in keyof S]: string }>(
    defaults: S,
    choices: DesignerChoices<S>,
    random: () => number = Math.random,
    initial?: Readonly<Record<string, string>>,
): DesignerState<S> {
    return new DesignerState(defaults, choices, random, initial);
}

/**
 * Owns history snapshots, previews, and locks for one builder page. Updates the URL without
 * running the router so a setting change preserves scroll position and creates no browser
 * history entry.
 *
 * @typeParam S Editor fields, including those with string literal types.
 */
export class DesignerState<S extends { readonly [K in keyof S]: string }> {
    private readonly location = inject(Location);
    private readonly document = inject(DOCUMENT);
    private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
    private readonly address = signal(this.readAddress());
    private readonly keys: (keyof S)[] = [];
    private readonly temporary = signal<S | null>(null);
    private readonly locks = signal<ReadonlySet<keyof S>>(new Set());
    private readonly snapshots: { readonly settings: S; readonly inherited: boolean }[] = [];
    private readonly position = signal(0);

    /**
     * True when the initial route supplied editor fields and therefore owns the recipe.
     * Moving between editors through a plain navigation link keeps the shared profile.
     */
    readonly hasInitialRecipe: boolean;
    readonly locked = this.locks.asReadonly();
    readonly canUndo = computed(() => this.position() > 0);
    readonly canRedo = computed(() => this.position() < this.snapshots.length - 1);
    /**
     * A reset can change the exported profile even when the selectors already display
     * defaults. Store that distinction in history so Undo restores the author's overrides.
     */
    readonly inheritsProfile = computed(() => this.snapshots[this.position()].inherited);
    readonly committed = computed(() => this.snapshots[this.position()].settings);
    readonly value = computed(() => this.temporary() ?? this.committed());
    private readonly serialized = computed(() => this.serialize(this.committed()));
    readonly shareUrl = computed(() => this.serialized().href);

    /**
     * Reads URL settings before the first template evaluation. Removes the external navigation
     * listener on component destruction and ignores notifications from its own history writes.
     *
     * @param defaults Values for resets and missing keys.
     * @param choices Allowed options for all fields.
     * @param random Random number source for shuffling.
     * @param initial Committed settings from a previous route, validated against this editor.
     */
    constructor(
        private readonly defaults: S,
        private readonly choices: DesignerChoices<S>,
        private readonly random: () => number,
        initial?: Readonly<Record<string, string>>,
    ) {
        for (const key in defaults) {
            if (Object.hasOwn(defaults, key)) {
                this.keys.push(key);
            }
        }
        const parsed = this.parse(this.address());
        this.hasInitialRecipe = parsed.recognized && parsed.valid;
        if (!this.hasInitialRecipe && initial) {
            for (const key of this.keys) {
                const saved = choices[key].find((value) => value === initial[String(key)]);
                if (saved !== undefined) parsed.settings[key] = saved;
            }
        }
        this.snapshots.push({
            settings: parsed.settings,
            inherited: !this.hasInitialRecipe && initial !== undefined,
        });
        if (this.browser) {
            const release = this.location.onUrlChange(() => {
                const next = this.readAddress();
                // Location also reports our own replaceState calls. The state is already
                // current, so skip reparsing the fields.
                if (next.pathname !== this.address().pathname || next.href === this.shareUrl()) {
                    return;
                }
                this.address.set(next);
                const recipe = this.parse(next);
                if (!recipe.recognized && this.inheritsProfile()) return;
                this.commit(recipe.settings, false, false);
            });
            inject(DestroyRef).onDestroy(release);
        }
    }

    /**
     * Changes only supported fields. Reselecting the current value ends the preview and
     * preserves the redo branch.
     *
     * @param changes Settings changed by one user action.
     */
    patch(changes: Partial<S>): void {
        this.commit(this.apply(changes));
    }

    /**
     * Overlays temporary fields on the saved snapshot. Each preview starts from that snapshot
     * and leaves the URL untouched.
     *
     * @param changes Settings to preview, or null to end the preview.
     */
    preview(changes: Partial<S> | null): void {
        this.temporary.set(changes === null ? null : this.apply(changes));
    }

    /**
     * Restores this editor's defaults and removes inherited overrides in one undoable step.
     */
    reset(): void {
        this.commit({ ...this.defaults }, true, false);
    }

    /**
     * Undoes the latest change, stopping at the initial snapshot.
     */
    undo(): void {
        if (this.canUndo()) {
            this.restore(this.position() - 1);
        }
    }

    /**
     * Reapplies an undone change if no new edits have followed it.
     */
    redo(): void {
        if (this.canRedo()) {
            this.restore(this.position() + 1);
        }
    }

    /**
     * Locks a field against shuffling while allowing manual selection and undo.
     *
     * @param key Field in the current editor.
     */
    toggleLock(key: keyof S): void {
        const next = new Set(this.locked());
        if (next.has(key)) {
            next.delete(key);
        } else {
            next.add(key);
        }
        this.locks.set(next);
    }

    /**
     * Chooses an allowed option for each unlocked field and records one snapshot. Fields with
     * no available options keep their values.
     *
     * @param keys Fields to shuffle.
     * @param limits Additional constraints, such as limiting fonts to monospace families.
     */
    randomize(
        keys: readonly (keyof S)[] = this.keys,
        limits: Partial<DesignerChoices<S>> = {},
    ): void {
        const next = { ...this.committed() };
        for (const key of this.keys) {
            if (!keys.includes(key) || this.locked().has(key)) {
                continue;
            }
            const restriction = limits[key];
            const options = this.choices[key].filter(
                (option) => option !== next[key] && (!restriction || restriction.includes(option)),
            );
            if (options.length > 0) {
                next[key] = options[Math.floor(this.random() * options.length)];
            }
        }
        this.commit(next);
    }

    /**
     * Reads this page's settings from an absolute or relative link. As in Angular routing, a
     * trailing slash leaves the route unchanged. Ignores unrelated parameters and never visits
     * the supplied URL.
     *
     * @param source Editor link or query string beginning with a question mark.
     * @returns False for an empty query, an unknown page, or invalid settings.
     */
    importUrl(source: string): boolean {
        const input = source.trim();
        if (!input || input.startsWith('#')) {
            return false;
        }
        const page = this.address();
        let incoming: URL;
        try {
            incoming = new URL(input, page);
        } catch {
            return false;
        }
        if (
            !['http:', 'https:'].includes(incoming.protocol) ||
            Location.stripTrailingSlash(incoming.pathname) !==
                Location.stripTrailingSlash(page.pathname)
        ) {
            return false;
        }
        const result = this.parse(incoming);
        if (!result.valid) {
            return false;
        }
        if (!result.recognized) {
            // An editor URL using the default design can contain only environment parameters. A
            // lone question mark supplies no such URL.
            if (input.startsWith('?')) return false;
            if (incoming.search && incoming.search !== this.serialize(this.defaults).search) {
                return false;
            }
        }
        this.commit(result.settings, true, false);
        return true;
    }

    /**
     * Checks incoming values against the model's own keys so temporary previews and committed
     * changes follow the same rules.
     *
     * @param changes Values supplied by the controls.
     * @returns A new snapshot that leaves the previous one intact.
     */
    private apply(changes: Partial<S>): S {
        const next = { ...this.committed() };
        for (const key of this.keys) {
            const value = changes[key];
            if (value !== undefined && this.choices[key].includes(value)) {
                next[key] = value;
            }
        }
        return next;
    }

    /**
     * On first load, skips invalid values and keeps valid ones. Explicit imports also receive
     * an overall validity flag.
     *
     * @param url Full URL with optional settings.
     * @returns Settings, validation result, and whether the link includes any editor keys.
     */
    private parse(url: URL): { settings: S; valid: boolean; recognized: boolean } {
        const settings = { ...this.defaults };
        let valid = true;
        let recognized = false;
        for (const key of this.keys) {
            const values = url.searchParams.getAll(String(key));
            if (!values.length) {
                continue;
            }
            recognized = true;
            const value = this.choices[key].find((option) => option === values[0]);
            if (values.length !== 1 || value === undefined) {
                valid = false;
            } else {
                settings[key] = value;
            }
        }
        return { settings, valid, recognized };
    }

    /**
     * A new edit after undo removes only the redo branch. Duplicate snapshots, including
     * notifications from our own Location writes, leave history unchanged.
     *
     * @param next Validated settings.
     * @param publish Whether to synchronize the URL after the change.
     * @param inherited Keep overrides for incremental edits. A new recipe replaces them.
     */
    private commit(next: S, publish = true, inherited = this.inheritsProfile()): void {
        const current = this.committed();
        if (
            inherited === this.inheritsProfile() &&
            this.keys.every((key) => current[key] === next[key])
        ) {
            // A malformed link may already yield the default settings. Reset must still clean
            // up the URL without creating an undo step.
            this.restore(this.position(), publish);
            return;
        }
        const position = this.position() + 1;
        this.snapshots.length = position;
        this.snapshots.push({ settings: next, inherited });
        this.restore(position, publish);
    }

    /**
     * Restores a saved snapshot without adding a browser history entry. URL changes preserve
     * Angular's history state and the path under the base href.
     *
     * @param position Snapshot index in the history.
     * @param publish False when handling a URL change that has already occurred.
     */
    private restore(position: number, publish = true): void {
        this.temporary.set(null);
        this.position.set(position);
        if (publish && this.browser) {
            const { search, hash } = this.serialized();
            const current = this.location.path(true);
            const path = current.split(/[?#]/)[0] || '/';
            const next = path + search + hash;
            if (next !== current) {
                this.location.replaceState(next, '', this.location.getState());
            }
        }
    }

    /**
     * Builds a link from a snapshot. Preserves unrelated parameters and the fragment while
     * omitting editor settings at their default values.
     *
     * @param current Saved snapshot, or initial settings when validating an import.
     */
    private serialize(current: S): URL {
        const url = new URL(this.address());
        for (const key of this.keys) {
            url.searchParams.delete(String(key));
            if (current[key] !== this.defaults[key]) {
                url.searchParams.set(String(key), current[key]);
            }
        }
        return url;
    }

    /**
     * Reconstructs the public URL with the base href and page fragment. The server DOM exposes
     * the current request's document URL but throws on access to baseURI.
     */
    private readAddress(): URL {
        const path = this.location.prepareExternalUrl(this.location.path(true));
        return new URL(path, this.document.location.href);
    }
}

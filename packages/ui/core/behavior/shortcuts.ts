import {
    InjectionToken,
    computed,
    inject,
    isSignal,
    type Provider,
    type Signal,
} from '@angular/core';
import { EventPhase } from '@angular/core/primitives/event-dispatch';
import type { UiAction } from '../../utils/action';
import { createUiActions, type UiActionSet } from './actions';

export type UiShortcutMap = Readonly<Record<string, string | null>>;

/**
 * A shortcut map addresses application action IDs. A null entry explicitly unbinds
 * a parent shortcut. Rebinding an ID also removes its inherited combination.
 */
export interface UiShortcutOptions {
    /**
     * Enable keyboard dispatch in this scope.
     * @defaultValue true
     */
    readonly enabled?: boolean;
    /**
     * Map combinations such as mod+shift+f to stable IDs.
     * @defaultValue Action definitions
     */
    readonly bindings?: UiShortcutMap;
    /**
     * Permit modified shortcuts inside editable controls. Bare keys remain reserved for typing.
     * @defaultValue false
     */
    readonly allowInEditable?: boolean;
}

/**
 * Empty defaults preserve existing action sets and install no listeners.
 */
export const UI_SHORTCUTS = new InjectionToken<Signal<UiShortcutOptions>>('UI_SHORTCUTS', {
    providedIn: 'root',
    factory: () => computed(() => ({})),
});

/**
 * Normalize modifier order, rejecting unknown modifiers, duplicate keys and incomplete chords.
 */
function chord(raw: string): string {
    const keys = raw
        .toLowerCase()
        .split('+')
        .map((key) => key.trim());
    const key = keys.pop();
    const modifiers = ['mod', 'ctrl', 'meta', 'alt', 'shift'];
    if (
        !key ||
        modifiers.includes(key) ||
        new Set(keys).size !== keys.length ||
        keys.some((part) => !modifiers.includes(part)) ||
        (keys.includes('mod') && (keys.includes('ctrl') || keys.includes('meta')))
    ) {
        throw new Error('Invalid shortcut: ' + raw);
    }
    return [...modifiers.filter((part) => keys.includes(part)), key].join('+');
}

/**
 * Register a map directly or supply reactive options for a user-editable keymap.
 * @example provideUiShortcuts({ 'mod+s': 'save', 'mod+k': 'search' })
 */
export function provideUiShortcuts(
    options: UiShortcutMap | UiShortcutOptions | Signal<UiShortcutOptions>,
): Provider {
    return {
        provide: UI_SHORTCUTS,
        /**
         * Merge by normalized key while leaving unrelated parent actions intact.
         */
        useFactory(): Signal<UiShortcutOptions> {
            const inherited = inject(UI_SHORTCUTS, { optional: true, skipSelf: true });
            return computed(() => {
                const parent = inherited?.();
                const configured = isSignal(options) ? options() : options;
                const local: UiShortcutOptions = isOptions(configured)
                    ? configured
                    : { bindings: configured };
                const bindings = { ...parent?.bindings };
                const rebound = new Set(Object.values(local.bindings ?? {}));
                for (const [key, id] of Object.entries(bindings)) {
                    if (id && rebound.has(id)) delete bindings[key];
                }
                const used = new Set<string>();
                for (const [raw, id] of Object.entries(local.bindings ?? {})) {
                    const key = chord(raw);
                    if (used.has(key)) throw new Error('Duplicate shortcut: ' + key);
                    used.add(key);
                    bindings[key] = id;
                }
                return { ...parent, ...local, bindings };
            });
        },
    };
}

/**
 * Distinguish the shorthand map from a settings object without inspecting action IDs.
 */
function isOptions(value: UiShortcutMap | UiShortcutOptions): value is UiShortcutOptions {
    return 'enabled' in value || 'bindings' in value || 'allowInEditable' in value;
}

/**
 * Derive menu hints from the same map used by the directive. A disabled scope hides hints.
 */
function withShortcuts<Id extends string>(
    items: readonly UiAction<Id>[],
    options: UiShortcutOptions,
): readonly UiAction<Id>[] {
    const bindings = options.bindings ?? {};
    const ids = new Map<string, string>();
    for (const [key, id] of Object.entries(bindings)) {
        if (!id) continue;
        if (ids.has(id)) throw new Error('Duplicate action binding: ' + id);
        ids.set(id, key);
    }
    const seen = new Set<string>();
    return items.map(({ shortcut, ...item }) => {
        if (options.enabled === false) return item;
        const fallback =
            shortcut && !Object.hasOwn(bindings, chord(shortcut)) ? shortcut : undefined;
        const key = ids.get(item.id) ?? fallback;
        if (!key) return item;
        const normalized = chord(key);
        if (seen.has(normalized)) throw new Error('Ambiguous shortcut: ' + key);
        seen.add(normalized);
        return { ...item, shortcut: key };
    });
}

/**
 * Create a live menu, command list and shortcut source inside an Angular injection context.
 * Keep createUiActions available for use outside Angular.
 */
export function injectUiActions<Id extends string>(
    read: () => readonly UiAction<Id>[],
    execute: (id: Id) => void,
): UiActionSet<Id> {
    const policy = inject(UI_SHORTCUTS);
    return createUiActions(() => withShortcuts(read(), policy()), execute);
}

/**
 * Compute once when the action list or keymap changes. Reserve disabled and unbound
 * keys too, so a physical-key fallback cannot steal a local character binding.
 */
export function shortcutIndex(
    actions: UiActionSet<string>,
    options: UiShortcutOptions,
): ReadonlyMap<string, string | null> {
    const index = new Map<string, string | null>();
    for (const key of Object.keys(options.bindings ?? {})) index.set(key, null);
    for (const action of withShortcuts(actions.items(), options)) {
        if (action.shortcut) index.set(chord(action.shortcut), action.id);
    }
    return index;
}

/**
 * Match an exact chord. Mod represents either primary modifier, never both at once.
 * Leave pre-hydration commands to the browser. Their event paths and original
 * focus scopes have expired, so a delayed command could act on the wrong record.
 * Ignore repeats, composition and AltGraph to preserve international text entry.
 */
export function shortcutAction(
    event: KeyboardEvent,
    index: ReadonlyMap<string, string | null>,
    options: UiShortcutOptions,
): string | undefined {
    if (
        event.eventPhase === EventPhase.REPLAY ||
        options.enabled === false ||
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        event.keyCode === 229 ||
        event.getModifierState('AltGraph')
    )
        return;
    const editable = event
        .composedPath()
        .some(
            (node) =>
                node instanceof HTMLElement &&
                (node.isContentEditable ||
                    node.matches(
                        'input, textarea, select, [role="textbox"], [contenteditable="true"]',
                    )),
        );
    if (editable && (!options.allowInEditable || !(event.ctrlKey || event.metaKey || event.altKey)))
        return;
    const key = event.key === ' ' ? 'space' : event.key.toLowerCase();
    const modifiers = [
        event.ctrlKey && 'ctrl',
        event.metaKey && 'meta',
        event.altKey && 'alt',
        event.shiftKey && 'shift',
    ].filter(Boolean);
    /**
     * Undefined leaves room for a fallback. Null represents a reserved or ambiguous key.
     */
    function match(letter: string): string | null | undefined {
        const exact = [...modifiers, letter].join('+');
        const specific = index.get(exact);
        if (event.ctrlKey === event.metaKey) return specific;
        const portable = index.get(exact.replace(/^(ctrl|meta)\+/u, 'mod+'));
        if (specific !== undefined && portable !== undefined) return null;
        return specific === undefined ? portable : specific;
    }
    const action = match(key);
    if (action !== undefined) return action ?? undefined;
    if (
        (event.ctrlKey || event.metaKey) &&
        /^Key[A-Z]$/u.test(event.code) &&
        /^\p{Letter}$/u.test(key) &&
        !/^\p{Script=Latin}$/u.test(key)
    ) {
        return match(event.code.slice(3).toLowerCase()) ?? undefined;
    }
    return undefined;
}

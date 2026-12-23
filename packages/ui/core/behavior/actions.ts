import { computed, type Signal } from '@angular/core';
import type { UiAction } from '../../utils/action';

/**
 * Projects the same command identity and enabled state into a toolbar, a menu or a virtual
 * command list. No document-level shortcut listeners are installed.
 */
export interface UiActionSet<Id extends string> {
    readonly items: Signal<readonly UiAction<Id>[]>;
    readonly options: Signal<
        readonly {
            readonly value: Id;
            readonly label: string;
            readonly disabled: boolean;
            readonly keywords: readonly string[];
        }[]
    >;

    /**
     * Accepts a string from a control's event. Unknown or disabled actions are ignored.
     * @returns True only if the application handler ran.
     */
    invoke(value: string): boolean;
}

/**
 * Re-evaluates the source only when a signal read by it changes. Dispatch always validates the
 * latest availability, including stale events from a closing popup.
 * @param read Current definitions in display order.
 * @param execute Host callback for a checked action ID.
 * @throws When two actions share an ID or an action has no accessible label.
 */
export function createUiActions<Id extends string>(
    read: () => readonly UiAction<Id>[],
    execute: (id: Id) => void,
): UiActionSet<Id> {
    const items = computed(() => {
        const definitions = read();
        const ids = new Set<string>();
        for (const item of definitions) {
            if (!item.id.trim() || !item.label.trim() || ids.has(item.id)) {
                throw new Error('Actions need unique, nonempty IDs and visible labels.');
            }
            ids.add(item.id);
        }
        return definitions;
    });
    const options = computed(() =>
        items().map(({ id, label, disabled, shortcut }) => ({
            value: id,
            label,
            disabled: disabled ?? false,
            keywords: shortcut ? [label, shortcut] : [label],
        })),
    );

    return {
        items,
        options,
        /**
         * Map the control's string back to the declared ID union by looking up its definition.
         */
        invoke(value: string): boolean {
            const item = items().find(({ id }) => id === value);
            if (!item || item.disabled) {
                return false;
            }
            execute(item.id);
            return true;
        },
    };
}

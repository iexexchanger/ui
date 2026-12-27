/**
 * Associates an action with a key or key combination, including browser shortcuts that have no
 * Angular handler.
 */
interface KeyboardAction {
    readonly keys: readonly string[];
    readonly description: string;
}

/** Describes controls where a key has different native and component-specific actions. */
export const KEYBOARD_GUIDES: ReadonlyMap<string, readonly KeyboardAction[]> = new Map([
    [
        'dialog',
        [
            {
                keys: ['Enter', 'Space', 'ArrowDown'],
                description: 'Open the focused trigger’s dialog.',
            },
            {
                keys: ['Tab'],
                description: 'Move between controls in the dialog. Hold Shift to move backwards.',
            },
            {
                keys: ['Escape'],
                description:
                    'Close the top dialog and return focus to its trigger unless Escape is disabled.',
            },
        ],
    ],
    [
        'number-field',
        [
            { keys: ['ArrowUp', 'ArrowDown'], description: 'Increase or decrease by one step.' },
            { keys: ['PageUp', 'PageDown'], description: 'Increase or decrease by 10 steps.' },
            {
                keys: ['Home', 'End'],
                description:
                    'Go to the first or last allowed value when a limit is set. Hold Shift to select text instead.',
            },
            {
                keys: ['Enter'],
                description: 'Confirm the number. A form can also submit on Enter.',
            },
        ],
    ],
    [
        'page-panel',
        [
            {
                keys: ['Enter', 'Space'],
                description: 'Open the compact panel from its trigger.',
            },
            {
                keys: ['Tab'],
                description:
                    'Move through the controls in the open panel. Hold Shift to go back. Inline controls follow the page’s tab order.',
            },
            {
                keys: ['Escape'],
                description:
                    'Dismiss the topmost overlay. Closing the panel returns focus to its trigger.',
            },
        ],
    ],
    [
        'radio-group',
        [
            { keys: ['Tab'], description: 'Move into or out of the group. Hold Shift to go back.' },
            { keys: ['Space'], description: 'Select the focused option.' },
            {
                keys: ['ArrowUp', 'ArrowDown'],
                description: 'Select the previous or next option, skipping disabled options.',
            },
            {
                keys: ['ArrowLeft', 'ArrowRight'],
                description: 'Move between options. The direction reverses in RTL.',
            },
            { keys: ['Home', 'End'], description: 'Select the first or last available option.' },
        ],
    ],
]);

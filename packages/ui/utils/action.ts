/**
 * Serializable description of an application action. Menus, keyboard shortcuts and toolbar
 * buttons can use the same identity and state. The application remains responsible for execution.
 * @typeParam Id Stable action key, independent of the localized label.
 */
export interface UiAction<Id extends string = string> {
    readonly id: Id;
    readonly label: string;
    readonly disabled?: boolean;
    readonly shortcut?: string;
}

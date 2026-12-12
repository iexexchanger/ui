/**
 * Side on which the combobox panel opens.
 */
export type UiComboboxSide = 'top' | 'right' | 'bottom' | 'left';

/**
 * Panel alignment relative to the trigger.
 */
export type UiComboboxAlign = 'start' | 'center' | 'end';

/**
 * Initial focus behavior when opening the panel.
 */
export type UiComboboxOpenFocusMode =
    | 'input'
    | 'first'
    | 'last'
    | 'panel'
    | 'first-active-descendant'
    | 'last-active-descendant';

/**
 * Standard styling or an accent for destructive actions.
 */
export type UiComboboxItemVariant = 'default' | 'destructive';

/**
 * Form value containing one option ID or a collection of IDs. Metadata and custom visual content
 * stay separate from the serializable value.
 */
export type UiComboboxValue = string | string[] | null;

/**
 * Labels are available before the portal opens and may come from a server. TypeScript's structural
 * typing permits additional fields.
 */
export type UiComboboxOption =
    | string
    | {
          readonly value: string;
          readonly label: string;
          readonly disabled?: boolean;
          /** Virtual rows include the group prefix in their search text and accessible name. */
          readonly group?: string;
          readonly keywords?: readonly string[];
      };

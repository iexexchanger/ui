/**
 * Scores a command for filtering. Zero hides the item and a positive score shows it. The score's
 * magnitude never changes DOM or keyboard order.
 */
export type UiCommandFilterFn = (
    value: string,
    search: string,
    keywords: string[],
) => number;

/**
 * Virtual command entry. `selected` emits its unique value. An optional group appears on each row
 * and participates in search.
 */
export type UiCommandOption =
    | string
    | {
          readonly value: string;
          readonly label: string;
          readonly keywords?: readonly string[];
          readonly disabled?: boolean;
          readonly group?: string;
      };

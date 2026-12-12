/**
 * A generated page number or ellipsis.
 */
export type UiPaginationGeneratedItem =
    | {
          type: 'page';
          value: number;
      }
    | {
          type: 'ellipsis';
          id: string;
      };

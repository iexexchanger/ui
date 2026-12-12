/**
 * One level in the trail. Entries with URLs use native links. Other entries emit button actions.
 * The final entry always represents the current page.
 */
export interface UiBreadcrumbItem {
    readonly label: string;
    readonly href?: string;
}

/**
 * Selects an earlier level by its index in the full path, even when collapsed. A router can call
 * `event.preventDefault()` to handle navigation itself.
 */
export interface UiBreadcrumbSelection {
    readonly item: UiBreadcrumbItem;
    readonly index: number;
    readonly event: MouseEvent;
}

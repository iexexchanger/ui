/**
 * Reveals a highlighted row inside its list or tree. Scrolling the page or parent dialog on
 * initial highlight would move the anchor before the user interacts.
 * @param element Rendered row element.
 * @param slot Slot of the scroll container for this component's projected content.
 */
export function revealListItem(
    element: HTMLElement,
    slot: 'command-list' | 'select-list' | 'combobox-list' | 'tree',
): void {
    const list = element.closest<HTMLElement>(`[data-slot="${slot}"]`);
    if (!list || list.clientHeight === 0 || list.scrollHeight <= list.clientHeight) {
        return;
    }

    const viewport = list.getBoundingClientRect();
    // Convert row coordinates to layout pixels before comparing them with the viewport. A panel
    // animation can scale the rendered rows.
    const scale = list.offsetHeight ? viewport.height / list.offsetHeight : 1;
    if (scale <= 0) {
        return;
    }

    const row = element.getBoundingClientRect();
    const top = viewport.top + list.clientTop * scale;
    const bottom = top + list.clientHeight * scale;
    if (row.top < top) {
        list.scrollTop += (row.top - top) / scale;
    } else if (row.bottom > bottom) {
        list.scrollTop += Math.min(row.bottom - bottom, row.top - top) / scale;
    }
}

/**
 * Follow layout changes on the group and on its projected controls. A menu or popover
 * can use display: contents, so observe the visible trigger in place of a boxless wrapper.
 * Reconnect when projection changes to avoid retaining controls that left the group.
 *
 * @param host Horizontal group whose direct children own the visible controls.
 * @returns Cleanup for destruction or a switch to vertical orientation.
 */
export function observeButtonGroupRows(host: HTMLElement): () => void {
    const controls = new Map<Element, Element>();
    let frame: number | undefined;
    const resize = new ResizeObserver(schedule);
    const mutation = new MutationObserver(connect);
    mutation.observe(host, { childList: true });
    connect();

    /**
     * Rebuild the list of direct slots only when children are inserted, removed or moved.
     * Portal content and hidden helper inputs never participate in a joined border.
     */
    function connect(): void {
        resize.disconnect();
        clearEdges();
        controls.clear();
        resize.observe(host);
        for (const slot of host.children) {
            if (!slot.matches('[data-slot]:not([data-slot$="content"], [data-slot$="portal"])')) {
                continue;
            }
            const control = visibleControl(slot);
            controls.set(slot, control);
            resize.observe(control);
        }
        schedule();
    }

    /**
     * Apply wrapping after layout. A new row gap can itself notify ResizeObserver, so
     * deferring writes prevents a resize loop and coalesces changes within a frame.
     */
    function schedule(): void {
        if (frame === undefined) {
            frame = requestAnimationFrame(() => {
                frame = undefined;
                updateRows(controls);
            });
        }
    }

    /**
     * Remove only the hints owned by this group, including those on detached slots.
     */
    function clearEdges(): void {
        for (const slot of controls.keys()) {
            slot.removeAttribute('data-ui-row-start');
            slot.removeAttribute('data-ui-row-end');
        }
    }

    return () => {
        mutation.disconnect();
        resize.disconnect();
        if (frame !== undefined) {
            cancelAnimationFrame(frame);
        }
        clearEdges();
    };
}

/**
 * Read the trigger box for components with a boxless host. A nested group owns its
 * own borders and must be measured as a unit even when it contains several buttons.
 */
function visibleControl(slot: Element): Element {
    if (
        !slot.matches(
            '[data-slot="dropdown-menu"], [data-slot="popover"], [data-slot="select"], [data-slot="select-trigger"]',
        )
    ) {
        return slot;
    }
    return (
        slot.querySelector(':scope > button, :scope > [data-slot="select-trigger"] > button') ??
        slot
    );
}

/**
 * Determine line breaks from vertical overlap in viewport pixels. Equal top coordinates
 * are not required since controls of different heights may be vertically centered.
 * Collect all geometry first so applying one edge cannot move a later measurement.
 */
function updateRows(controls: ReadonlyMap<Element, Element>): void {
    const starts = new Set<Element>();
    const ends = new Set<Element>();
    let previous: Element | undefined;
    let bottom = 0;
    for (const [slot, control] of controls) {
        const bounds = control.getBoundingClientRect();
        if (bounds.width === 0 || bounds.height === 0) continue;
        if (previous && bounds.top >= bottom - 0.5) {
            ends.add(previous);
            starts.add(slot);
        }
        previous = slot;
        bottom = bounds.bottom;
    }
    for (const slot of controls.keys()) {
        slot.toggleAttribute('data-ui-row-start', starts.has(slot));
        slot.toggleAttribute('data-ui-row-end', ends.has(slot));
    }
}

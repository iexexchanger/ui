/**
 * Bind each component's local gap input without adding a runtime directive to every
 * container. One host binding keeps spacing consistent across layout and page components.
 */
export const layoutHost = { '[attr.data-gap]': 'gap()' };

/**
 * Keep hidden elements out of the layout and give long words a valid break opportunity.
 * Each host resolves its own scale so a parent cannot override a child's selected size.
 */
export const layoutStyles = `
    :host {
        --ui-layout-spacing: var(--ui-layout-gap-md, 1rem);
        box-sizing: border-box;
        min-inline-size: 0;
        gap: var(--ui-layout-spacing);
        overflow-wrap: anywhere;
    }
    :host([data-gap='sm']) {
        --ui-layout-spacing: var(--ui-layout-gap-sm, 0.5rem);
    }
    :host([data-gap='lg']) {
        --ui-layout-spacing: var(--ui-layout-gap-lg, 1.5rem);
    }
`;

/**
 * A single shrinkable column keeps projected children in source order.
 */
export const stackStyles = `
    :host(:not([hidden])) {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        align-content: start;
    }
`;

/**
 * Intrinsic wrapping responds to a narrow parent even on a wide desktop.
 */
export const clusterStyles = `
    :host(:not([hidden])) {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
    }
`;

/**
 * Checks whether a shortcut belongs to this sidebar or its mobile portal. Editors, nested modals,
 * and adjacent sidebars keep their own shortcuts.
 * @param event Bubbling keyboard event with platform modifiers.
 * @param key Letter pressed with Ctrl or Command. An empty value disables the shortcut.
 * @param host Sidebar root that identifies its document and provider scope.
 * @param popupId ID of the open mobile dialog, if any.
 * @param triggers External triggers registered for this sidebar.
 * @returns Whether the shortcut may toggle this sidebar.
 */
export function ownsSidebarShortcut(
    event: KeyboardEvent,
    key: string | null,
    host: HTMLElement,
    popupId: string | null,
    triggers: ReadonlySet<HTMLButtonElement>,
): boolean {
    if (
        !key ||
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.keyCode === 229 ||
        event.altKey ||
        event.shiftKey ||
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== key.toLowerCase()
    ) {
        return false;
    }
    const view = host.ownerDocument.defaultView;
    if (!view || !(event.target instanceof view.Element)) return true;
    const target = event.target;
    if (
        target.closest(
            'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [data-ui-keyboard-navigation-ignore]',
        )
    ) {
        return false;
    }
    const dialog = target.closest('[role="dialog"], [role="alertdialog"], dialog');
    if (dialog && !dialog.contains(host)) return dialog.id === popupId;
    // An explicit target takes precedence over a trigger's DOM position.
    // The directive refreshes registration when the target or layout changes.
    const trigger = target.closest('[data-slot="sidebar-trigger"]');
    if (trigger instanceof view.HTMLButtonElement) return triggers.has(trigger);
    // The provider's element and attribute selectors set the same marker.
    const providerSelector = '[data-slot="sidebar-wrapper"]';
    const owner = target.closest(`ui-sidebar, ${providerSelector}`);
    return !owner || owner === host || owner === host.closest(providerSelector);
}

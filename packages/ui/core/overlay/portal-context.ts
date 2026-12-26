/**
 * Each drawer owns its measurements and motion. Inherit styling such as --drawer-inset and
 * --drawer-content-max-height without letting a parent drawer size its child.
 */
const DRAWER_GEOMETRY_PROPERTIES = new Set<string>([
    '--drawer-height', '--drawer-frontmost-height', '--drawer-viewport-height',
    '--drawer-keyboard-inset', '--drawer-snap-point-offset', '--nested-drawers',
    '--drawer-swipe-movement-x', '--drawer-swipe-movement-y',
    '--drawer-swipe-progress', '--drawer-swipe-strength',
]);

/**
 * Distinguishes inherited styles from per-layer measurements and motion variables.
 * @param name Computed CSS property name on the source.
 * @returns Whether to copy the property into the portal.
 */
function isContextProperty(name: string): boolean {
    return name.startsWith('--') && !name.startsWith('--tw-') && !name.startsWith('--radix-')
        && !name.startsWith('--anchor-') && !name.startsWith('--available-')
        && !name.startsWith('--ui-popup-') && name !== '--transform-origin'
        && name !== '--ui-popover-max-height' && !DRAWER_GEOMETRY_PROPERTIES.has(name);
}

/**
 * Read a minimum set explicitly. Some DOM implementations omit inherited custom properties from
 * CSSStyleDeclaration. Discover other theme and density variables from computed styles without
 * coupling them to specific components.
 */
const CONTEXT_PROPERTIES = [
    '--background', '--foreground', '--card', '--card-foreground', '--popover', '--popover-foreground',
    '--primary', '--primary-foreground', '--secondary', '--secondary-foreground', '--muted', '--muted-foreground',
    '--accent', '--accent-foreground', '--destructive', '--border', '--input', '--input-background', '--ring', '--radius',
    '--success', '--warning', '--info', '--control-height', '--control-height-sm', '--control-height-lg',
    '--input-control-height', '--input-control-height-sm', '--input-control-height-lg',
] as const;

/** Use the same subscription and inheritance list so an open portal follows every scope edit. */
const PREFERENCE_ATTRIBUTES = ['data-ui-contrast', 'data-ui-density', 'data-ui-motion', 'data-ui-task'] as const;

/**
 * Preserves inherited styles when a portal moves under body. Watch attributes only on the source
 * and its ancestors so typing in the panel never triggers a CSS read. Stop observing on close but
 * retain styles during exit. The next connection clears local variables absent from its new
 * source.
 */
export class UiPortalContext {
    private source: HTMLElement | null = null;
    private target: HTMLElement | null = null;
    private observer: MutationObserver | null = null;
    /**
     * Remember the exact ancestor chain to detect moves on reconnect. Release it with the
     * subscription so the previous theme scope can be collected.
     */
    private ancestors: readonly HTMLElement[] = [];
    private stopObservingColorScheme: (() => void) | null = null;
    private onChange: (() => void) | undefined;
    private readonly properties = new WeakMap<HTMLElement, Set<string>>();
    private revision = 0;
    private queued = false;

    /**
     * Copies the current styles and watches the local scope. Reconnecting the same pair reuses
     * subscriptions. Moving the source or an ancestor switches observation to the new DOM chain.
     * @param source Element inheriting the caller's theme, density, and language.
     * @param target Portal wrapper outside that subtree.
     * @param onChange Optional callback after a batch of style updates.
     */
    connect(source: HTMLElement, target: HTMLElement, onChange?: () => void): void {
        const ancestors: HTMLElement[] = [];
        for (let element: HTMLElement | null = source; element; element = element.parentElement) {
            ancestors.push(element);
        }
        const sameAncestors = ancestors.length === this.ancestors.length &&
            ancestors.every((element, index) => element === this.ancestors[index]);
        if (this.source === source && this.target === target && sameAncestors) {
            this.onChange = onChange;
            this.synchronize();
            return;
        }
        this.disconnect();
        this.source = source;
        this.target = target;
        this.ancestors = ancestors;
        this.onChange = onChange;
        this.synchronize();
        const view = source.ownerDocument.defaultView;
        if (view?.MutationObserver) {
            this.observer = new view.MutationObserver(this.scheduleRefresh);
            for (const element of ancestors) {
                this.observer.observe(element, {
                    attributes: true,
                    attributeFilter: [
                        'class',
                        'style',
                        'dir',
                        'lang',
                        'data-theme',
                        'data-density',
                        ...PREFERENCE_ATTRIBUTES,
                    ],
                });
            }
        }
        const media = view?.matchMedia?.('(prefers-color-scheme: dark)');
        if (typeof media?.addEventListener === 'function' && typeof media.removeEventListener === 'function') {
            const remove = media.removeEventListener;
            media.addEventListener('change', this.scheduleRefresh);
            this.stopObservingColorScheme = () => remove.call(media, 'change', this.scheduleRefresh);
        }
    }

    /** Leave exit styles in place without retaining the closing DOM. */
    disconnect(): void {
        this.revision++;
        this.queued = false;
        this.observer?.disconnect();
        this.observer = null;
        this.ancestors = [];
        this.stopObservingColorScheme?.();
        this.stopObservingColorScheme = null;
        this.source = null;
        this.target = null;
        this.onChange = undefined;
    }

    /** Batch theme changes in the same turn into a single CSS update. */
    private readonly scheduleRefresh = (): void => {
        if (this.queued || !this.source || !this.target) return;
        this.queued = true;
        const revision = this.revision;
        queueMicrotask(() => {
            if (revision !== this.revision) return;
            this.queued = false;
            if (!this.source || !this.target) return;
            this.synchronize();
            this.onChange?.();
        });
    };

    /**
     * Reapply inherited context without moving the portal or its active control. Remove obsolete
     * attributes as well as variables after the source leaves an explicitly configured scope.
     */
    private synchronize(): void {
        const source = this.source;
        const target = this.target;
        if (!source || !target) return;
        const styles = source.ownerDocument.defaultView?.getComputedStyle(source);
        const theme = source.closest('.dark,.light');
        target.classList.toggle('dark', theme?.classList.contains('dark') === true);
        target.classList.toggle('light', theme?.classList.contains('light') === true);
        const direction = styles?.direction || source.closest('[dir]')?.getAttribute('dir') || 'ltr';
        target.dir = direction === 'rtl' ? 'rtl' : 'ltr';
        target.style.direction = target.dir;
        const language = source.closest('[lang]')?.getAttribute('lang');
        if (language !== null && language !== undefined) target.lang = language;
        else target.removeAttribute('lang');
        for (const attribute of PREFERENCE_ATTRIBUTES) {
            const value = source.closest('[' + attribute + ']')?.getAttribute(attribute);
            if (value == null) {
                target.removeAttribute(attribute);
            } else {
                target.setAttribute(attribute, value);
            }
        }
        target.style.fontFamily = styles?.fontFamily ?? '';
        target.style.fontFeatureSettings = styles?.fontFeatureSettings ?? '';

        const names = new Set<string>(CONTEXT_PROPERTIES);
        for (let index = 0; styles && index < styles.length; index++) {
            const name = styles.item(index);
            if (isContextProperty(name)) names.add(name);
        }
        const previous = this.properties.get(target) ?? new Set<string>();
        const copied = new Set<string>();
        for (const name of names) {
            const value = styles?.getPropertyValue(name).trim();
            if (value) {
                target.style.setProperty(name, value);
                copied.add(name);
            } else if (previous.has(name)) {
                target.style.removeProperty(name);
            }
        }
        for (const name of previous) {
            if (!copied.has(name)) target.style.removeProperty(name);
        }
        this.properties.set(target, copied);
    }
}

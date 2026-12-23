import { UiPortalContext } from '@ui/core/overlay';

/**
 * Creates a real DOM theme scope independently of Angular and layout.
 * @returns Source, target, ancestors, and resource owner for testing shared portal behavior.
 */
function createContext() {
    const outer = document.createElement('div');
    outer.className = 'dark';
    const scope = document.createElement('div');
    scope.className = 'light';
    scope.dir = 'rtl';
    scope.lang = 'ar';
    const source = document.createElement('button');
    source.style.cssText = '--accent: coral; --brand-color: purple; font-family: PortalFont; --available-height: 999px';
    scope.append(source);
    outer.append(scope);
    const target = document.createElement('div');
    target.style.setProperty('--available-height', '120px');
    document.body.append(outer, target);
    return { outer, scope, source, target, context: new UiPortalContext() };
}

async function flushMutations() {
    await Promise.resolve();
    await Promise.resolve();
}

describe('UiPortalContext local theme, language, and cleanup', () => {
    const contexts: UiPortalContext[] = [];
    afterEach(() => {
        for (const context of contexts.splice(0)) context.disconnect();
        document.body.replaceChildren();
        vi.restoreAllMocks();
    });

    it('tracks local preference changes while a panel is open and stops at disconnect', async () => {
        const { context, source, scope, outer, target } = createContext();
        contexts.push(context);
        outer.setAttribute('data-ui-density', 'default');
        scope.setAttribute('data-ui-task', 'touch');
        scope.setAttribute('data-ui-motion', 'reduced');
        context.connect(source, target);
        expect(target.getAttribute('data-ui-task')).toBe('touch');
        expect(target.getAttribute('data-ui-motion')).toBe('reduced');
        scope.setAttribute('data-ui-density', 'compact');
        scope.removeAttribute('data-ui-task');
        scope.removeAttribute('data-ui-motion');
        await flushMutations();
        expect(target.getAttribute('data-ui-density')).toBe('compact');
        expect(target.hasAttribute('data-ui-task')).toBe(false);
        expect(target.hasAttribute('data-ui-motion')).toBe(false);
        scope.removeAttribute('data-ui-density');
        await flushMutations();
        expect(target.getAttribute('data-ui-density')).toBe('default');
        context.disconnect();
        outer.setAttribute('data-ui-density', 'comfortable');
        await flushMutations();
        expect(target.getAttribute('data-ui-density')).toBe('default');
    });

    it('uses the nearest light theme and copies local tokens while preserving layer geometry', () => {
        const { context, source, target } = createContext();
        contexts.push(context);
        context.connect(source, target);
        expect(target.classList.contains('light')).toBe(true);
        expect(target.classList.contains('dark')).toBe(false);
        expect(target.dir).toBe('rtl');
        expect(target.lang).toBe('ar');
        expect(target.style.fontFamily).toBe('PortalFont');
        expect(target.style.getPropertyValue('--accent')).toBe('coral');
        expect(target.style.getPropertyValue('--brand-color')).toBe('purple');
        expect(target.style.getPropertyValue('--available-height')).toBe('120px');
    });

    it('updates the open layer after attribute changes without replacing the DOM', async () => {
        const { context, scope, source, target } = createContext();
        contexts.push(context);
        const changed = vi.fn();
        context.connect(source, target, changed);
        scope.className = 'dark';
        scope.dir = 'ltr';
        scope.lang = 'ru';
        source.style.setProperty('--accent', 'blue');
        source.style.removeProperty('--brand-color');
        await flushMutations();
        expect(target.classList.contains('dark')).toBe(true);
        expect(target.classList.contains('light')).toBe(false);
        expect(target.dir).toBe('ltr');
        expect(target.lang).toBe('ru');
        expect(target.style.getPropertyValue('--accent')).toBe('blue');
        expect(target.style.getPropertyValue('--brand-color')).toBe('');
        expect(changed).toHaveBeenCalledTimes(1);
    });

    it.each(['source', 'ancestor'] as const)(
        'reconnects observation after moving %s into another theme scope',
        async (moved) => {
            const { context, outer, scope, source, target } = createContext();
            contexts.push(context);
            const changed = vi.fn();
            const nextScope = document.createElement('section');
            nextScope.className = 'dark';
            nextScope.lang = 'en';
            document.body.append(nextScope);
            if (moved === 'ancestor') {
                scope.className = '';
                scope.removeAttribute('lang');
            }
            context.connect(source, target, changed);

            nextScope.append(moved === 'source' ? source : scope);
            context.connect(source, target, changed);
            expect(target.classList.contains('dark')).toBe(true);
            expect(target.lang).toBe('en');
            nextScope.className = 'light';
            nextScope.lang = 'fr';
            await flushMutations();

            expect(target.classList.contains('light')).toBe(true);
            expect(target.lang).toBe('fr');
            expect(changed).toHaveBeenCalledTimes(1);
            changed.mockClear();
            outer.className = 'light';
            await flushMutations();
            expect(changed).not.toHaveBeenCalled();
        },
    );

    it('preserves Drawer geometry while transferring custom styles', () => {
        const { context, source, target } = createContext();
        contexts.push(context);
        const geometryProperties = [
            '--drawer-height', '--drawer-frontmost-height', '--drawer-viewport-height',
            '--drawer-keyboard-inset', '--drawer-snap-point-offset', '--nested-drawers',
            '--drawer-swipe-movement-x', '--drawer-swipe-movement-y',
            '--drawer-swipe-progress', '--drawer-swipe-strength',
        ];
        for (const property of geometryProperties) {
            source.style.setProperty(property, '999');
            target.style.setProperty(property, '120');
        }
        source.style.setProperty('--drawer-content-max-height', '30rem');
        source.style.setProperty('--drawer-inset', '1rem');
        source.style.setProperty('--drawer-overlay-min-opacity', '0.2');

        context.connect(source, target);

        for (const property of geometryProperties) {
            expect(target.style.getPropertyValue(property)).toBe('120');
        }
        expect(target.style.getPropertyValue('--drawer-content-max-height')).toBe('30rem');
        expect(target.style.getPropertyValue('--drawer-inset')).toBe('1rem');
        expect(target.style.getPropertyValue('--drawer-overlay-min-opacity')).toBe('0.2');
    });

    it('removes stale variables and language settings when reusing a pane', () => {
        const { context, source, target } = createContext();
        contexts.push(context);
        context.connect(source, target);
        const other = document.createElement('button');
        document.body.append(other);
        context.connect(other, target);
        expect(target.hasAttribute('lang')).toBe(false);
        expect(target.style.getPropertyValue('--brand-color')).toBe('');
        expect(target.style.getPropertyValue('--accent')).toBe('');
        expect(target.style.getPropertyValue('--available-height')).toBe('120px');
    });

    it('ignores queued changes during the exit animation after disconnect', async () => {
        const { context, source, target } = createContext();
        contexts.push(context);
        const changed = vi.fn();
        context.connect(source, target, changed);
        source.style.setProperty('--accent', 'blue');
        // The observer runs in the first microtask. The CSS update runs in the next one.
        await Promise.resolve();
        context.disconnect();
        await flushMutations();
        expect(target.style.getPropertyValue('--accent')).toBe('coral');
        expect(changed).not.toHaveBeenCalled();
    });

    it('releases the observer and media listener without duplicating subscriptions on reconnect', async () => {
        const { context, source, target } = createContext();
        contexts.push(context);
        const media = new EventTarget();
        const add = vi.spyOn(media, 'addEventListener');
        const remove = vi.spyOn(media, 'removeEventListener');
        vi.stubGlobal('matchMedia', vi.fn(() => media));
        const observe = vi.spyOn(MutationObserver.prototype, 'observe');
        const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect');
        const changed = vi.fn();
        try {
            context.connect(source, target, changed);
            const observations = observe.mock.calls.length;
            context.connect(source, target, changed);
            expect(observe).toHaveBeenCalledTimes(observations);
            expect(add).toHaveBeenCalledTimes(1);
            media.dispatchEvent(new Event('change'));
            await flushMutations();
            expect(changed).toHaveBeenCalledTimes(1);
            context.disconnect();
            expect(disconnect).toHaveBeenCalledTimes(1);
            expect(remove).toHaveBeenCalledWith('change', add.mock.calls[0][1]);
            source.style.setProperty('--accent', 'blue');
            media.dispatchEvent(new Event('change'));
            await flushMutations();
            expect(changed).toHaveBeenCalledTimes(1);
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('avoids obsolete media subscriptions when EventTarget is unavailable', async () => {
        const { context, source, target } = createContext();
        contexts.push(context);
        const media = { addListener: vi.fn(), removeListener: vi.fn() };
        vi.stubGlobal('matchMedia', vi.fn(() => media));
        try {
            const changed = vi.fn();
            context.connect(source, target, changed);
            expect(media.addListener).not.toHaveBeenCalled();
            source.style.setProperty('--accent', 'blue');
            await flushMutations();
            expect(changed).toHaveBeenCalledTimes(1);
            context.disconnect();
            context.disconnect();
            expect(media.removeListener).not.toHaveBeenCalled();
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('works without media events in a DOM with read-only matchMedia', async () => {
        const { context, source, target } = createContext();
        contexts.push(context);
        vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })));
        try {
            expect(() => context.connect(source, target)).not.toThrow();
            source.style.setProperty('--accent', 'blue');
            await flushMutations();
            expect(target.style.getPropertyValue('--accent')).toBe('blue');
            expect(() => context.disconnect()).not.toThrow();
        } finally {
            vi.unstubAllGlobals();
        }
    });
});

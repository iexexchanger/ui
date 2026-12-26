import { TestBed } from '@angular/core/testing';
import { EventPhase } from '@angular/core/primitives/event-dispatch';
import { By } from '@angular/platform-browser';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { provideUi } from '@ui/components/drawer';
import { registerUiLayer } from '@ui/core/overlay';
import { injectUiActions, UiShortcutsDirective, provideUiShortcuts } from '@ui/core/behavior';

/**
 * Let real bubbling decide which action scope handles a shortcut.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiShortcutsDirective],
    template:
        '<section [uiShortcuts]="actions"><button type="button">Save</button><input /></section>',
})
class ShortcutHost {
    readonly disabled = signal(false);
    readonly execute = vi.fn();
    readonly actions = injectUiActions(
        () => [{ id: 'save', label: 'Save', disabled: this.disabled() }],
        this.execute,
    );
}

/**
 * Dispatch an actual cancelable shortcut so the test can observe native suppression.
 */
function press(node: Element, options: KeyboardEventInit = {}): boolean {
    return node.dispatchEvent(
        new KeyboardEvent('keydown', {
            key: 's',
            ctrlKey: true,
            bubbles: true,
            cancelable: true,
            ...options,
        }),
    );
}

describe('Configured actions', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('shares live shortcut labels between menus and command search', () => {
        const shortcuts = signal<{ bindings: Record<string, string> }>({
            bindings: { 'mod+s': 'save' },
        });
        const options = { layout: {}, shortcuts };
        TestBed.configureTestingModule({ providers: provideUi(options) });
        const actions = TestBed.runInInjectionContext(() =>
            injectUiActions(() => [{ id: 'save', label: 'Save' }], vi.fn()),
        );
        expect(actions.items()[0].shortcut).toBe('mod+s');
        expect(actions.options()[0].keywords).toContain('mod+s');
        shortcuts.set({ bindings: { 'mod+enter': 'save' } });
        expect(actions.items()[0].shortcut).toBe('mod+enter');
    });

    it('keeps modified Latin shortcuts available on Cyrillic layouts and prefers explicit letters', async () => {
        const options = signal<{ bindings: Record<string, string> }>({
            bindings: { 'mod+s': 'save' },
        });
        TestBed.configureTestingModule({ providers: [provideUiShortcuts(options)] });
        const fixture = TestBed.createComponent(ShortcutHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(press(root.querySelector('button') ?? root, { key: 'ы', code: 'KeyS' })).toBe(false);
        expect(fixture.componentInstance.execute).toHaveBeenCalledOnce();
        options.set({ bindings: { 'mod+s': 'save', 'mod+ы': 'reserved' } });
        await fixture.whenStable();
        expect(press(root.querySelector('button') ?? root, { key: 'ы', code: 'KeyS' })).toBe(true);
        expect(fixture.componentInstance.execute).toHaveBeenCalledOnce();
    });

    it('ignores shortcuts queued before hydration without reading a stale event path', async () => {
        TestBed.configureTestingModule({ providers: [provideUiShortcuts({ 'mod+s': 'save' })] });
        const fixture = TestBed.createComponent(ShortcutHost);
        await fixture.whenStable();
        const scope = fixture.debugElement.query(By.directive(UiShortcutsDirective));
        const event = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true });
        Object.defineProperty(event, 'eventPhase', { value: EventPhase.REPLAY });
        const path = vi.spyOn(event, 'composedPath');
        scope.triggerEventHandler('keydown', event);
        expect(path).not.toHaveBeenCalled();
        expect(fixture.componentInstance.execute).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });

    it('ignores editors, disabled actions, composition, auto-repeat and background scopes', async () => {
        TestBed.configureTestingModule({ providers: [provideUiShortcuts({ 'mod+s': 'save' })] });
        const fixture = TestBed.createComponent(ShortcutHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const button = root.querySelector('button');
        const input = root.querySelector('input');
        if (!button || !input) throw new Error('Missing shortcut targets');
        expect(press(button)).toBe(false);
        expect(press(button, { ctrlKey: false, metaKey: true })).toBe(false);
        expect(press(input)).toBe(true);
        expect(press(button, { isComposing: true })).toBe(true);
        expect(press(button, { repeat: true })).toBe(true);
        const release = registerUiLayer(document.createElement('div'));
        try {
            expect(press(button)).toBe(true);
        } finally {
            release();
        }
        fixture.componentInstance.disabled.set(true);
        expect(press(button)).toBe(true);
        expect(fixture.componentInstance.execute).toHaveBeenCalledTimes(2);
    });
});

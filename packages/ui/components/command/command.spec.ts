import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiCommandComponent, UiCommandGroupComponent, UiCommandInputComponent, UiCommandItemComponent, UiCommandListComponent } from '@ui/components/command';

@Component({
    imports: [UiCommandComponent, UiCommandInputComponent, UiCommandItemComponent, UiCommandListComponent],
    template: `
        <ui-command>
            <ui-command-input />
            <ui-command-list>
                @for (value of values(); track value) {
                    <ui-command-item [value]="value" (selected)="selected.push($event)">{{ value }}</ui-command-item>
                }
            </ui-command-list>
        </ui-command>
    `,
})
class CommandHost {
    readonly values = signal(['日本', 'second', 'third']);
    readonly selected: string[] = [];
}

/**
 * Change a mounted group's ID while keeping its commands. Search filtering verifies that the group
 * remains associated with its registered items.
 */
@Component({
    imports: [UiCommandComponent, UiCommandGroupComponent, UiCommandInputComponent, UiCommandItemComponent, UiCommandListComponent],
    template: `
        <ui-command>
            <ui-command-input />
            <ui-command-list>
                <ui-command-group [id]="groupId()" heading="Команды">
                    <ui-command-item value="alpha">Alpha</ui-command-item>
                </ui-command-group>
            </ui-command-list>
        </ui-command>
    `,
})
class CommandGroupHost {
    readonly groupId = signal<string | null>('first');
}

describe('Command input and keyboard order', () => {
    it('keeps commands visible when the group ID changes or resets', async () => {
        const fixture = TestBed.createComponent(CommandGroupHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const group = root.querySelector<HTMLElement>('ui-command-group');
        const input = root.querySelector('input');
        if (!group || !input) throw new Error('Missing Command group or search field.');
        for (const id of ['second', null]) {
            fixture.componentInstance.groupId.set(id);
            await fixture.whenStable();
            expect(group.style.display).not.toBe('none');
            input.value = 'missing';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            await fixture.whenStable();
            expect(group.style.display).toBe('none');
            input.value = 'alpha';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            await fixture.whenStable();
            expect(group.style.display).not.toBe('none');
        }
    });

    it.each(['Home', 'End'])('preserves text selection on Shift+%s', async (key) => {
        const fixture = TestBed.createComponent(CommandHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const input = root.querySelector('input');
        if (!input) throw new Error('Missing Command search field.');
        input.focus();
        input.value = 'editing';
        input.setSelectionRange(2, 4);
        const activeItem = input.getAttribute('aria-activedescendant');
        const event = new KeyboardEvent('keydown', { key, shiftKey: true, bubbles: true, cancelable: true });
        input.dispatchEvent(event);
        await fixture.whenStable();
        expect(event.defaultPrevented).toBe(false);
        expect(input.getAttribute('aria-activedescendant')).toBe(activeItem);
        expect(fixture.componentInstance.selected).toEqual([]);
    });

    it.each<KeyboardEventInit>([
        { altKey: true },
        { ctrlKey: true },
        { metaKey: true },
        { shiftKey: true },
        { isComposing: true },
        { keyCode: 229 },
    ])('leaves system shortcuts and IME input untouched for %j', async (options) => {
        const fixture = TestBed.createComponent(CommandHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const input = root.querySelector('input');
        if (!input) throw new Error('Missing Command search field.');
        const activeItem = input.getAttribute('aria-activedescendant');
        for (const key of ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter']) {
            const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options });
            input.dispatchEvent(event);
            await fixture.whenStable();
            expect(event.defaultPrevented).toBe(false);
            expect(input.getAttribute('aria-activedescendant')).toBe(activeItem);
            expect(fixture.componentInstance.selected).toEqual([]);
        }
    });

    it('ignores Enter when confirming composition or when the event is canceled', async () => {
        const fixture = TestBed.createComponent(CommandHost);
        await fixture.whenStable();
        const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
        const composing = new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true });
        input.dispatchEvent(composing);
        const canceled = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
        canceled.preventDefault();
        input.dispatchEvent(canceled);
        expect(fixture.componentInstance.selected).toEqual([]);
        expect(composing.defaultPrevented).toBe(false);
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        expect(fixture.componentInstance.selected).toEqual(['日本']);
    });

    it('follows DOM order for Home and arrow keys after an @for reorder', async () => {
        const fixture = TestBed.createComponent(CommandHost);
        await fixture.whenStable();
        fixture.componentInstance.values.set(['third', 'second', '日本']);
        await fixture.whenStable();
        const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
        for (const key of ['Home', 'ArrowDown', 'Enter']) {
            input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
        }
        expect(fixture.componentInstance.selected).toEqual(['second']);
    });
});

/**
 * The list container starts offscreen. Keyboard navigation should reveal hidden items without
 * scrolling any ancestors.
 */
it('scrolls only the Command region containing the highlighted row', async () => {
    const fixture = TestBed.createComponent(CommandHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const input = root.querySelector('input');
    const list = root.querySelector<HTMLElement>('ui-command-list');
    const last = root.querySelector<HTMLElement>('ui-command-item:last-of-type');
    if (!input || !list || !last) {
        throw new Error('Missing input or command list in the fixture.');
    }
    const scrollPage = vi.fn();
    last.scrollIntoView = scrollPage;
    vi.spyOn(list, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 900, 200, 60));
    vi.spyOn(last, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 960, 200, 30));
    Object.defineProperties(list, {
        clientHeight: { value: 60 },
        offsetHeight: { value: 60 },
        scrollHeight: { value: 90 },
    });
    input.focus();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(scrollPage).not.toHaveBeenCalled();
    expect(list.scrollTop).toBe(30);
    expect(input.getAttribute('aria-activedescendant')).toBe(last.id);
});

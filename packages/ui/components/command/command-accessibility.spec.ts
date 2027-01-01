import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiCommandComponent,
    UiCommandEmptyComponent,
    UiCommandInputComponent,
    UiCommandItemComponent,
    UiCommandListComponent,
} from '@ui/components/command';

/**
 * Exercise the transition between a list of options and a no-results message using a realistic
 * search layout and local data.
 */
@Component({
    imports: [
        UiCommandComponent,
        UiCommandEmptyComponent,
        UiCommandInputComponent,
        UiCommandItemComponent,
        UiCommandListComponent,
    ],
    template: `
        <ui-command>
            <ui-command-input aria-label="Команды" />
            <ui-command-list>
                <ui-command-empty text="Совпадений нет" />
                <ui-command-item value="Calendar">Calendar</ui-command-item>
            </ui-command-list>
        </ui-command>
    `,
})
class CommandAccessibilityHost {}

/**
 * A consumer supplies a rich message alongside a fallback for the same empty state.
 * Keep the query in the consumer so a late update exercises projected bindings.
 */
@Component({
    imports: [UiCommandComponent, UiCommandListComponent, UiCommandEmptyComponent],
    template: `
        <ui-command>
            <ui-command-list>
                <ui-command-empty text="Nothing found">
                    No matches for
                    <strong>{{ query() }}</strong>
                </ui-command-empty>
            </ui-command-list>
        </ui-command>
    `,
})
class ProjectedCommandMessageHost {
    readonly query = signal('Calendar');
}

describe('Command empty results', () => {
    it('keeps projected content live and gives it precedence over the fallback', async () => {
        const fixture = TestBed.createComponent(ProjectedCommandMessageHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const empty = root.querySelector('ui-command-empty');
        if (!empty) throw new Error('Missing Command empty state.');

        expect(empty.getAttribute('role')).toBe('status');
        expect(empty.textContent?.trim()).toBe('No matches for Calendar');
        const query = empty.querySelector('strong');
        expect(query).not.toBeNull();
        fixture.componentInstance.query.set('Messages');
        await fixture.whenStable();
        expect(empty.querySelector('strong')).toBe(query);
        expect(empty.textContent?.trim()).toBe('No matches for Messages');
    });

    it('collapses the empty listbox and restores its association when the search clears', async () => {
        const fixture = TestBed.createComponent(CommandAccessibilityHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const input = root.querySelector<HTMLInputElement>('input');
        const list = root.querySelector<HTMLElement>('ui-command-list');
        const empty = root.querySelector<HTMLElement>('ui-command-empty');
        if (!input || !list || !empty) {
            throw new Error('Missing Command search controls.');
        }
        const listId = list.id;

        input.value = 'missing';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();

        expect(input.getAttribute('aria-expanded')).toBe('false');
        expect(input.getAttribute('aria-controls')).toBeNull();
        expect(input.getAttribute('aria-activedescendant')).toBeNull();
        expect(list.getAttribute('role')).toBeNull();
        expect(empty.getAttribute('role')).toBe('status');
        expect(empty.textContent).toContain('Совпадений нет');

        input.value = '';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();

        expect(list.getAttribute('role')).toBe('listbox');
        expect(input.getAttribute('aria-expanded')).toBe('true');
        expect(input.getAttribute('aria-controls')).toBe(listId);
    });
});

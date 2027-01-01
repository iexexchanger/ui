import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiSwipeActionsComponent } from '@ui/components/swipe-actions';

/**
 * A projected editor can use Escape to dismiss its input method or a suggestion list
 * before the enclosing row handles a separate dismissal request.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiSwipeActionsComponent],
    template: `
        <ui-swipe-actions [(open)]="open" [actions]="actions">
            <input aria-label="Row note" />
        </ui-swipe-actions>
    `,
})
class EditableRow {
    readonly open = signal(true);
    readonly actions = [{ id: 'pin', label: 'Pin' }];
}

describe('Swipe Actions with an inline editor', () => {
    it('keeps composing and previously handled Escape events with the editor', async () => {
        const fixture = TestBed.createComponent(EditableRow);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const editor = root.querySelector('input');
        const toggle = root.querySelector('button[aria-expanded]');
        if (!editor || !toggle) {
            throw new Error('Expected both the inline editor and the action toggle.');
        }
        editor.focus();
        for (const state of [{ isComposing: true }, { keyCode: 229 }]) {
            const escape = new KeyboardEvent('keydown', {
                key: 'Escape',
                bubbles: true,
                cancelable: true,
                ...state,
            });
            editor.dispatchEvent(escape);
            await fixture.whenStable();
            expect(escape.defaultPrevented).toBe(false);
            expect(fixture.componentInstance.open()).toBe(true);
            expect(document.activeElement).toBe(editor);
        }
        const handled = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        handled.preventDefault();
        editor.dispatchEvent(handled);
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(true);
        expect(document.activeElement).toBe(editor);

        const dismiss = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        editor.dispatchEvent(dismiss);
        await fixture.whenStable();
        expect(dismiss.defaultPrevented).toBe(true);
        expect(fixture.componentInstance.open()).toBe(false);
        expect(document.activeElement).toBe(toggle);
    });
});

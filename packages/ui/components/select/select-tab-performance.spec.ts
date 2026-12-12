import { TestBed } from '@angular/core/testing';
import { UiSelectComponent } from '@ui/components/select';

/**
 * Check native tab order when leaving a portal relative to its registered trigger. Use native
 * radios grouped by name and form owner.
 */
describe('Select linear-time search for adjacent tab stops', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        TestBed.resetTestingModule();
    });

    it('groups 500 radios in one pass and reuses ancestor visibility checks', async () => {
        const fixture = TestBed.createComponent(UiSelectComponent);
        await fixture.whenStable();
        const form = document.createElement('form');
        const trigger = document.createElement('button');
        trigger.type = 'button';
        form.append(trigger);
        for (let index = 0; index < 500; index++) {
            const radio = document.createElement('input');
            radio.type = 'radio';
            radio.name = 'group';
            radio.checked = index === 499;
            form.append(radio);
        }
        document.body.append(form);
        const checked = form.querySelector('input:checked');
        const select = fixture.componentInstance;
        select.registerTrigger(trigger);
        select.openMenu();
        await fixture.whenStable();
        try {
            const names = vi.spyOn(HTMLInputElement.prototype, 'name', 'get');
            const styles = vi.spyOn(window, 'getComputedStyle');
            const event = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
            select.onContentKeydown(event);
            const nameReads = names.mock.calls.length;
            const styleReads = styles.mock.calls.length;
            await fixture.whenStable();
            expect(document.activeElement).toBe(checked);
            expect(event.defaultPrevented).toBe(true);
            expect(nameReads).toBeLessThanOrEqual(2000);
            expect(styleReads).toBeLessThanOrEqual(1032);
        } finally {
            form.remove();
        }
    });

    it('respects positive tabindex, separate radio owners, and hidden groups', async () => {
        const fixture = TestBed.createComponent(UiSelectComponent);
        await fixture.whenStable();
        const first = document.createElement('form'),
            second = document.createElement('form');
        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.tabIndex = 2;
        first.append(trigger);
        const expected = document.createElement('input');
        expected.type = 'radio';
        expected.name = 'same';
        expected.checked = true;
        expected.tabIndex = 3;
        first.append(expected);
        const other = document.createElement('input');
        other.type = 'radio';
        other.name = 'same';
        other.checked = true;
        other.tabIndex = 1;
        second.append(other);
        const hidden = document.createElement('div');
        hidden.style.display = 'none';
        const unavailable = document.createElement('button');
        unavailable.tabIndex = 3;
        hidden.append(unavailable);
        first.prepend(hidden);
        document.body.append(first, second);
        const select = fixture.componentInstance;
        select.registerTrigger(trigger);
        select.openMenu();
        await fixture.whenStable();
        try {
            select.onContentKeydown(new KeyboardEvent('keydown', { key: 'Tab', cancelable: true }));
            await fixture.whenStable();
            expect(document.activeElement).toBe(expected);
            select.openMenu();
            await fixture.whenStable();
            select.onContentKeydown(
                new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, cancelable: true }),
            );
            await fixture.whenStable();
            expect(document.activeElement).toBe(other);
        } finally {
            first.remove();
            second.remove();
        }
    });
});

/**
 * The next native tab stop may lack a tabindex attribute. As in Dialog, account for a summary
 * element immediately following the trigger.
 */
it('keeps summary in the native tab order when leaving Select', async () => {
    const fixture = TestBed.createComponent(UiSelectComponent);
    await fixture.whenStable();
    const group = document.createElement('section');
    const trigger = document.createElement('button');
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Дополнительные параметры';
    details.append(summary);
    group.append(trigger, details, document.createElement('button'));
    document.body.append(group);
    try {
        const select = fixture.componentInstance;
        select.registerTrigger(trigger);
        select.openMenu();
        await fixture.whenStable();
        select.onContentKeydown(new KeyboardEvent('keydown', { key: 'Tab', cancelable: true }));
        await fixture.whenStable();
        expect(document.activeElement).toBe(summary);
    } finally {
        group.remove();
    }
});

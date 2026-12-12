import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
} from '@ui/components/select';
import type { UiSelectChangeEvent, UiSelectOption, UiSelectValue } from '@ui/components/select';

/**
 * Check the same typeahead behavior for projected and virtual options. A closed single-select
 * changes its value without mounting a popup or moving focus.
 */
@Component({
    imports: [UiSelectComponent, UiSelectContentComponent, UiSelectItemComponent, UiSelectTriggerComponent],
    template: `
        <ui-select [virtualScroll]="virtual()" [items]="options()" [(value)]="value"
            (valueChangeDetails)="onChange($event)">
            <ui-select-trigger aria-label="Текстовый поиск">Выбрать</ui-select-trigger>
            <ui-select-content>
                @if (!virtual()) {
                    @for (option of options(); track option.value) {
                        <ui-select-item [value]="option.value" [disabled]="option.disabled ?? false">
                            {{ option.label }}
                        </ui-select-item>
                    }
                }
            </ui-select-content>
        </ui-select>
    `,
})
class SdkTypeaheadHost {
    readonly virtual = signal(false);
    readonly value = signal<UiSelectValue>(null);
    readonly options = signal<readonly UiSelectOption[]>([]);
    readonly changes: UiSelectValue[] = [];
    cancel = false;

    /**
     * Observe the user's request before committing the value so cancellation can be tested.
     *
     * @param details Selection request shared by the model and Angular Forms.
     */
    onChange(details: UiSelectChangeEvent): void {
        this.changes.push(details.value);
        if (this.cancel) {
            details.cancel();
        }
    }
}

/**
 * Find the closed Select's native button without reading internal state.
 *
 * @param fixture Angular fixture.
 * @returns Focusable button for dispatching keyboard events.
 * @throws If the component did not create a trigger.
 */
function typeaheadTrigger(fixture: ComponentFixture<SdkTypeaheadHost>): HTMLButtonElement {
    const button = (fixture.nativeElement as HTMLElement).querySelector('button');
    if (!button) {
        throw new Error('Missing native Select trigger.');
    }
    return button;
}

/**
 * Send a printable key through the DOM and preserve the browser's cancellation flag.
 *
 * @param trigger Native selection button.
 * @param key One character in the typeahead sequence.
 * @returns The handled event for checking scroll or submit prevention.
 */
function typeaheadKey(trigger: HTMLElement, key: string): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    trigger.dispatchEvent(event);
    return event;
}

describe.each([false, true])('Select independent typeahead with virtual=%s', (virtual) => {
    it('matches accented labels using an unaccented letter and skips disabled options', async () => {
        const fixture = TestBed.createComponent(SdkTypeaheadHost);
        fixture.componentInstance.virtual.set(virtual);
        fixture.componentInstance.options.set([
            { value: 'blocked', label: 'Eager', disabled: true },
            { value: 'eclair', label: 'Éclair' },
            { value: 'lime', label: 'Lime' },
        ]);
        await fixture.whenStable();
        const trigger = typeaheadTrigger(fixture);
        trigger.focus();

        const event = typeaheadKey(trigger, 'e');
        await fixture.whenStable();

        expect(fixture.componentInstance.value()).toBe('eclair');
        expect(fixture.componentInstance.changes).toEqual(['eclair']);
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(trigger);
        expect(event.defaultPrevented).toBe(true);
    });

    it('prefers the full ll match in Llama before resuming single-letter cycling', async () => {
        const fixture = TestBed.createComponent(SdkTypeaheadHost);
        fixture.componentInstance.virtual.set(virtual);
        fixture.componentInstance.options.set([
            { value: 'lime', label: 'Lime' },
            { value: 'lemon', label: 'Lemon' },
            { value: 'llama', label: 'Llama' },
        ]);
        await fixture.whenStable();
        const trigger = typeaheadTrigger(fixture);

        typeaheadKey(trigger, 'l');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('lime');

        typeaheadKey(trigger, 'l');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('llama');

        typeaheadKey(trigger, 'l');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('lime');
        expect(fixture.componentInstance.changes).toEqual(['lime', 'llama', 'lime']);
    });

    it('normalizes formatting whitespace and repeated spaces in compound labels', async () => {
        const fixture = TestBed.createComponent(SdkTypeaheadHost);
        fixture.componentInstance.virtual.set(virtual);
        fixture.componentInstance.options.set([
            { value: 'exact', label: 'Alpha' },
            { value: 'compound', label: '  Alpha   Beta\nGamma ' },
        ]);
        await fixture.whenStable();
        const trigger = typeaheadTrigger(fixture);

        for (const key of 'alpha  beta gamma') {
            typeaheadKey(trigger, key);
        }
        await fixture.whenStable();

        expect(fixture.componentInstance.value()).toBe('compound');
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });

    it('honors request cancellation and isolates the sequence between instances', async () => {
        const first = TestBed.createComponent(SdkTypeaheadHost);
        first.componentInstance.virtual.set(virtual);
        first.componentInstance.cancel = true;
        first.componentInstance.options.set([{ value: 'alpha', label: 'Alpha' }]);
        await first.whenStable();
        typeaheadKey(typeaheadTrigger(first), 'a');
        await first.whenStable();
        expect(first.componentInstance.value()).toBeNull();
        expect(first.componentInstance.changes).toEqual(['alpha']);

        const second = TestBed.createComponent(SdkTypeaheadHost);
        second.componentInstance.virtual.set(virtual);
        second.componentInstance.options.set([{ value: 'beta', label: 'Beta' }]);
        await second.whenStable();
        typeaheadKey(typeaheadTrigger(second), 'b');
        await second.whenStable();

        expect(second.componentInstance.value()).toBe('beta');
        first.destroy();
        second.destroy();
    });

    it('starts a new search after the timeout and clears the timer on destroy', async () => {
        const fixture = TestBed.createComponent(SdkTypeaheadHost);
        fixture.componentInstance.virtual.set(virtual);
        fixture.componentInstance.options.set([
            { value: 'alpha', label: 'Alpha' },
            { value: 'beta', label: 'Beta' },
        ]);
        await fixture.whenStable();
        const trigger = typeaheadTrigger(fixture);
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
        const scheduled = vi.spyOn(globalThis, 'setTimeout');
        const cleared = vi.spyOn(globalThis, 'clearTimeout');
        try {
            typeaheadKey(trigger, 'a');
            await fixture.whenStable();
            expect(fixture.componentInstance.value()).toBe('alpha');

            await vi.advanceTimersByTimeAsync(501);
            typeaheadKey(trigger, 'b');
            await fixture.whenStable();
            expect(fixture.componentInstance.value()).toBe('beta');
            const timerIndex = scheduled.mock.calls.map(([, delay]) => delay).lastIndexOf(500);
            const timer = scheduled.mock.results[timerIndex];
            if (!timer || timer.type !== 'return') {
                throw new Error('Typeahead did not start its reset timer.');
            }

            fixture.destroy();
            expect(cleared).toHaveBeenCalledWith(timer.value);
        } finally {
            fixture.destroy();
            scheduled.mockRestore();
            cleared.mockRestore();
            vi.useRealTimers();
        }
    });

    it('resets typeahead and clears its timer when the list closes', async () => {
        const fixture = TestBed.createComponent(SdkTypeaheadHost);
        fixture.componentInstance.virtual.set(virtual);
        fixture.componentInstance.options.set([{ value: 'alpha', label: 'Alpha' }]);
        await fixture.whenStable();
        const trigger = typeaheadTrigger(fixture);
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
        const scheduled = vi.spyOn(globalThis, 'setTimeout');
        const cleared = vi.spyOn(globalThis, 'clearTimeout');
        try {
            typeaheadKey(trigger, 'a');
            await fixture.whenStable();
            const timerIndex = scheduled.mock.calls.map(([, delay]) => delay).lastIndexOf(500);
            const timer = scheduled.mock.results[timerIndex];
            if (!timer || timer.type !== 'return') {
                throw new Error('Typeahead did not start its reset timer.');
            }
            trigger.click();
            await fixture.whenStable();
            typeaheadKey(trigger, 'Escape');
            await fixture.whenStable();

            expect(trigger.getAttribute('aria-expanded')).toBe('false');
            expect(cleared).toHaveBeenCalledWith(timer.value);
        } finally {
            fixture.destroy();
            scheduled.mockRestore();
            cleared.mockRestore();
            vi.useRealTimers();
        }
    });
});

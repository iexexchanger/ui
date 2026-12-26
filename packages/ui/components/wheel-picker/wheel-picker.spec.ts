import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { UiWheelPickerComponent } from '@ui/components/wheel-picker';

describe('Wheel picker settlement', () => {
    it('does not select a value on an initial snap or on a late event after teardown', async () => {
        const fixture = TestBed.createComponent(UiWheelPickerComponent);
        fixture.componentRef.setInput('label', 'Delivery time');
        fixture.componentRef.setInput('items', ['Morning', 'Evening']);
        fixture.componentRef.setInput('name', 'time');
        const changed = vi.fn();
        fixture.componentInstance.value.subscribe(changed);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const wheel = root.querySelector<HTMLElement>('[role="listbox"]');
        const row = wheel?.firstElementChild;
        if (!wheel || !row) throw new Error('Missing wheel rows.');
        Object.defineProperty(row, 'offsetHeight', { value: 48 });
        wheel.dispatchEvent(new Event('scrollend'));
        await fixture.whenStable();
        expect(changed).not.toHaveBeenCalled();
        expect(root.querySelector('input')).toBeNull();
        wheel.dispatchEvent(new WheelEvent('wheel', { deltaY: 48 }));
        wheel.scrollTop = 48;
        wheel.dispatchEvent(new Event('scroll'));
        wheel.dispatchEvent(new Event('scrollend'));
        await fixture.whenStable();
        expect(changed).toHaveBeenCalledExactlyOnceWith('Evening');
        expect(root.querySelector('input')?.value).toBe('Evening');
        wheel.dispatchEvent(new WheelEvent('wheel', { deltaY: -48 }));
        wheel.scrollTop = 0;
        fixture.destroy();
        wheel.dispatchEvent(new Event('scrollend'));
        expect(changed).toHaveBeenCalledOnce();
    });
});

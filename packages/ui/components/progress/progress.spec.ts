import { TestBed } from '@angular/core/testing';
import { UiProgressComponent } from '@ui/components/progress';

describe('Progress', () => {
    it.each(['top', 'bottom'])('removes the empty row and its spacing at position %s', async (position) => {
        const fixture = TestBed.createComponent(UiProgressComponent);
        fixture.componentRef.setInput('labelPosition', position);
        fixture.componentRef.setInput('showValue', true);
        await fixture.whenStable();
        const element: HTMLElement = fixture.nativeElement;
        expect(element.children).toHaveLength(1);
        expect(element.firstElementChild?.classList.contains('ui-progress__track')).toBe(true);

        fixture.componentRef.setInput('percent', 40);
        await fixture.whenStable();
        const caption = position === 'top' ? element.firstElementChild : element.lastElementChild;
        expect(caption?.textContent?.trim()).toBe('40%');
        expect(element.getAttribute('aria-valuenow')).toBe('40');
    });
});

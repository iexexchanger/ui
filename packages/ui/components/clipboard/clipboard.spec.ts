import { Clipboard } from '@angular/cdk/clipboard';
import { TestBed } from '@angular/core/testing';
import type { UiIcon } from '../../utils/icon';
import { UiClipboardComponent } from '@ui/components/clipboard';

describe('Clipboard', () => {
    /**
     * Check UiIcon support for the Font Awesome format. Preserve both paths in order and let the
     * button supply the accessible name.
     */
    it('preserves custom icon proportions, layers, and accessible naming', async () => {
        const fixture = TestBed.createComponent(UiClipboardComponent);
        vi.spyOn(TestBed.inject(Clipboard), 'copy').mockReturnValue(true);
        const copyIcon: UiIcon = {
            prefix: 'fad',
            iconName: 'copy',
            icon: [24, 16, [], 'f0c5', ['M1 1H8V8Z', 'M8 2H16V10Z']],
        };
        const successIcon: UiIcon = {
            prefix: 'far',
            iconName: 'check',
            icon: [16, 16, [], 'f00c', 'M2 8L7 13L14 1'],
        };
        fixture.componentRef.setInput('value', 'Текст');
        fixture.componentRef.setInput('copyIcon', copyIcon);
        fixture.componentRef.setInput('successIcon', successIcon);
        await fixture.whenStable();
        const element: HTMLElement = fixture.nativeElement;
        const button = element.querySelector('button');
        if (!button) {
            throw new Error('Missing Clipboard copy button.');
        }
        expect(button.getAttribute('aria-label')).toBe('Скопировать');
        expect(button.querySelector('svg[aria-hidden="true"]')?.getAttribute('viewBox')).toBe(
            '0 0 24 16',
        );
        expect(
            Array.from(button.querySelectorAll('path'), (path) => path.getAttribute('d')),
        ).toEqual(copyIcon.icon[4]);

        button.click();
        await fixture.whenStable();
        expect(button.getAttribute('aria-label')).toBe('Скопировано');
        expect(button.querySelector('svg[aria-hidden="true"]')?.getAttribute('viewBox')).toBe(
            '0 0 16 16',
        );
        expect(button.querySelectorAll('path')).toHaveLength(1);
        expect(button.querySelector('path')?.getAttribute('d')).toBe(successIcon.icon[4]);
    });

    it.each([true, false])(
        'clears the previous result when value changes (copied=%s)',
        async (copied) => {
            const fixture = TestBed.createComponent(UiClipboardComponent);
            const copy = vi.spyOn(TestBed.inject(Clipboard), 'copy').mockReturnValue(copied);
            fixture.componentRef.setInput('value', 'Первый фрагмент');
            await fixture.whenStable();
            const element: HTMLElement = fixture.nativeElement;
            const button = element.querySelector('button');
            if (!button) {
                throw new Error('Missing Clipboard copy button.');
            }

            button.click();
            await fixture.whenStable();
            expect(element.dataset['state']).toBe(copied ? 'success' : 'error');
            fixture.componentRef.setInput('value', 'Следующий фрагмент');
            await fixture.whenStable();
            expect(element.dataset['state']).toBe('idle');
            expect(button.getAttribute('aria-label')).toBe('Скопировать');
            expect(copy.mock.calls).toEqual([['Первый фрагмент']]);
        },
    );
});

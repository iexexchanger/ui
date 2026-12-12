import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Check, ChevronDown, X } from '@lucide/icons';
import {
    UiComboboxChipComponent,
    UiComboboxClearComponent,
    UiComboboxComponent,
    UiComboboxContentComponent,
    UiComboboxInputComponent,
    UiComboboxItemComponent,
    UiComboboxListComponent,
    UiComboboxTriggerComponent,
} from '@ui/components/combobox';
import { ResizeObserverProbe } from '../../../../tools/testing/dom-resources';

/**
 * Render default icons for single selection, tags, and a clearable field. Custom content on the
 * second button replaces the default glyph.
 */
@Component({
    imports: [
        UiComboboxComponent,
        UiComboboxInputComponent,
        UiComboboxContentComponent,
        UiComboboxListComponent,
        UiComboboxItemComponent,
        UiComboboxTriggerComponent,
        UiComboboxChipComponent,
        UiComboboxClearComponent,
    ],
    template: `
        <div dir="rtl">
            <ui-combobox value="a">
                <ui-combobox-trigger aria-label="Выбрать" />
                <ui-combobox-content>
                    <ui-combobox-list>
                        <ui-combobox-item value="a">Альфа</ui-combobox-item>
                    </ui-combobox-list>
                </ui-combobox-content>
            </ui-combobox>
            <ui-combobox value="a">
                <ui-combobox-input aria-label="Найти" showClear />
                <ui-combobox-clear />
                <ui-combobox-clear class="custom">Сброс</ui-combobox-clear>
            </ui-combobox>
            <ui-combobox multiple [value]="['a']">
                <ui-combobox-chip value="a">Альфа</ui-combobox-chip>
            </ui-combobox>
        </div>
    `,
})
class ComboboxGlyphHost {}

/**
 * Check original geometry without introducing another tab stop.
 *
 * @param selector Action region containing the icon.
 * @param icon Lucide icon whose paths must retain their original order.
 */
function expectGlyph(selector: string, icon: typeof Check): void {
    const svg = document.querySelector<SVGSVGElement>(selector + ' svg');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('focusable')).toBe('false');
    expect(svg?.getAttribute('fill')).toBe('none');
    expect(svg?.getAttribute('stroke')).toBe('currentColor');
    expect(svg?.getAttribute('stroke-width')).toBe('2');
    expect(svg?.getAttribute('viewBox')).toBe('0 0 24 24');
    const paths = Array.from(svg?.querySelectorAll('path') ?? [], (path) => path.getAttribute('d'));
    expect(paths).toEqual(icon.node.map(([, attributes]) => attributes['d']));
}

describe('Built-in Combobox icons', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('preserves labels and original SVGs independently of the rendering component', async () => {
        vi.stubGlobal('ResizeObserver', ResizeObserverProbe);
        const fixture = TestBed.createComponent(ComboboxGlyphHost);
        await fixture.whenStable();
        const trigger = document.querySelector<HTMLButtonElement>('ui-combobox-trigger button');
        expectGlyph('ui-combobox-trigger', ChevronDown);
        expectGlyph('ui-combobox-input', X);
        expectGlyph('ui-combobox-clear', X);
        expectGlyph('ui-combobox-chip', X);
        const custom = document.querySelector('ui-combobox-clear.custom button');
        expect(custom?.textContent?.trim()).toBe('Сброс');
        expect(custom?.querySelector('svg')).toBeNull();
        document.querySelector<HTMLButtonElement>('ui-combobox-input button')?.click();
        await fixture.whenStable();
        expectGlyph('ui-combobox-input', ChevronDown);
        trigger?.click();
        await fixture.whenStable();
        expectGlyph('[role="option"][aria-selected="true"]', Check);
        expect(trigger?.querySelector('.rotate-180')).not.toBeNull();
        expect(document.querySelector('ui-icon')).toBeNull();
    });
});

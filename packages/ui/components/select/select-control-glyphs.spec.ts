import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CalendarDate } from '@internationalized/date';
import { UiDatePickerComponent } from '@ui/components/date-picker';
import { UiTextInputComponent } from '@ui/components/input';
import {
    UI_SELECT_ITEM_CHECK_ICON,
    UI_SELECT_SEARCH_ICON,
    UI_SELECT_TRIGGER_ICON,
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
} from '@ui/components/select';
import { ResizeObserverProbe } from '../../../../tools/testing/dom-resources';

/**
 * Use the standard composition in a narrow RTL layout. Keep consumer icons inside the trigger
 * intact, including their markup and accessible names.
 */
@Component({
    imports: [
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiTextInputComponent,
        UiDatePickerComponent,
    ],
    template: `
        <div dir="rtl">
            <ui-select searchable value="a">
                <ui-select-trigger aria-label="Вариант">
                    <svg aria-label="Значок клиента" viewBox="0 0 8 8"><circle r="1" /></svg>
                </ui-select-trigger>
                <ui-select-content>
                    <ui-select-item value="a">Один</ui-select-item>
                    <ui-select-item value="b">Два</ui-select-item>
                </ui-select-content>
            </ui-select>
            <ui-text-input value="Текст" clearable />
            <ui-date-picker clearable [defaultValue]="date" />
        </div>
    `,
})
class ControlGlyphsHost {
    readonly date = new CalendarDate(2026, 9, 1);
}

/**
 * Check the original icon geometry and rule out an extra tab stop.
 *
 * @param parent Selector for the built-in decorative icon container.
 * @param icon Original Lucide nodes for comparing each shape.
 * @throws If the expected decorative SVG is missing from the container.
 */
function controlGlyph(parent: string, icon?: typeof UI_SELECT_TRIGGER_ICON): void {
    const svg = document.querySelector<SVGSVGElement>(parent + ' svg[aria-hidden="true"]');
    if (!svg) {
        throw new Error('Missing built-in icon for ' + parent);
    }
    expect(svg.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(svg.getAttribute('focusable')).toBe('false');
    expect(svg.getAttribute('fill')).toBe('none');
    expect(svg.getAttribute('stroke')).toBe('currentColor');
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(svg.querySelector('path')?.namespaceURI).toBe(svg.namespaceURI);
    expect(svg.querySelector('path')?.getAttribute('d')).toBeTruthy();
    if (icon) {
        expect(svg.children).toHaveLength(icon.node.length);
        for (const [index, [tag, attributes]] of icon.node.entries()) {
            const element = svg.children[index];
            expect(element.localName).toBe(tag);
            for (const [name, value] of Object.entries(attributes)) {
                if (name !== 'key') {
                    expect(element.getAttribute(name)).toBe(String(value));
                }
            }
        }
    }
}

describe('Built-in field icons', () => {
    beforeEach(() => {
        vi.stubGlobal('ResizeObserver', ResizeObserverProbe);
    });
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('preserves the public Select icons without a nested rendering component', async () => {
        const fixture = TestBed.createComponent(ControlGlyphsHost);
        await fixture.whenStable();
        const button = document.querySelector<HTMLButtonElement>('ui-select-trigger button');
        expect(button?.querySelector('svg[aria-label="Значок клиента"]')).not.toBeNull();
        controlGlyph('ui-select-trigger', UI_SELECT_TRIGGER_ICON);
        button?.click();
        await fixture.whenStable();
        controlGlyph('[data-slot="select-content"]', UI_SELECT_SEARCH_ICON);
        controlGlyph('[role="option"][aria-selected="true"]', UI_SELECT_ITEM_CHECK_ICON);
        expect(document.querySelector('ui-icon')).toBeNull();
    });

    it('keeps field clearing and month navigation available as accessible buttons', async () => {
        const fixture = TestBed.createComponent(ControlGlyphsHost);
        await fixture.whenStable();
        controlGlyph('ui-text-input button');
        controlGlyph('ui-date-picker button[uiPopoverTrigger]');
        document.querySelector<HTMLButtonElement>('ui-date-picker button[uiPopoverTrigger]')?.click();
        await fixture.whenStable();
        controlGlyph('.ui-calendar-previous');
        controlGlyph('.ui-calendar-next');
        expect(document.querySelector('.ui-calendar-next')?.getAttribute('aria-label')).toBeTruthy();
        expect(document.querySelector('ui-icon')).toBeNull();
    });
});

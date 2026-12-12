import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import * as ui from '@ui/utils';

const chevron = {
    name: 'chevron-down',
    node: [['path', { d: 'M6 9l6 6 6-6' }]],
} as const;
const layers = {
    prefix: 'fad',
    iconName: 'chevron-down',
    icon: [32, 16, [], 'f078', ['M0 0H32V16Z', 'M2 2H16V8Z']],
} as const;

/**
 * Verify that labeled icons have accessible names and unlabeled icons stay decorative. Switch
 * geometry and clear the value on the same component.
 */
it('updates ui-icon layers, title, and empty state', async () => {
    expect(ui.UiIconComponent).toBeDefined();
    const fixture = TestBed.createComponent(ui.UiIconComponent);
    const element: HTMLElement = fixture.nativeElement;
    fixture.componentRef.setInput('icon', chevron);
    await fixture.whenStable();
    expect(element.getAttribute('aria-hidden')).toBe('true');
    expect(element.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(element.querySelector('svg')?.getAttribute('width')).toBe('1em');

    fixture.componentRef.setInput('icon', layers);
    fixture.componentRef.setInput('title', 'Показать детали');
    await fixture.whenStable();
    expect(element.getAttribute('role')).toBe('img');
    expect(element.getAttribute('aria-label')).toBe('Показать детали');
    expect(element.getAttribute('aria-hidden')).toBeNull();
    const svg = element.querySelector('svg');
    expect(svg?.getAttribute('data-provider')).toBe('fontawesome');
    expect(svg?.getAttribute('viewBox')).toBe('0 0 32 16');
    expect(svg?.getAttribute('stroke')).toBeNull();
    expect(svg?.getAttribute('fill')).toBe('currentColor');
    expect(Array.from(element.querySelectorAll('path'), (path) => path.getAttribute('d'))).toEqual(
        layers.icon[4],
    );

    fixture.componentRef.setInput('aria-hidden', true);
    fixture.componentRef.setInput('icon', null);
    await fixture.whenStable();
    expect(element.getAttribute('aria-hidden')).toBe('true');
    expect(element.querySelector('svg')).toBeNull();
});

/**
 * Exercise both renderers. Root overrides apply throughout the app. A nested provider changes only
 * its own subtree and inherits other mappings.
 */
it('scopes icon dictionaries to the Angular injector hierarchy', async () => {
    expect(ui.provideUiIcons).toBeTypeOf('function');

    /**
     * Replace the arrow locally and inherit the clock from the application.
     */
    @Component({
        imports: [ui.UiIconComponent, ui.UiControlGlyphComponent],
        providers: [ui.provideUiIcons({ ChevronDown: { size: 12, node: [['circle', { r: 4 }]] } })],
        template: '<ui-icon [icon]="arrow" /><svg [uiControlGlyph]="clock"></svg>',
    })
    class LocalIcons {
        readonly arrow = chevron;
        readonly clock = { name: 'clock', node: [['circle', { r: 8 }]] } as const;
    }

    TestBed.configureTestingModule({
        providers: [ui.provideUiIcons({ 'chevron-down': layers, clock: layers })],
    });
    const global = TestBed.createComponent(ui.UiIconComponent);
    global.componentRef.setInput('icon', chevron);
    const local = TestBed.createComponent(LocalIcons);
    await global.whenStable();
    await local.whenStable();
    const globalHost: HTMLElement = global.nativeElement;
    const localHost: HTMLElement = local.nativeElement;
    expect(globalHost.querySelectorAll('path')).toHaveLength(2);
    expect(localHost.querySelector('ui-icon svg')?.getAttribute('viewBox')).toBe('0 0 12 12');
    expect(localHost.querySelector('ui-icon circle')?.getAttribute('r')).toBe('4');
    expect(localHost.querySelectorAll(':scope > svg path')).toHaveLength(2);
});

/**
 * A label alone must never announce a missing icon. Once the icon loads, aria-label takes
 * precedence over title. Hiding it removes image semantics.
 */
it('does not expose empty or explicitly hidden icons as standalone images', async () => {
    const fixture = TestBed.createComponent(ui.UiIconComponent);
    const element: HTMLElement = fixture.nativeElement;
    fixture.componentRef.setInput('icon', undefined);
    fixture.componentRef.setInput('title', 'Подсказка');
    fixture.componentRef.setInput('aria-label', 'Раскрыть раздел');
    await fixture.whenStable();
    expect(element.getAttribute('aria-hidden')).toBe('true');
    expect(element.getAttribute('role')).toBeNull();
    fixture.componentRef.setInput('icon', chevron);
    await fixture.whenStable();
    expect(element.getAttribute('aria-label')).toBe('Раскрыть раздел');
    expect(element.getAttribute('title')).toBe('Подсказка');
    fixture.componentRef.setInput('aria-hidden', 'true');
    await fixture.whenStable();
    expect(element.getAttribute('role')).toBeNull();
    expect(element.getAttribute('aria-label')).toBeNull();
    expect(element.querySelector('svg')).not.toBeNull();
});

import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiControlGlyphComponent } from '@ui/utils/control-glyph.component';

/**
 * Render both icon formats in the same SVG. The button owns the accessible name and size, so
 * switching sets must preserve the element.
 */
@Component({
    imports: [UiControlGlyphComponent],
    template: '<svg [uiControlGlyph]="icon()" class="size-5"></svg>',
})
class GlyphHost {
    readonly icon = signal({
        name: 'scan-line',
        size: 24,
        node: [
            ['path', { d: 'M4 8V4H8', onclick: 'run()', key: '1' }],
            ['line', { x1: 4, x2: 20, y1: '12', y2: '12' }],
            ['circle', { cx: 8, cy: 8, r: 2, fill: 'currentColor' }],
            ['rect', { x: 1, y: 2, width: 8, height: 9, rx: 2, ry: 3 }],
            ['ellipse', { cx: 7, cy: 6, rx: 2, ry: 3 }],
            ['polyline', { points: '1 1 2 2' }],
            ['image', { href: 'external' }],
            ['circle', { r: 1, fill: 'url(#paint)', style: 'display:none' }],
        ],
    } as const);
}

/**
 * A deferred view can paint its SVG host before the first input binding. Capture that creation
 * phase separately and check that the temporary size yields to the caller after binding.
 */
it('reserves one line for an unbound glyph and releases it when the icon is ready', async () => {
    const fixture = TestBed.createComponent(GlyphHost);
    const host: HTMLElement = fixture.nativeElement;
    const glyph = host.querySelector('svg');
    if (!glyph) throw new Error('Expected the SVG host during creation.');
    const initial = getComputedStyle(glyph);
    const box = [initial.width, initial.height];

    await fixture.whenStable();
    expect(box).toEqual(['1em', '1em']);
    expect(glyph.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(glyph.classList.contains('size-5')).toBe(true);
    expect(getComputedStyle(glyph).height).not.toBe('1em');
});

/**
 * Check SVG namespaces and exclude unsupported elements, links, and provider metadata from the
 * DOM.
 */
it('copies only permitted Lucide shapes and attributes', async () => {
    const fixture = TestBed.createComponent(GlyphHost);
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    const svg = host.querySelector('svg');
    if (!svg) throw new Error('Button SVG not found.');
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(svg.getAttribute('stroke')).toBe('currentColor');
    expect(svg.getAttribute('fill')).toBe('none');
    expect(svg.getAttribute('stroke-width')).toBe('2');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(Array.from(svg.children, (shape) => shape.localName)).toEqual([
        'path',
        'line',
        'circle',
        'rect',
        'ellipse',
        'polyline',
        'circle',
    ]);
    expect(svg.querySelector('path')?.getAttribute('d')).toBe('M4 8V4H8');
    expect(svg.querySelector('line')?.getAttribute('x2')).toBe('20');
    expect(svg.querySelector('circle')?.getAttribute('fill')).toBe('currentColor');
    expect(svg.querySelector('rect')?.getAttribute('ry')).toBe('3');
    expect(svg.querySelector('ellipse')?.getAttribute('cy')).toBe('6');
    expect(svg.querySelector('polyline')?.getAttribute('points')).toBe('1 1 2 2');
    expect(svg.lastElementChild?.getAttribute('fill')).toBeNull();
    expect(svg.querySelector('[onclick],[href],[key],[style]')).toBeNull();
    for (const shape of svg.children) {
        expect(shape.namespaceURI).toBe('http://www.w3.org/2000/svg');
    }
});

import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LoaderCircle, RefreshCw } from '@lucide/icons';
import { UiBadgeComponent } from '@ui/components/badge';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiInputGroupComponent,
    UiInputGroupAddonComponent,
    UiInputGroupInputDirective,
} from '@ui/components/input-group';
import { UiSpinnerComponent } from '@ui/components/spinner';
import type { UiSpinnerValueFormatterContext } from '@ui/components/spinner';

/**
 * Check the spinner inside components whose styles size nested SVGs. Decorative uses must avoid
 * duplicate announcements.
 */
@Component({
    imports: [
        UiSpinnerComponent,
        UiButtonComponent,
        UiBadgeComponent,
        UiInputGroupComponent,
        UiInputGroupAddonComponent,
        UiInputGroupInputDirective,
    ],
    template: `
        <button uiButton id="loading-button" disabled>
            <ui-spinner class="size-6" decorative />
            Сохранение
        </button>
        <ui-badge>
            <ui-spinner size="xs" aria-hidden="true" />
            Обработка
        </ui-badge>
        <ui-input-group>
            <input uiInputGroupInput aria-label="Поиск" />
            <ui-input-group-addon><ui-spinner label="Поиск документов" /></ui-input-group-addon>
        </ui-input-group>
        <ui-spinner id="custom-spinner" class="size-8">
            <svg class="size-full" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M4 12a8 8 0 0 1 8-8" />
            </svg>
        </ui-spinner>
    `,
})
class SpinnerCompositionHost {}

/**
 * Find a required element or report which composition failed.
 */
function element<T extends Element>(root: HTMLElement, selector: string): T {
    const result = root.querySelector<T>(selector);
    if (!result) {
        throw new Error(`No Spinner element matches ${selector}.`);
    }
    return result;
}

describe('Spinner sizing, animation states, and accessibility', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
    });

    it('renders one compact Lucide spinner with an accessible label', async () => {
        const fixture = TestBed.createComponent(UiSpinnerComponent);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.getAttribute('role')).toBe('status');
        expect(host.getAttribute('aria-label')).toBe('Загрузка');
        expect(host.getAttribute('data-slot')).toBe('spinner');
        expect(host.getAttribute('data-state')).toBe('indeterminate');
        expect(host.classList.contains('size-4')).toBe(true);
        expect(host.querySelectorAll('svg')).toHaveLength(1);
        expect(element(host, 'path').getAttribute('d')).toBe(LoaderCircle.node[0][1]['d']);
        expect(element(host, 'svg').getAttribute('stroke')).toBe('currentColor');
        expect(host.querySelector('circle')).toBeNull();
        expect(host.getAttribute('aria-valuenow')).toBeNull();
    });

    it('applies class to size the root while the SVG follows its container', async () => {
        const fixture = TestBed.createComponent(SpinnerCompositionHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const spinner = element<HTMLElement>(root, '#loading-button ui-spinner');
        const svg = element<SVGElement>(spinner, 'svg');
        expect(spinner.classList.contains('size-6')).toBe(true);
        expect(spinner.classList.contains('size-4')).toBe(false);
        expect(svg.classList.contains('size-full')).toBe(true);
        expect(svg.matches('button svg:not([class*="size-"])')).toBe(false);
        expect(element<HTMLElement>(root, 'ui-badge ui-spinner').classList.contains('size-3')).toBe(true);
        expect(element(root, 'ui-input-group ui-spinner').getAttribute('aria-label')).toBe(
            'Поиск документов',
        );
    });

    it('excludes decorative icons from the accessibility tree', async () => {
        const fixture = TestBed.createComponent(SpinnerCompositionHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        for (const selector of ['#loading-button ui-spinner', 'ui-badge ui-spinner']) {
            const spinner = element(root, selector);
            expect(spinner.getAttribute('aria-hidden')).toBe('true');
            expect(spinner.getAttribute('role')).toBeNull();
            expect(spinner.getAttribute('aria-label')).toBeNull();
        }
    });

    it('replaces the icon with projected content without adding another graphic or focus target', async () => {
        const fixture = TestBed.createComponent(SpinnerCompositionHost);
        await fixture.whenStable();
        const host = element<HTMLElement>(fixture.nativeElement, '#custom-spinner');
        expect(host.querySelectorAll('svg')).toHaveLength(1);
        expect(element(host, 'path').getAttribute('d')).toBe('M4 12a8 8 0 0 1 8-8');
        expect(element(host, 'svg').getAttribute('focusable')).toBe('false');
    });

    it('preserves all paths of a custom Lucide icon without registering the icon set', async () => {
        const fixture = TestBed.createComponent(UiSpinnerComponent);
        fixture.componentRef.setInput('icon', RefreshCw);
        await fixture.whenStable();
        const svg = element<SVGSVGElement>(fixture.nativeElement, 'svg');
        expect(svg.getAttribute('viewBox')).toBe(`0 0 ${RefreshCw.size} ${RefreshCw.size}`);
        expect(Array.from(svg.querySelectorAll('path'), (path) => path.getAttribute('d'))).toEqual(
            RefreshCw.node.map(([, attributes]) => attributes['d']),
        );
    });

    it.each([
        ['xs', 'size-3'],
        ['sm', 'size-4'],
        ['md', 'size-5'],
        ['lg', 'size-6'],
        ['xl', 'size-8'],
        ['2xl', 'size-10'],
    ])('supports the existing named size %s', async (size, className) => {
        const fixture = TestBed.createComponent(UiSpinnerComponent);
        fixture.componentRef.setInput('size', size);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.classList.contains(className)).toBe(true);
    });

    it('converts value and max to accessible circular progress without spinning', async () => {
        const fixture = TestBed.createComponent(UiSpinnerComponent);
        fixture.componentRef.setInput('value', '30');
        fixture.componentRef.setInput('max', '120');
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.getAttribute('role')).toBe('progressbar');
        expect(host.getAttribute('aria-valuemin')).toBe('0');
        expect(host.getAttribute('aria-valuemax')).toBe('100');
        expect(host.getAttribute('aria-valuenow')).toBe('25');
        expect(host.getAttribute('aria-valuetext')).toBe('25%');
        expect(host.querySelector('.ui-spinner__rotation')).toBeNull();
        const circle = element<SVGElement>(host, '.ui-spinner__circle-progress');
        expect(Number(circle.getAttribute('stroke-dashoffset'))).toBeCloseTo(2 * Math.PI * 10 * 0.75, 2);
    });

    it('prioritizes an explicit percent, clamps its range, and stops animation at completion', async () => {
        const fixture = TestBed.createComponent(UiSpinnerComponent);
        fixture.componentRef.setInput('value', 50);
        fixture.componentRef.setInput('percent', 150);
        fixture.componentRef.setInput('variant', 'dots');
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.getAttribute('aria-valuenow')).toBe('100');
        expect(host.getAttribute('data-state')).toBe('complete');
        expect(host.getAttribute('data-variant')).toBe('circle');
        expect(host.querySelector('.ui-spinner__dot')).toBeNull();
        expect(element(host, '.ui-spinner__circle-progress').getAttribute('stroke-dashoffset')).toBe('0.000');
        fixture.componentRef.setInput('percent', -10);
        await fixture.whenStable();
        expect(host.getAttribute('aria-valuenow')).toBe('0');
        expect(host.getAttribute('data-state')).toBe('loading');
    });

    it.each([null, undefined, '', ' ', 'bad', NaN, Infinity, {}, Symbol('value')])(
        'ignores nonnumeric value %s',
        async (value) => {
            const fixture = TestBed.createComponent(UiSpinnerComponent);
            fixture.componentRef.setInput('value', value);
            await fixture.whenStable();
            const host: HTMLElement = fixture.nativeElement;
            expect(host.getAttribute('role')).toBe('status');
            expect(host.getAttribute('aria-valuenow')).toBeNull();
        },
    );

    it.each([0, -10, NaN, Infinity, 'invalid'])(
        'falls back to a valid maximum for max=%s',
        async (max) => {
            const fixture = TestBed.createComponent(UiSpinnerComponent);
            fixture.componentRef.setInput('max', max);
            fixture.componentRef.setInput('value', 25);
            await fixture.whenStable();
            expect(fixture.nativeElement.getAttribute('aria-valuenow')).toBe('25');
        },
    );

    it('clears progress attributes when returning to indeterminate loading', async () => {
        const fixture = TestBed.createComponent(UiSpinnerComponent);
        fixture.componentRef.setInput('percent', 75);
        await fixture.whenStable();
        fixture.componentRef.setInput('percent', null);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.getAttribute('role')).toBe('status');
        for (const attribute of [
            'aria-valuenow',
            'aria-valuemin',
            'aria-valuemax',
            'aria-valuetext',
            'data-percent',
        ]) {
            expect(host.getAttribute(attribute)).toBeNull();
        }
        expect(host.querySelector('.ui-spinner__rotation')).not.toBeNull();
        expect(host.querySelector('.ui-spinner__circle-progress')).toBeNull();
    });

    it('formats progress once for both text and ARIA', async () => {
        const fixture = TestBed.createComponent(UiSpinnerComponent);
        const formatter = vi.fn(
            ({ value, max }: UiSpinnerValueFormatterContext) => `${value} из ${max} файлов`,
        );
        fixture.componentRef.setInput('value', 2);
        fixture.componentRef.setInput('max', 8);
        fixture.componentRef.setInput('valueFormatter', formatter);
        fixture.componentRef.setInput('showValue', true);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.getAttribute('aria-valuetext')).toBe('2 из 8 файлов');
        expect(host.textContent).toContain('2 из 8 файлов');
        expect(formatter).toHaveBeenCalledExactlyOnceWith({ value: 2, max: 8, percent: 25 });
    });

    it('separates the accessible label from visible text without stretching the icon', async () => {
        const fixture = TestBed.createComponent(UiSpinnerComponent);
        fixture.componentRef.setInput('label', 'Сохранение');
        fixture.componentRef.setInput('aria-label', 'Сохранение отчёта');
        fixture.componentRef.setInput('showLabel', true);
        fixture.componentRef.setInput('size', 'lg');
        fixture.componentRef.setInput('labelPosition', 'bottom');
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.getAttribute('aria-label')).toBe('Сохранение отчёта');
        expect(host.textContent).toContain('Сохранение');
        expect(host.hasAttribute('data-with-text')).toBe(true);
        expect(host.classList.contains('size-6')).toBe(false);
        expect(host.classList.contains('flex-col')).toBe(true);
        expect(host.style.getPropertyValue('--ui-spinner-size')).toBe('1.5rem');
    });

    it('renders an overlay value inside the icon at its original size', async () => {
        const fixture = TestBed.createComponent(UiSpinnerComponent);
        fixture.componentRef.setInput('percent', 75);
        fixture.componentRef.setInput('showValue', true);
        fixture.componentRef.setInput('labelPosition', 'overlay');
        fixture.componentRef.setInput('size', '2xl');
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(element(host, '.ui-spinner__overlay-value').textContent).toBe('75%');
        expect(host.hasAttribute('data-with-text')).toBe(false);
        expect(host.classList.contains('size-10')).toBe(true);
    });

    it('allows enabling the track explicitly and hiding it for determinate progress', async () => {
        const fixture = TestBed.createComponent(UiSpinnerComponent);
        fixture.componentRef.setInput('showTrack', '');
        await fixture.whenStable();
        expect(fixture.nativeElement.querySelectorAll('circle')).toHaveLength(1);
        fixture.componentRef.setInput('showTrack', 'false');
        fixture.componentRef.setInput('percent', 50);
        await fixture.whenStable();
        expect(fixture.nativeElement.querySelectorAll('circle')).toHaveLength(1);
        expect(fixture.nativeElement.querySelector('.ui-spinner__circle-progress')).not.toBeNull();
    });

    it.each([
        ['dots', '.ui-spinner__dot', 3],
        ['bars', '.ui-spinner__bar', 3],
        ['pulse', '.ui-spinner__pulse', 1],
    ] as const)(
        'supports the additional %s mode without a second spinning graphic',
        async (variant, selector, count) => {
            const fixture = TestBed.createComponent(UiSpinnerComponent);
            fixture.componentRef.setInput('variant', variant);
            await fixture.whenStable();
            expect(fixture.nativeElement.querySelectorAll(selector)).toHaveLength(count);
            expect(fixture.nativeElement.querySelector('svg')).toBeNull();
            expect(fixture.nativeElement.getAttribute('role')).toBe('status');
        },
    );

    it('removes all progress attributes in decorative mode and restores them afterward', async () => {
        const fixture = TestBed.createComponent(UiSpinnerComponent);
        fixture.componentRef.setInput('percent', 50);
        fixture.componentRef.setInput('decorative', true);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.getAttribute('role')).toBeNull();
        expect(host.getAttribute('aria-valuenow')).toBeNull();
        fixture.componentRef.setInput('decorative', false);
        await fixture.whenStable();
        expect(host.getAttribute('aria-hidden')).toBeNull();
        expect(host.getAttribute('role')).toBe('progressbar');
        expect(host.getAttribute('aria-valuenow')).toBe('50');
    });
});

import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    input,
    type Signal,
} from '@angular/core';
import { UI_ICON_OVERRIDES, type UiIcon } from './icon';

/**
 * Refer to the shared icon type in component declarations so the public signal type stays small
 * even with recursive nodes.
 */
type LucideGeometry = Extract<UiIcon, { readonly node: unknown }>;

/**
 * Draws a decorative icon or built-in control indicator in an existing SVG. An override replaces
 * both the artwork and its provider marker. The fixed shape and attribute bindings keep SSR and
 * hydration consistent and exclude arbitrary attributes, external links, and nested markup. The
 * button names the action. The caller sets size and color. Only an unsized host waiting for its
 * first viewBox uses the surrounding font size to reserve space.
 */
@Component({
    selector: 'svg[uiControlGlyph]',
    template: `
        @if (lucide(); as icon) {
            @for (shape of icon.node; track $index) {
                @let attrs = shape[1];
                @switch (shape[0]) {
                    @case ('path') {
                        <svg:path [attr.d]="attrs['d']" />
                    }
                    @case ('circle') {
                        <svg:circle
                            [attr.cx]="attrs['cx']"
                            [attr.cy]="attrs['cy']"
                            [attr.r]="attrs['r']"
                            [attr.fill]="attrs['fill'] === 'currentColor' ? 'currentColor' : null"
                        />
                    }
                    @case ('rect') {
                        <svg:rect
                            [attr.x]="attrs['x']"
                            [attr.y]="attrs['y']"
                            [attr.width]="attrs['width']"
                            [attr.height]="attrs['height']"
                            [attr.rx]="attrs['rx']"
                            [attr.ry]="attrs['ry']"
                        />
                    }
                    @case ('line') {
                        <svg:line
                            [attr.x1]="attrs['x1']"
                            [attr.x2]="attrs['x2']"
                            [attr.y1]="attrs['y1']"
                            [attr.y2]="attrs['y2']"
                        />
                    }
                    @case ('ellipse') {
                        <svg:ellipse
                            [attr.cx]="attrs['cx']"
                            [attr.cy]="attrs['cy']"
                            [attr.rx]="attrs['rx']"
                            [attr.ry]="attrs['ry']"
                        />
                    }
                    @case ('polyline') {
                        <svg:polyline [attr.points]="attrs['points']" />
                    }
                }
            }
        } @else {
            @for (path of paths(); track $index) {
                <svg:path [attr.d]="path" />
            }
        }
    `,
    styles: `
        /* A deferred view can insert the SVG before Angular binds the icon. Avoid the
           browser's 300 × 150 fallback without changing the size of a rendered glyph. */
        :host(:not([viewBox]):not([width]):not([height])) {
            width: 1em;
            height: 1em;
        }

        :host([data-provider='fontawesome']) path:first-child:nth-last-child(2) {
            fill: var(--fa-secondary-color, currentColor);
            opacity: var(--fa-secondary-opacity, 0.4);
        }

        :host([data-provider='fontawesome']) path:nth-child(2):last-child {
            fill: var(--fa-primary-color, currentColor);
            opacity: var(--fa-primary-opacity, 1);
        }
    `,
    host: {
        'aria-hidden': 'true',
        focusable: 'false',
        '[attr.viewBox]': 'viewBox()',
        '[attr.data-provider]': 'provider()',
        '[attr.fill]': 'lucide() ? "none" : "currentColor"',
        '[attr.stroke]': 'lucide() ? "currentColor" : null',
        '[attr.stroke-width]': 'lucide() ? 2 : null',
        '[attr.stroke-linecap]': 'lucide() ? "round" : null',
        '[attr.stroke-linejoin]': 'lucide() ? "round" : null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiControlGlyphComponent {
    readonly uiControlGlyph = input.required<UiIcon>();

    private readonly overrides = inject(UI_ICON_OVERRIDES, { optional: true });
    private readonly resolved = computed(() => {
        const source = this.uiControlGlyph();
        if ('node' in source && source.name) {
            return this.overrides?.get(source.name) ?? source;
        }
        return source;
    });

    protected readonly lucide: Signal<LucideGeometry | null> = computed(() => {
        const icon = this.resolved();
        return 'node' in icon ? icon : null;
    });

    protected readonly provider = computed(() => {
        const geometry = this.lucide();
        if (!geometry) return 'fontawesome';
        return geometry.native ? 'native' : 'lucide';
    });

    protected readonly viewBox = computed(() => {
        const icon = this.resolved();
        if ('icon' in icon) return '0 0 ' + icon.icon[0] + ' ' + icon.icon[1];
        const width = icon.width ?? icon.size ?? 24;
        const height = icon.height ?? icon.size ?? 24;
        return '0 0 ' + width + ' ' + height;
    });

    protected readonly paths = computed<readonly string[]>(() => {
        const icon = this.resolved();
        if (!('icon' in icon)) return [];
        const data = icon.icon[4];
        return typeof data === 'string' ? [data] : data;
    });
}

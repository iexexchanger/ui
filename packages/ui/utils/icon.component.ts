import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { UiControlGlyphComponent } from './control-glyph.component';
import type { UiIcon } from './icon';

/**
 * Inline icon sized to the surrounding text. A null value removes the SVG. Icons are decorative by
 * default. Supply aria-label or title for a standalone image. Explicit aria-hidden takes
 * precedence.
 */
@Component({
    selector: 'ui-icon',
    imports: [UiControlGlyphComponent],
    template: `
        @if (icon(); as glyph) {
            <svg [uiControlGlyph]="glyph" width="1em" height="1em" />
        }
    `,
    styles: `
        @layer base {
            :host {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                line-height: 1;
            }
        }
    `,
    host: {
        '[attr.title]': 'title()',
        '[attr.aria-label]': 'label()',
        '[attr.aria-hidden]': 'hidden()',
        '[attr.role]': 'label() ? "img" : null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiIconComponent {
    readonly icon = input.required<UiIcon | null | undefined>();
    readonly title = input<string | null>(null);
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
    readonly ariaHidden = input<boolean | 'true' | 'false' | null>(null, { alias: 'aria-hidden' });

    protected readonly label = computed(() => {
        const hidden = this.ariaHidden();
        if (!this.icon() || hidden === true || hidden === 'true') return null;
        return this.ariaLabel() || this.title() || null;
    });
    protected readonly hidden = computed(() => {
        if (!this.icon()) return true;
        return this.ariaHidden() ?? (this.label() ? null : true);
    });
}

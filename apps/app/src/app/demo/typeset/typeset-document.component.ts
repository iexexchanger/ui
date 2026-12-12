import {
    ChangeDetectionStrategy,
    Component,
    ViewEncapsulation,
    computed,
    input,
} from '@angular/core';
import { TypesetSampleComponent } from './samples/typeset-sample.component';
import { typesetStyles, type TypesetSettings } from './typeset-settings';
import { TYPESET_BLOCKS, TYPESET_PROSE } from './typeset-stylesheet';

/**
 * Shared styles reach nested article markup. Scoping them to .typeset leaves the rest of the
 * site unchanged. Selectors avoid Angular-specific attributes so other projects can reuse the
 * stylesheet.
 */
@Component({
    selector: 'iex-typeset-document',
    imports: [TypesetSampleComponent],
    encapsulation: ViewEncapsulation.None,
    styles: [TYPESET_PROSE, TYPESET_BLOCKS],
    template: `
        <article class="typeset mx-auto" [class]="'typeset-' + settings().item" [style]="styles()">
            <iex-typeset-sample dir="auto" [sample]="settings().item" />
        </article>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TypesetDocumentComponent {
    readonly settings = input.required<TypesetSettings>();
    protected readonly styles = computed(() => typesetStyles(this.settings()));
}

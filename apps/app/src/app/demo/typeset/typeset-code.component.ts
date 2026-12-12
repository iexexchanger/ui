import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TypesetSnippetComponent } from './typeset-snippet.component';
import { DESIGNER_FONTS } from '../designer/fonts';
import { typesetStyles, type TypesetSettings } from './typeset-settings';
import { TYPESET_STYLESHEET } from './typeset-stylesheet';

/**
 * Builds markup and styles from saved typography settings. Font provider links appear as
 * copyable text. The site itself uses local files and system typefaces.
 */
@Component({
    selector: 'iex-typeset-code',
    imports: [TypesetSnippetComponent],
    templateUrl: './typeset-code.component.html',
    styleUrl: './typeset-code.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TypesetCodeComponent {
    readonly settings = input.required<TypesetSettings>();
    protected readonly stylesheet = TYPESET_STYLESHEET;

    protected readonly source = computed(() => {
        const settings = this.settings();
        const selected = new Set([settings.body, settings.heading, settings.mono]);
        const imports = DESIGNER_FONTS.filter(
            (font) => selected.has(font.id) && font.cssImport,
        ).map((font) => font.cssImport);
        const name = 'typeset-' + settings.item;
        const properties = Object.entries(typesetStyles(settings)).map(
            ([key, value]) => '  ' + key + ': ' + value + ';',
        );
        const global = [
            ...imports,
            '@import "./typeset.css";',
            '',
            '.' + name + ' {',
            ...properties,
            '  margin-inline: auto;',
            '}',
        ].join('\n');
        const template = [
            '<article class="typeset ' + name + '">',
            '  <ng-content />',
            '</article>',
        ].join('\n');
        return { global, template, hasImports: imports.length > 0 };
    });
}

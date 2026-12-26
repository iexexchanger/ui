import { Directive, computed, input } from '@angular/core';
import { injectUiText } from './locale';

/**
 * Preserve Angular template translation for icon buttons that do not require a runtime
 * localization package. A regional provider can change the accessible name while open.
 * @internal
 */
@Directive({
    selector: '[uiLocalizedAria]',
    host: { '[attr.aria-label]': 'label()' },
})
export class UiLocalizedAriaDirective {
    private readonly text = injectUiText();
    /**
     * Angular's template translation, including the original source in untranslated builds.
     */
    readonly uiLocalizedAria = input.required<string>();
    /**
     * Existing i18n ID and the matching built-in English message.
     */
    readonly uiAriaMessage = input.required<readonly [string, string]>();
    protected readonly label = computed(() => {
        const [key, english] = this.uiAriaMessage();
        return this.text(key, this.uiLocalizedAria(), english);
    });
}

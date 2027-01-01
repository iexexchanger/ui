import { Directive, forwardRef } from '@angular/core';
import { DefaultValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/**
 * Preserves edits made before Angular Forms attaches to a showcase text field. Keep the
 * standard accessor's composition, blur and disabled handling. Only the initial model write
 * needs to respect the browser's distinction between default text and an edited value.
 */
@Directive({
    selector: 'input[ngModel][iexDraftModel], input[formControl][iexDraftModel]',
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => DraftModelDirective),
            multi: true,
        },
    ],
})
export class DraftModelDirective extends DefaultValueAccessor {
    private initialized = false;

    /**
     * A reactive control supplies its value at registration. NgModel may send null first. Wait
     * for that string, including an empty one, then honor all later writes and resets.
     *
     * @param value The preview's text model or the empty control's registration value.
     */
    override writeValue(value: unknown): void {
        if (this.initialized) {
            super.writeValue(value);
            return;
        }
        if (typeof value === 'string') {
            this.setProperty('defaultValue', value);
            this.initialized = true;
        }
    }
}

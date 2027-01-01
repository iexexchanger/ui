import { Directive, ElementRef, Renderer2, afterRenderEffect, inject, input } from '@angular/core';
import type { OnChanges, SimpleChanges } from '@angular/core';

/**
 * Binds a native control without losing input captured by Angular event replay.
 * The browser keeps edits, including a deliberate clear, separate from the defaults
 * rendered by the server. Keep that draft until the original input reaches its owner.
 */
@Directive({
    selector: 'input[uiDraftValue], textarea[uiDraftValue]',
})
export class UiDraftValueDirective implements OnChanges {
    private readonly field =
        inject<ElementRef<HTMLInputElement | HTMLTextAreaElement>>(ElementRef).nativeElement;
    private readonly renderer = inject(Renderer2);

    /**
     * Read the server state before Angular binds defaultChecked. In Firefox, writing checked
     * on a sibling radio can stop the whole group from following later default changes.
     * A mismatch created by those bindings is not an edit made before hydration.
     */
    private readonly hadCheckedDraft =
        'checked' in this.field && this.field.checked !== this.field.defaultChecked;

    /**
     * Pass a boolean for the checked state of a checkbox or radio button. A string or number
     * controls the live value. Later writes do not change the native reset baseline.
     */
    readonly uiDraftValue = input.required<string | number | boolean>();

    /**
     * Skip only the initial write to an edited field. Preserve the checked and unchecked
     * sides of a radio change until the group receives the selected item's event.
     *
     * @param changes Bindings updated in this render.
     */
    ngOnChanges(changes: SimpleChanges): void {
        const field = this.field;
        const value = this.uiDraftValue();
        const checked = typeof value === 'boolean';
        if (changes['uiDraftValue'].firstChange && !field.disabled && !field.readOnly) {
            const edited = checked
                ? this.hadCheckedDraft
                : (field.localName === 'textarea' || field.hasAttribute('value')) &&
                  field.value !== field.defaultValue;
            if (edited) return;
        }
        this.renderer.setProperty(field, checked ? 'checked' : 'value', value);
    }
}

/**
 * Synchronize the live text of a directive that owns a projected native input. Its host
 * binding writes the value attribute for SSR. Skip the first live update if the browser
 * already holds a draft, then preserve the caret on matching writes.
 *
 * @param field Native editor owned by the calling directive.
 * @param display Current display text, including partial edits.
 */
export function bindUiDraftText(field: HTMLInputElement, display: () => string): void {
    let initial = true;
    afterRenderEffect(() => {
        const value = display();
        const edited = initial && field.value !== field.defaultValue;
        initial = false;
        if (!edited && field.value !== value) field.value = value;
    });
}

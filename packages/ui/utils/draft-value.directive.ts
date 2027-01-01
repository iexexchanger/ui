import { isPlatformServer } from '@angular/common';
import {
    Directive,
    ElementRef,
    PLATFORM_ID,
    Renderer2,
    afterRenderEffect,
    effect,
    inject,
    input,
} from '@angular/core';
import type { OnChanges, Signal, SimpleChanges } from '@angular/core';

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

/**
 * Share a temporary validation override across server rendering and hydration.
 * When a field originally had no aria-invalid attribute, mark the server's write
 * so the browser does not mistake it for a permanent attribute supplied by the app.
 * A native binding that changes the attribute while the override is active wins
 * when the directive releases control.
 *
 * @param invalid Whether to force the error state.
 * @param ariaInvalid Explicit ARIA value, null to remove it or undefined for native control.
 */
export function bindUiAriaInvalid(
    invalid: Signal<boolean>,
    ariaInvalid: Signal<boolean | string | null | undefined>,
): void {
    const field =
        inject<ElementRef<HTMLInputElement | HTMLTextAreaElement>>(ElementRef).nativeElement;
    const renderer = inject(Renderer2);
    const server = isPlatformServer(inject(PLATFORM_ID));
    const marker = 'data-ui-ssr-invalid';
    let managed = field.getAttribute(marker);
    let original: string | null | undefined;
    if (managed !== null) {
        renderer.removeAttribute(field, marker);
        if (field.getAttribute('aria-invalid') === managed) {
            original = null;
        }
    }

    /**
     * Skip redundant attribute mutations on controls that already reflect the model.
     * @param name Native ARIA attribute or its temporary hydration marker.
     * @param value Serialized value or null to remove the attribute.
     */
    function write(name: string, value: string | null): void {
        if (field.getAttribute(name) === value) return;
        if (value === null) {
            renderer.removeAttribute(field, name);
        } else {
            renderer.setAttribute(field, name, value);
        }
    }

    effect(() => {
        const explicit = ariaInvalid();
        const value = invalid() ? true : explicit;
        if (value === undefined) {
            if (original === undefined) return;
            if (field.getAttribute('aria-invalid') === managed) {
                write('aria-invalid', original);
            }
            if (server) renderer.removeAttribute(field, marker);
            original = undefined;
            return;
        }

        if (original === undefined) {
            original = field.getAttribute('aria-invalid');
        }
        managed = value === null ? null : String(value);
        if (server && original === null) {
            write(marker, managed);
        }
        write('aria-invalid', managed);
    });
}

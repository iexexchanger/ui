import { Directive, ElementRef, Renderer2, inject, input } from '@angular/core';
import type { OnChanges, SimpleChanges } from '@angular/core';

/**
 * Initializes a native editor without replacing text entered into the server-rendered page.
 * Browsers apply defaultValue to an untouched field and leave a user's live edits intact.
 * Angular can then replay the original input event against the edited value.
 */
@Directive({
    selector: 'input[iexDraftValue], textarea[iexDraftValue]',
})
export class DraftValueDirective implements OnChanges {
    private readonly field = inject<ElementRef<HTMLInputElement | HTMLTextAreaElement>>(ElementRef);
    private readonly renderer = inject(Renderer2);

    /**
     * The initial value supplies the native default. Later changes, such as loading a file
     * or switching palettes, replace the live value without dispatching another input event.
     */
    readonly iexDraftValue = input.required<string | undefined>();

    /**
     * Apply each distinct binding once. A cleared draft is a valid empty string.
     *
     * @param changes Binding changes for this editor in the current render.
     */
    ngOnChanges(changes: SimpleChanges): void {
        const property = changes['iexDraftValue'].firstChange ? 'defaultValue' : 'value';
        this.renderer.setProperty(this.field.nativeElement, property, this.iexDraftValue() ?? '');
    }
}

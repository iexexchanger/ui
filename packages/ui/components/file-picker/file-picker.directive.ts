import { isPlatformBrowser } from '@angular/common';
import {
    booleanAttribute,
    DestroyRef,
    Directive,
    effect,
    ElementRef,
    inject,
    input,
    type OnInit,
    output,
    PLATFORM_ID,
    Renderer2,
    signal,
    untracked,
} from '@angular/core';

import { bindUiAction } from '../../utils/activation';

/**
 * Connects an application-styled file picker to a native file input. Drop, paste, and the system
 * dialog each deliver one list per operation. The application validates file types and counts,
 * shows errors, and uploads files. Name the region with visible text, `aria-label`, or
 * `aria-labelledby`.
 */
@Directive({
    selector: '[uiFilePicker]',
    exportAs: 'uiFilePicker',
    host: {
        'role': 'button',
        'data-slot': 'file-picker',
        '[attr.tabindex]': 'disabled() ? -1 : 0',
        '[attr.aria-disabled]': 'disabled() ? "true" : null',
        '[attr.data-dragging]': 'dragging() ? "" : null',
        '(dragover)': 'onDragOver($event)',
        '(dragleave)': 'onDragLeave($event)',
        '(drop)': 'onTransfer($event, $event.dataTransfer)',
        '(paste)': 'onTransfer($event, $event.clipboardData)',
    },
})
export class UiFilePickerDirective implements OnInit {
    /** Native `type="file"` input. The application sets `accept` and `multiple`. */
    readonly fileInput = input.required<HTMLInputElement>({ alias: 'uiFilePicker' });
    /** Blocks the dialog, paste, and drop and removes the region from the tab order. */
    readonly disabled = input(false, { transform: booleanAttribute });
    /** Nonempty snapshot in browser order, including unsupported files. */
    readonly filesSelected = output<readonly File[]>();
    /** Emits only when a file drag enters or leaves the active state. */
    readonly draggingChange = output<boolean>();

    private readonly dragActive = signal(false);
    /** Current file drag state for styling the drop zone. */
    readonly dragging = this.dragActive.asReadonly();

    private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly renderer = inject(Renderer2);
    private readonly destroyRef = inject(DestroyRef);

    /**
     * Listens for changes on the current input and picks up selections made through a native label
     * before hydration or binding. Replacing the field or destroying the directive removes the
     * listener. The server renders markup only.
     */
    constructor() {
        if (!this.browser) return;
        effect((onCleanup) => {
            const field = this.fileInput();
            onCleanup(this.renderer.listen(field, 'change', () => this.consumeNativeSelection(field)));
            // Reconnect only when the input reference changes. Neither signals read by the
            // application handler nor re-enabling the input should deliver the same files twice.
            untracked(() => this.consumeNativeSelection(field));
        });
        effect(() => {
            if (this.disabled()) this.setDragging(false);
        });
    }

    /**
     * Gives the focusable region button-like keyboard behavior. Ignores bubbled events from the
     * input and nested controls to avoid opening the dialog twice.
     */
    ngOnInit(): void {
        if (!this.browser) return;
        bindUiAction(this.element, this.renderer, this.destroyRef, false, () => this.blocked(), (event) => {
            const target = event.target;
            if (!(target instanceof Element)) return;
            const action = target.closest('button, input, a[href], select, textarea, [contenteditable], [role="button"]');
            if (action === this.element) this.open();
        });
    }

    /**
     * Opens the system picker synchronously from a user action. The browser still enforces its file
     * input activation rules.
     */
    open(): void {
        if (this.browser && !this.blocked()) this.fileInput().click();
    }

    /**
     * Reads selected files from the native field and clears it before delivery so later changes or
     * rebinding cannot duplicate the event. Discards selections made while disabled.
     *
     * @param field Input for this operation. The browser owns its contents.
     */
    private consumeNativeSelection(field: HTMLInputElement): void {
        const files = field.files;
        if (!files?.length) return;
        const selected = this.blocked() ? [] : Array.from(files);
        field.value = '';
        if (selected.length) this.filesSelected.emit(selected);
    }

    /**
     * Checks local availability and the nearest fieldset's native disabled state.
     */
    private blocked(): boolean {
        return this.disabled() || this.fileInput().matches(':disabled');
    }

    /**
     * Allows file drops during protected drag mode when FileList is still empty. Leaves text,
     * links, and other payloads to the browser.
     *
     * @param event Drag movement over the region.
     */
    protected onDragOver(event: DragEvent): void {
        const data = event.dataTransfer;
        if (!this.browser || event.defaultPrevented || !data) return;
        if (!Array.from(data.types ?? []).includes('Files') && !data.files?.length) return;
        event.preventDefault();
        this.setDragging(!this.blocked());
    }

    /**
     * Removes highlighting when the pointer leaves the region, but keeps it while crossing child
     * elements.
     *
     * @param event Drag leaving the current node.
     */
    protected onDragLeave(event: DragEvent): void {
        const destination = event.relatedTarget;
        if (this.browser && !(destination instanceof Node && this.element.contains(destination))) {
            this.setDragging(false);
        }
    }

    /**
     * Reads dropped or pasted files, falling back to file entries in `items` when needed. Prevents
     * the browser from opening dropped files even when disabled. Plain text paste stays native.
     *
     * @param event Drop or paste event.
     * @param data Transfer data available during synchronous event handling.
     */
    protected onTransfer(event: Event, data: DataTransfer | null): void {
        if (!this.browser) return;
        const dropped = event.type === 'drop';
        if (dropped) this.setDragging(false);
        if (!data || event.defaultPrevented) return;

        let files = Array.from(data.files ?? []);
        if (!files.length) {
            files = Array.from(data.items ?? [])
                .filter((item) => item.kind === 'file')
                .map((item) => item.getAsFile())
                .filter((file): file is File => file !== null);
        }
        if (!files.length) return;
        const blocked = this.blocked();
        if (dropped || !blocked) event.preventDefault();
        if (!blocked) this.filesSelected.emit(files);
    }

    /**
     * Updates the styling signal and notifies the caller only on state changes.
     *
     * @param active Whether files are over an enabled drop zone.
     */
    private setDragging(active: boolean): void {
        if (this.dragActive() !== active) {
            this.dragActive.set(active);
            this.draggingChange.emit(active);
        }
    }
}

import { isPlatformBrowser } from '@angular/common';
import {
    DOCUMENT,
    DestroyRef,
    PLATFORM_ID,
    afterNextRender,
    computed,
    inject,
    signal,
} from '@angular/core';

/**
 * Browser constructors needed for one cancelable color selection. Keeps the global `Window` type
 * unchanged for applications without `EyeDropper` support.
 */
interface ScreenPickerApi {
    readonly EyeDropper: new () => { open(options: { signal: AbortSignal }): Promise<unknown> };
    readonly AbortController: typeof AbortController;
}

/**
 * The system eyedropper returns exactly six sRGB hex digits with no alpha channel.
 * @param result Unvalidated browser response.
 * @returns Full hex code, or `null` if the picker cannot use the response.
 */
function selectedHex(result: unknown): string | null {
    if (typeof result !== 'object' || !result || !('sRGBHex' in result)) return null;
    const hex = result.sRGBHex;
    return typeof hex === 'string' && /^#[0-9a-f]{6}$/i.test(hex) ? hex : null;
}

/**
 * Manages the system eyedropper within one color picker's injection context. Enables the button
 * only in browsers that support cancelable selection.
 */
export class UiColorPickerEyedropper {
    private readonly api = signal<ScreenPickerApi | null>(null);
    private readonly request = signal<AbortController | null>(null);
    private readonly error = signal(false);

    readonly available = computed(() => this.api() !== null);
    readonly pending = computed(() => this.request() !== null);
    readonly failed = this.error.asReadonly();

    /**
     * Defers feature detection until after the first render to match SSR. Destroying the owner
     * cancels any pending selection.
     * @param accept Receives the color picked by the user.
     */
    constructor(private readonly accept: (hex: string) => void) {
        if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
        const ownerDocument = inject(DOCUMENT);
        inject(DestroyRef).onDestroy(() => {
            this.api.set(null);
            this.cancel();
        });
        afterNextRender(() => {
            const view: Partial<ScreenPickerApi> | null = ownerDocument.defaultView;
            if (
                typeof view?.EyeDropper === 'function' &&
                typeof view.AbortController === 'function'
            ) {
                this.api.set({
                    EyeDropper: view.EyeDropper,
                    AbortController: view.AbortController,
                });
            }
        });
    }

    /**
     * Opens the eyedropper synchronously during user activation. Ignores further calls until the
     * current selection finishes or is canceled.
     */
    pick(): void {
        const api = this.api();
        if (!api || this.pending()) return;
        const controller = new api.AbortController();
        this.error.set(false);
        this.request.set(controller);
        void this.sample(api, controller);
    }

    /**
     * Cancels the selection without reporting an error so the picker can start another
     * immediately.
     */
    cancel(): void {
        const request = this.request();
        this.request.set(null);
        this.error.set(false);
        request?.abort();
    }

    /**
     * Processes the browser response and passes the selected color to the owner.
     * @param api Browser constructors available after rendering.
     * @param controller Controls cancellation for this request.
     * @returns A promise that resolves after processing the result.
     */
    private async sample(api: ScreenPickerApi, controller: AbortController): Promise<void> {
        try {
            const result = await new api.EyeDropper().open({ signal: controller.signal });
            if (controller.signal.aborted) return;
            const hex = selectedHex(result);
            if (hex) this.accept(hex);
            else this.error.set(true);
        } catch (error) {
            // Escape bypasses our AbortController. The browser reports cancellation
            // with an AbortError, which may come from a different window.
            const cancelled =
                typeof error === 'object' &&
                error !== null &&
                'name' in error &&
                error.name === 'AbortError';
            if (!controller.signal.aborted && !cancelled) this.error.set(true);
        } finally {
            // A canceled request must never finish a newer selection.
            if (this.request() === controller) this.request.set(null);
        }
    }
}

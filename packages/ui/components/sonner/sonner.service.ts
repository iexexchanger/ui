import { Injectable, computed, inject } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { UiToastService } from '../toast';
import type {
    UiToastId,
    UiToastOptions,
    UiToastPromiseMessages,
    UiToastRecord,
    UiToastTemplateContext,
    UiToastUpdate,
} from '../toast';
import { UI_SONNER_DEFAULTS } from './sonner.defaults';

/**
 * Exposes Sonner method names for the shared notification service. `UiToastService` owns all
 * entries, timers, callbacks, and portals.
 */
@Injectable({ providedIn: 'root' })
export class UiSonnerService {
    private readonly engine = inject(UiToastService);

    /** Active entries in the default Sonner channel, newest first. */
    readonly toasts = computed<readonly UiToastRecord[]>(() =>
        this.engine.toasts().filter((toast) => toast.toasterId === UI_SONNER_DEFAULTS.id),
    );

    /**
     * Initializes the default channel before the host mounts, preserving the caller's existing
     * settings and Angular SSR's request-scoped state.
     */
    constructor() {
        this.initializeChannel(UI_SONNER_DEFAULTS.id);
    }

    /**
     * Creates a message with the shared engine and returns its numeric ID.
     * @param title Plain text message without HTML markup.
     * @param options Card settings and destination channel options.
     */
    message(title: string, options: UiToastOptions = {}): UiToastId {
        return this.engine.show(title, this.withChannel(options));
    }

    /**
     * Angular Toast alias for `message`. Both public services accept the returned ID in
     * `update` and `dismiss`.
     */
    show(title: string, options: UiToastOptions = {}): UiToastId {
        return this.message(title, options);
    }

    /**
     * Reports a successful operation through the shared engine. Entry-specific options take
     * precedence over channel defaults.
     */
    success(title: string, options: UiToastOptions = {}): UiToastId {
        return this.engine.success(title, this.withChannel(options));
    }

    /**
     * Displays an informational message without changing timer behavior. Use `toasterId` to
     * target a named `ui-sonner` host.
     */
    info(title: string, options: UiToastOptions = {}): UiToastId {
        return this.engine.info(title, this.withChannel(options));
    }

    /**
     * Displays a warning with the appropriate icon and palette. With `richColors=false`, the
     * notification uses the standard background.
     */
    warning(title: string, options: UiToastOptions = {}): UiToastId {
        return this.engine.warning(title, this.withChannel(options));
    }

    /**
     * Displays an error that assistive technologies announce as an alert. The entry's
     * `dismissible` setting controls manual dismissal.
     */
    error(title: string, options: UiToastOptions = {}): UiToastId {
        return this.engine.error(title, this.withChannel(options));
    }

    /**
     * Creates a persistent loading message that can be resolved through `update`. Its duration
     * starts only when it changes to a regular message type.
     */
    loading(title: string, options: UiToastOptions = {}): UiToastId {
        return this.engine.loading(title, this.withChannel(options));
    }

    /**
     * Renders a headless Angular template with `update` and `dismiss` in its context. The
     * decorative wrapper, default icon, and close button are off by default. Enable them
     * individually through `options`.
     */
    custom(template: TemplateRef<UiToastTemplateContext>, options: UiToastOptions = {}): UiToastId {
        return this.engine.custom(
            template,
            this.withChannel({
                unstyled: true,
                icon: null,
                closeButton: false,
                ...options,
            }),
        );
    }

    /**
     * Updates an existing entry in place, preserving its ID and queue position. Toast and
     * Sonner share this operation. An unknown ID leaves the queue unchanged.
     */
    update(id: UiToastId, patch: UiToastUpdate): void {
        this.engine.update(id, patch);
    }

    /**
     * Dismisses one entry by ID or all current entries in the specified Sonner channel.
     * Omitting the ID preserves notifications in the regular Toast channel and other Sonner
     * channels.
     */
    dismiss(id?: UiToastId, toasterId: string = UI_SONNER_DEFAULTS.id): void {
        if (id === undefined) this.engine.dismissToaster(toasterId);
        else this.engine.dismiss(id);
    }

    /**
     * Pauses an entry independently of hover, focus, and gestures. Call `resume` with the same
     * ID to release the manual pause.
     */
    pause(id: UiToastId): void {
        this.engine.pause(id);
    }

    /**
     * Releases only the manual pause. Other interactions still hold the timer. Repeated calls
     * leave the remaining time unchanged.
     */
    resume(id: UiToastId): void {
        this.engine.resume(id);
    }

    /**
     * Tracks an asynchronous operation in one shared card from loading to completion. Returns a
     * promise for the result to match Angular Toast. Renderer errors end the loading state and
     * propagate to the caller.
     */
    promise<TValue>(
        operation: Promise<TValue> | (() => Promise<TValue>),
        messages: UiToastPromiseMessages<TValue>,
        options: UiToastOptions = {},
    ): Promise<TValue> {
        return this.engine.promise(operation, messages, this.withChannel(options));
    }

    /**
     * Uses the default destination only if `toasterId` is omitted. Entry IDs remain unique
     * across the entire engine.
     */
    private withChannel(options: UiToastOptions): UiToastOptions {
        const toasterId = options.toasterId ?? UI_SONNER_DEFAULTS.id;
        this.initializeChannel(toasterId);
        return { ...options, toasterId };
    }

    /**
     * Applies the same Sonner defaults to the default and named channels. Existing host and
     * caller settings take precedence, including an explicitly empty route for the original
     * Toast channel.
     */
    private initializeChannel(toasterId: string): void {
        if (this.engine.hasConfig(toasterId)) return;
        this.engine.setConfig(
            {
                duration: UI_SONNER_DEFAULTS.duration,
                gap: UI_SONNER_DEFAULTS.gap,
                closeButton: UI_SONNER_DEFAULTS.closeButton,
                offset: UI_SONNER_DEFAULTS.offset,
            },
            toasterId,
        );
    }
}

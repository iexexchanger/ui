/**
 * Borderless or outlined toggle. The semantic `muted` token defines the pressed color.
 */
export type UiToggleVariant = 'default' | 'outline';

/**
 * Button heights are 28 px for `sm`, 32 px for `default`, and 36 px for `lg`. Icons and inline
 * padding scale with the selected size.
 */
export type UiToggleSize = 'default' | 'sm' | 'lg';

/**
 * Valid error states passed to the native button through ARIA.
 */
export type UiToggleAriaInvalid = boolean | 'true' | 'false' | 'grammar' | 'spelling';

/**
 * Cancelable change request issued before writing the model and notifying Angular Forms. The
 * original event reference is available only during the user's handler.
 */
export class UiToggleChangeEvent {
    private canceled = false;

    /**
     * Records the requested state and the native button activation event.
     */
    constructor(
        readonly pressed: boolean,
        readonly event: MouseEvent,
    ) {}

    /**
     * Reports whether the caller rejected the change.
     */
    get isCanceled(): boolean {
        return this.canceled;
    }

    /**
     * Cancels the request and preserves the previous model and form value.
     */
    cancel(): void {
        this.canceled = true;
    }
}

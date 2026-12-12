import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, PLATFORM_ID, computed, inject, signal, type Signal } from '@angular/core';
import {
    createResize,
    definePrimitive,
    isComposing,
    type ResizeBox,
    type ResizeDraft,
    type ResizeHandle,
    type ResizeReason,
} from '@ui-sdk/core';
import { UiIdGenerator } from '../../utils/id-generator';

/**
 * Bounds expressed in the application's coordinate system.
 */
export type UiSdkBox = Readonly<ResizeBox>;

/**
 * Reads geometry and constraints from Angular as the user interacts. Compass directions refer to
 * physical edges, including in RTL layouts.
 */
export interface UiSdkResizeOptions {
    /**
     * Reads committed bounds in application units. Read the owner's signal here to reflect
     * external changes.
     */
    readonly box: () => UiSdkBox;
    /**
     * Receives the constrained bounds. Update the model and return true to accept them, or return
     * false to reject them.
     */
    readonly change: (box: UiSdkBox, reason: ResizeReason) => boolean;
    readonly label: () => string;
    /**
     * Formats a localized screen reader announcement. The default includes the label, size, and
     * position.
     */
    readonly message?: (box: UiSdkBox, handle: ResizeHandle, label: string) => string;
    readonly disabled?: () => boolean;
    readonly min?: () => { width: number; height: number };
    readonly max?: () => { width: number; height: number };
    readonly bounds?: () => { left: number; top: number; right: number; bottom: number };
    /** Step for keyboard movement and grid snapping on pointer release. */
    readonly step?: () => number;
    /** Width divided by height. Return undefined to allow free resizing. */
    readonly aspect?: () => number | undefined;
    /** Screen pixels per application unit. */
    readonly scale?: () => number;
}

/**
 * Controls a single rectangle through handles supplied by the caller.
 */
export interface UiSdkResize {
    /** Preview bounds during a drag, otherwise the owner's committed bounds. */
    readonly box: Signal<UiSdkBox>;
    /**
     * Starts resizing from a physical edge or moving the entire rectangle with move. Pass the
     * handle that received pointerdown.
     */
    readonly pointerdown: (element: HTMLElement, event: PointerEvent, handle: ResizeHandle) => void;
    /**
     * Moves the active edge by one step per arrow key. Returns false for disabled handles and
     * unhandled keys.
     */
    readonly keydown: (event: KeyboardEvent, handle: ResizeHandle) => boolean;
    /**
     * Applies a two-axis offset in model units. Checks bounds and disabled state before asking the
     * owner to commit the change.
     */
    readonly resizeBy: (handle: ResizeHandle, dx: number, dy: number) => boolean;
}

/**
 * Only the drag preview lives here. Read committed bounds from Angular on every interaction so
 * external updates take effect immediately.
 */
interface ResizeState {
    readonly draft: ResizeDraft | null;
}

/**
 * Checks native and ARIA restrictions before forwarding the event to the SDK.
 * @param target Handle receiving pointer or keyboard events.
 * @returns Whether the handle is disabled.
 */
function handleDisabled(target: EventTarget | null): boolean {
    return (
        target instanceof Element &&
        (target.matches(':disabled') || target.closest('[inert], [aria-disabled=true]') !== null)
    );
}

/**
 * Connects SDK handlers to the Angular model. The caller provides the handles and binds their
 * events in the template.
 */
const resizePrimitive = definePrimitive({
    name: 'iex-resize-box',
    options: { binding: 'value' },
    /**
     * Each instance starts idle. Read the current model on every call to boxes.
     */
    state: (_options: { binding: UiSdkResizeOptions }): ResizeState => ({ draft: null }),
    /**
     * Connects a single rectangle to Angular signals. The SDK holds only the preview between
     * gesture start and commit.
     */
    api: (context) => {
        const { binding } = context.options();
        const resize = createResize(context, {
            boxes: () => ({ frame: binding.box() }),
            draft: 'draft',
            disabled: () => binding.disabled?.() ?? false,
            label: binding.label,
            message: ({ label, box, handle }): string =>
                binding.message?.(box, handle, label) ??
                `${label}, ${box.width} × ${box.height}, X ${box.x}, Y ${box.y}`,
            ...(binding.min ? { min: binding.min } : {}),
            ...(binding.max ? { max: binding.max } : {}),
            ...(binding.bounds ? { bounds: binding.bounds } : {}),
            ...(binding.step ? { step: binding.step } : {}),
            ...(binding.aspect ? { aspect: binding.aspect } : {}),
            ...(binding.scale ? { scale: binding.scale } : {}),
            /**
             * Only the owner can update the model. Check again in case the handle became disabled
             * during the gesture.
             */
            set: (boxes, details): boolean => {
                const next = boxes['frame'];
                if (!next || binding.disabled?.()) return false;
                return binding.change(next, details.reason);
            },
        });
        return { resize };
    },
    slots: (slot) => ({ root: slot({}) }),
});

/**
 * Creates a resize controller in the component's injection context.
 * @param options Current bounds, constraints, and change request handler.
 * @returns A controller scoped to the owner's lifetime.
 */
export function createUiSdkResize(options: UiSdkResizeOptions): UiSdkResize {
    const destroyRef = inject(DestroyRef);
    const preview = signal<UiSdkBox | null>(null);
    const instance = isPlatformBrowser(inject(PLATFORM_ID))
        ? resizePrimitive({ id: inject(UiIdGenerator).getId('ui-sdk-resize-'), binding: options })
        : null;
    const resize = instance?.api.resize;
    if (instance) {
        // Unsubscribe before destroying the session. Ending an unfinished gesture during cleanup
        // must never write a stale preview back to Angular.
        const stop = instance.subscribe(() => preview.set(instance.get().draft?.box ?? null));
        destroyRef.onDestroy(() => {
            stop();
            instance.destroy();
            preview.set(null);
        });
    }
    return {
        box: computed(() => preview() ?? options.box()),
        /**
         * Leaves existing button behavior intact. Ignore canceled presses and secondary buttons to
         * avoid starting a second gesture.
         * @param element Handle with native and ARIA constraints.
         * @param event Original primary pointer event.
         * @param handle Physical side or corner, or move to reposition the rectangle.
         */
        pointerdown(element: HTMLElement, event: PointerEvent, handle: ResizeHandle): void {
            if (
                !resize ||
                destroyRef.destroyed ||
                options.disabled?.() ||
                event.defaultPrevented ||
                event.button !== 0 ||
                !event.isPrimary ||
                handleDisabled(element)
            ) {
                return;
            }
            resize.pointerdown(event, 'frame', handle, element);
        },
        /**
         * Handles unmodified keys outside IME composition.
         * @param event Keyboard event on the focused handle.
         * @param handle Physical edge or move handle.
         * @returns Whether the SDK handled the key.
         */
        keydown(event: KeyboardEvent, handle: ResizeHandle): boolean {
            if (
                !resize ||
                destroyRef.destroyed ||
                options.disabled?.() ||
                event.defaultPrevented ||
                handleDisabled(event.currentTarget) ||
                isComposing(event) ||
                event.ctrlKey ||
                event.metaKey ||
                event.altKey
            ) {
                return false;
            }
            return resize.keydown(event, 'frame', handle);
        },
        /**
         * Applies the same constraints and rejection rules as keyboard input.
         * @param handle Physical edge or move handle.
         * @param dx Horizontal offset, positive to the right.
         * @param dy Vertical offset, positive downward.
         * @returns Whether the owner accepted the change.
         */
        resizeBy(handle: ResizeHandle, dx: number, dy: number): boolean {
            if (
                !resize ||
                destroyRef.destroyed ||
                options.disabled?.() ||
                !Number.isFinite(dx) ||
                !Number.isFinite(dy)
            ) {
                return false;
            }
            return resize.resizeBy('frame', handle, dx, dy);
        },
    };
}

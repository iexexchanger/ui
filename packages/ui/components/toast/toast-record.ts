import type {
    UiToasterConfig,
    UiToastId,
    UiToastPosition,
    UiToastRecord,
    UiToastType,
    UiToastUpdate,
} from './toast.types';
import { isFiniteDuration, resolveToastDuration } from './toast.utils';

/**
 * Keeps configuration and pause checks separate from queue writes. When a card moves, both checks
 * use its destination channel and position.
 */
interface ToastRecordContext {
    readonly config: (channel: string) => UiToasterConfig;
    readonly paused: (id: UiToastId, position: UiToastPosition, channel: string) => boolean;
}

/**
 * Determines the duration of a new display cycle after an edit. Loading toasts have no deadline.
 * When loading completes, the current channel supplies the default duration. Ordinary edits
 * preserve the existing duration.
 */
function updatedDuration(
    current: UiToastRecord,
    type: UiToastType,
    duration: number | undefined,
    channel: string,
    context: ToastRecordContext,
): number {
    if (type === 'loading') return Number.POSITIVE_INFINITY;
    if (duration !== undefined) return duration;
    return current.type === 'loading' ? context.config(channel).duration : current.duration;
}

/**
 * Builds a complete card snapshot using the same rules for creation and updates. An omitted field
 * preserves existing content. Explicit `null` clears it. Checking whether `icon` is an own
 * property distinguishes a hidden icon from the default.
 *
 * @param id ID already allocated by the queue.
 * @param patch Card fields supplied by the caller.
 * @param context Destination settings and independent pause conditions.
 * @param current Previous snapshot on update, including the original display time.
 * @returns A new model without scheduling deadlines or invoking callbacks.
 */
export function buildToastRecord(
    id: UiToastId,
    patch: UiToastUpdate,
    context: ToastRecordContext,
    current?: UiToastRecord,
): UiToastRecord {
    const toasterId = patch.toasterId ?? current?.toasterId ?? '';
    const type = patch.type ?? current?.type ?? 'default';
    const hasIcon = Object.hasOwn(patch, 'icon');
    let defaults: UiToasterConfig | UiToastRecord;
    let duration: number;
    if (current) {
        defaults = current;
        duration = updatedDuration(current, type, patch.duration, toasterId, context);
    } else {
        defaults = context.config(toasterId);
        duration = resolveToastDuration(type, patch.duration, defaults);
    }
    const position = patch.position ?? defaults.position;
    return {
        id,
        type,
        title: Object.hasOwn(patch, 'title') ? (patch.title ?? null) : (current?.title ?? null),
        description: Object.hasOwn(patch, 'description')
            ? (patch.description ?? null)
            : (current?.description ?? null),
        duration,
        position,
        toasterId,
        dismissible: patch.dismissible ?? current?.dismissible ?? true,
        unstyled: patch.unstyled ?? current?.unstyled ?? false,
        classNames: Object.hasOwn(patch, 'classNames')
            ? (patch.classNames ?? null)
            : (current?.classNames ?? null),
        closeButton: patch.closeButton ?? defaults.closeButton,
        richColors: patch.richColors ?? defaults.richColors,
        icon: hasIcon ? (patch.icon ?? null) : (current?.icon ?? null),
        hasCustomIcon: hasIcon || (current?.hasCustomIcon ?? false),
        action: Object.hasOwn(patch, 'action') ? (patch.action ?? null) : (current?.action ?? null),
        cancel: Object.hasOwn(patch, 'cancel') ? (patch.cancel ?? null) : (current?.cancel ?? null),
        template: Object.hasOwn(patch, 'template') ? (patch.template ?? null) : (current?.template ?? null),
        data: Object.hasOwn(patch, 'data') ? (patch.data ?? null) : (current?.data ?? null),
        onDismiss: Object.hasOwn(patch, 'onDismiss')
            ? (patch.onDismiss ?? null)
            : (current?.onDismiss ?? null),
        onAutoClose: Object.hasOwn(patch, 'onAutoClose')
            ? (patch.onAutoClose ?? null)
            : (current?.onAutoClose ?? null),
        createdAt: current?.createdAt ?? Date.now(),
        remainingMs: isFiniteDuration(duration) ? duration : null,
        isPaused: context.paused(id, position, toasterId),
    };
}

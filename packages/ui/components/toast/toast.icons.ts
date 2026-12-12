import type { UiIcon } from '../../utils/icon';
import {
    CircleCheck,
    CircleExclamationPoint,
    Info,
    Loader,
    TriangleExclamationPoint,
    X,
} from '@lucide/icons';

import type { UiToastType } from './toast.types';

/**
 * Close button icon, defined separately for easy replacement.
 */
export const UI_TOAST_CLOSE_ICON: UiIcon = X;

/**
 * Default icons by toast type. Change them here to update every toast consistently.
 */
export const UI_TOAST_DEFAULT_ICONS: Readonly<Record<UiToastType, UiIcon | null>> = Object.freeze({
    default: null,
    success: CircleCheck,
    info: Info,
    warning: TriangleExclamationPoint,
    error: CircleExclamationPoint,
    loading: Loader,
});
